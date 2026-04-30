"use client";
import { CalendarClock, Pencil, Plus, Trash2, Volume2 } from "lucide-react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";

import {
  AuditLine, Badge, Button, Card, CardHeader, EmptyState,
  Field, Input, Modal, PageHeader, Select, Spinner, Textarea,
} from "@/components/ui";
import { usePatientContext } from "@/features/physical/usePatientContext";
import { errMsg, physicalAPI } from "@/lib/api";
import useAuthStore from "@/lib/auth";
import { buildReminderScript, isSpeechSupported, speak, stopSpeaking } from "@/lib/speech";
import { cn, formatRelative } from "@/lib/utils";


const DAYS = [
  { value: "MON", label: "Mon" }, { value: "TUE", label: "Tue" },
  { value: "WED", label: "Wed" }, { value: "THU", label: "Thu" },
  { value: "FRI", label: "Fri" }, { value: "SAT", label: "Sat" },
  { value: "SUN", label: "Sun" },
];

const ROUTINE_TYPES = [
  { value: "medication", label: "Medication" },
  { value: "meal",       label: "Meal"       },
  { value: "exercise",   label: "Exercise"   },
  { value: "other",      label: "Other"      },
];


export default function RoutineSchedulePage() {
  const { user } = useAuthStore();
  const { patientId, picker } = usePatientContext();
  const isDelegated = user?.role !== "ELDERLY";

  const [routines, setRoutines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [editing, setEditing] = useState(null); // null = closed, {} = new, obj = edit
  const [speakingId, setSpeakingId] = useState(null);
  const speechOk = isSpeechSupported();

  useEffect(() => {
    if (isDelegated && !patientId) { setLoading(false); return; }
    setLoading(true);
    physicalAPI.listRoutines(patientId).then((r) => setRoutines(r.data))
      .catch((e) => setError(errMsg(e)))
      .finally(() => setLoading(false));
  }, [patientId, isDelegated]);

  const reload = async () => {
    if (isDelegated && !patientId) return;
    const r = await physicalAPI.listRoutines(patientId);
    setRoutines(r.data);
  };

  const handleDelete = async (id) => {
    if (!confirm("Delete this routine?")) return;
    try {
      await physicalAPI.deleteRoutine(id);
      toast.success("Deleted");
      await reload();
    } catch (e) { toast.error(errMsg(e, "Could not delete")); }
  };

  // Voice reminder — Web Speech API (Bangla + English auto-detect via lib/speech.js)
  const handleSpeak = async (routine) => {
    if (speakingId === routine.id) {
      stopSpeaking();
      setSpeakingId(null);
      return;
    }
    try {
      setSpeakingId(routine.id);
      const text = buildReminderScript(routine);
      await speak(text);
    } catch (e) {
      toast.error(e.message || "Voice reminder failed");
    } finally {
      setSpeakingId(null);
    }
  };

  // Stop any in-flight speech when leaving the page
  useEffect(() => () => stopSpeaking(), []);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Routine Schedule"
        description="Set daily reminders for medication, meals, and exercise."
        action={
          (!isDelegated || patientId) && (
            <Button onClick={() => setEditing({})}>
              <Plus size={14} /> Add routine
            </Button>
          )
        }
      />
      {picker}

      <Card>
        <CardHeader>
          <h2 className="font-semibold text-text">All routines</h2>
        </CardHeader>

        {loading ? (
          <div className="py-12 flex justify-center"><Spinner size={26} /></div>
        ) : error ? (
          <div className="px-6 py-4 text-sm text-danger">{error}</div>
        ) : routines.length === 0 ? (
          <EmptyState
            icon={CalendarClock}
            title="No routines set"
            description="Add a daily reminder for medications, meals, or exercise."
          />
        ) : (
          <ul className="divide-y divide-border">
            {routines.map((r) => (
              <li key={r.id} className="px-6 py-4 flex items-start gap-3">
                <div className="w-12 h-12 rounded-xl bg-accent/10 text-accent
                                flex flex-col items-center justify-center flex-shrink-0">
                  <span className="text-xs font-bold">{r.scheduled_at.split(":")[0]}</span>
                  <span className="text-[10px] -mt-0.5">{r.scheduled_at.split(":")[1]}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-medium text-text">{r.title}</p>
                    <Badge variant="info">{r.type}</Badge>
                    {!r.is_active && <Badge variant="warn">Paused</Badge>}
                  </div>
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {DAYS.map((d) => (
                      <span key={d.value} className={cn(
                        "text-[10px] font-bold px-1.5 py-0.5 rounded",
                        r.days.includes(d.value)
                          ? "bg-accent/15 text-accent"
                          : "bg-surface2 text-muted/60"
                      )}>{d.label}</span>
                    ))}
                  </div>
                  {r.notes && <p className="text-sm text-muted mt-2">{r.notes}</p>}
                  <AuditLine audit={r.created_by} when={formatRelative(r.created_at)} className="mt-2" />
                </div>
                <div className="flex flex-col gap-1">
                  {speechOk && r.type === "medication" && (
                    <button onClick={() => handleSpeak(r)}
                      title={speakingId === r.id ? "Stop" : "Speak reminder"}
                      className={cn(
                        "p-2 rounded-lg transition-colors",
                        speakingId === r.id
                          ? "text-accent bg-accent/10 animate-pulse"
                          : "text-muted hover:text-accent hover:bg-accent/10"
                      )}>
                      <Volume2 size={14} />
                    </button>
                  )}
                  <button onClick={() => setEditing(r)}
                    className="p-2 rounded-lg text-muted hover:text-text hover:bg-surface2">
                    <Pencil size={14} />
                  </button>
                  <button onClick={() => handleDelete(r.id)}
                    className="p-2 rounded-lg text-muted hover:text-danger hover:bg-danger/10">
                    <Trash2 size={14} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <RoutineModal
        editing={editing}
        onClose={() => setEditing(null)}
        patientId={patientId}
        onSaved={async () => { await reload(); setEditing(null); }}
      />
    </div>
  );
}


function RoutineModal({ editing, onClose, patientId, onSaved }) {
  const open = editing !== null;
  const isEdit = !!editing?.id;

  const [form, setForm] = useState({
    title: "", type: "medication", scheduled_at: "08:00",
    days: ["MON","TUE","WED","THU","FRI","SAT","SUN"],
    is_active: true, notes: "",
  });
  const [saving, setSaving] = useState(false);

  // Hydrate when modal opens (either fresh or edit)
  useEffect(() => {
    if (open) {
      if (isEdit) {
        setForm({
          title: editing.title || "",
          type: editing.type || "medication",
          scheduled_at: editing.scheduled_at || "08:00",
          days: editing.days || [],
          is_active: editing.is_active ?? true,
          notes: editing.notes || "",
        });
      } else {
        setForm({
          title: "", type: "medication", scheduled_at: "08:00",
          days: ["MON","TUE","WED","THU","FRI","SAT","SUN"],
          is_active: true, notes: "",
        });
      }
    }
  }, [open, isEdit, editing]);

  const toggleDay = (d) =>
    setForm({
      ...form,
      days: form.days.includes(d) ? form.days.filter((x) => x !== d) : [...form.days, d],
    });

  const submit = async (e) => {
    e.preventDefault();
    if (form.days.length === 0) return toast.error("Pick at least one day");
    setSaving(true);
    try {
      const payload = { ...form, patient_id: patientId };
      if (isEdit) await physicalAPI.updateRoutine(editing.id, payload);
      else        await physicalAPI.createRoutine(payload);
      toast.success(isEdit ? "Routine updated" : "Routine created");
      await onSaved();
    } catch (e) {
      toast.error(errMsg(e, "Could not save"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open} onClose={onClose}
      title={isEdit ? "Edit routine" : "Add routine"}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} loading={saving}>{isEdit ? "Update" : "Create"}</Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="Title" htmlFor="r_title" required>
          <Input id="r_title" required value={form.title}
                 onChange={(e) => setForm({ ...form, title: e.target.value })}
                 placeholder="e.g. Morning medication" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Type" htmlFor="r_type" required>
            <Select id="r_type" value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value })}>
              {ROUTINE_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </Select>
          </Field>
          <Field label="Time" htmlFor="r_time" required>
            <Input id="r_time" type="time" required value={form.scheduled_at}
                   onChange={(e) => setForm({ ...form, scheduled_at: e.target.value })} />
          </Field>
        </div>

        <Field label="Days" required>
          <div className="flex flex-wrap gap-1.5">
            {DAYS.map((d) => {
              const active = form.days.includes(d.value);
              return (
                <button type="button" key={d.value} onClick={() => toggleDay(d.value)}
                  className={cn(
                    "px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all",
                    active
                      ? "bg-accent text-white dark:text-slate-900 border-accent"
                      : "bg-surface text-muted border-border hover:border-accent/40"
                  )}
                >{d.label}</button>
              );
            })}
          </div>
        </Field>

        <Field label="Notes" htmlFor="r_notes">
          <Textarea id="r_notes" value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </Field>

        <label className="flex items-center gap-2 text-sm text-muted cursor-pointer">
          <input type="checkbox" checked={form.is_active}
                 onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                 className="rounded accent-accent" />
          Active (notifications enabled)
        </label>
      </form>
    </Modal>
  );
}
