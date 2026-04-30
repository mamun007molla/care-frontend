"use client";
import { format } from "date-fns";
import {
  Activity, ClipboardList, Coffee, Dumbbell, Footprints, Moon, Plus, Trash2, Utensils,
} from "lucide-react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";

import {
  AuditLine, Badge, Button, Card, CardBody, CardHeader, EmptyState,
  Field, Input, Modal, PageHeader, Select, Spinner, StatCard, Textarea,
} from "@/components/ui";
import { usePatientContext } from "@/features/physical/usePatientContext";
import { errMsg, physicalAPI } from "@/lib/api";
import useAuthStore from "@/lib/auth";
import { formatRelative } from "@/lib/utils";


// Activity types — keep small, ordered, with icons and colors
const TYPES = [
  { value: "walking",  label: "Walking",  icon: Footprints, color: "text-info"   },
  { value: "eating",   label: "Eating",   icon: Utensils,   color: "text-warn"   },
  { value: "sleeping", label: "Sleeping", icon: Moon,       color: "text-info"   },
  { value: "exercise", label: "Exercise", icon: Dumbbell,   color: "text-accent" },
  { value: "leisure",  label: "Leisure",  icon: Coffee,     color: "text-muted"  },
  { value: "other",    label: "Other",    icon: Activity,   color: "text-muted"  },
];

const typeMeta = (t) => TYPES.find((x) => x.value === t) || TYPES.at(-1);


export default function ActivityLogPage() {
  const { user } = useAuthStore();
  const { patientId, picker } = usePatientContext();
  const isDelegated = user?.role !== "ELDERLY";

  const [logs, setLogs] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);

  // Read effect — re-runs when the picked patient changes (for FAMILY/DOCTOR)
  useEffect(() => {
    if (isDelegated && !patientId) { setLoading(false); return; }
    setLoading(true);
    Promise.all([
      physicalAPI.listActivities(patientId).then((r) => r.data),
      physicalAPI.activityStats(patientId).then((r) => r.data),
    ])
      .then(([logs, stats]) => { setLogs(logs); setStats(stats); setError(null); })
      .catch((e) => setError(errMsg(e)))
      .finally(() => setLoading(false));
  }, [patientId, isDelegated]);

  const reload = async () => {
    if (isDelegated && !patientId) return;
    const [l, s] = await Promise.all([
      physicalAPI.listActivities(patientId).then((r) => r.data),
      physicalAPI.activityStats(patientId).then((r) => r.data),
    ]);
    setLogs(l); setStats(s);
  };

  const handleDelete = async (id) => {
    if (!confirm("Delete this activity log?")) return;
    try {
      await physicalAPI.deleteActivity(id);
      toast.success("Deleted");
      await reload();
    } catch (e) {
      toast.error(errMsg(e, "Could not delete"));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Activity Log"
        description="Track walking, eating, sleeping, and exercise."
        action={
          (!isDelegated || patientId) && (
            <Button onClick={() => setModalOpen(true)}>
              <Plus size={14} /> Log activity
            </Button>
          )
        }
      />

      {picker}

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard label="Today"      value={stats.today} icon={ClipboardList} />
          <StatCard label="Total logs" value={stats.total} icon={Activity} />
          <StatCard label="Total min"  value={stats.total_duration_min} icon={Activity} sub="of activity" />
          <StatCard label="Categories" value={Object.keys(stats.by_type || {}).length} />
        </div>
      )}

      {/* List */}
      <Card>
        <CardHeader>
          <h2 className="font-semibold text-text">Recent logs</h2>
        </CardHeader>

        {loading ? (
          <div className="py-12 flex justify-center"><Spinner size={26} /></div>
        ) : error ? (
          <div className="px-6 py-4 text-sm text-danger">{error}</div>
        ) : logs.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="No activities logged"
            description={isDelegated ? "Log the first one for your patient." : "Tap “Log activity” to add your first one."}
          />
        ) : (
          <ul className="divide-y divide-border">
            {logs.map((l) => {
              const meta = typeMeta(l.type);
              const Icon = meta.icon;
              return (
                <li key={l.id} className="px-6 py-4 flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-surface2 flex items-center justify-center flex-shrink-0">
                    <Icon size={16} className={meta.color} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-medium text-text capitalize">{l.type}</p>
                      {l.duration ? <Badge>{l.duration} min</Badge> : null}
                    </div>
                    {l.notes && <p className="text-sm text-muted mt-0.5">{l.notes}</p>}
                    <AuditLine
                      audit={l.created_by}
                      when={formatRelative(l.logged_at)}
                      className="mt-1.5"
                    />
                  </div>
                  <button
                    onClick={() => handleDelete(l.id)}
                    className="p-2 rounded-lg text-muted hover:text-danger hover:bg-danger/10 transition-colors"
                    aria-label="Delete"
                  >
                    <Trash2 size={14} />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <CreateActivityModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        patientId={patientId}
        onCreated={async () => { await reload(); setModalOpen(false); }}
      />
    </div>
  );
}


function CreateActivityModal({ open, onClose, patientId, onCreated }) {
  const [form, setForm] = useState({
    type: "walking",
    duration: "",
    notes: "",
    logged_at: format(new Date(), "yyyy-MM-dd'T'HH:mm"),
  });
  const [saving, setSaving] = useState(false);

  // Reset form whenever modal opens
  useEffect(() => {
    if (open) {
      setForm({
        type: "walking", duration: "", notes: "",
        logged_at: format(new Date(), "yyyy-MM-dd'T'HH:mm"),
      });
    }
  }, [open]);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await physicalAPI.createActivity({
        type: form.type,
        duration: form.duration ? parseInt(form.duration) : null,
        notes: form.notes || null,
        logged_at: new Date(form.logged_at).toISOString(),
        patient_id: patientId,
      });
      toast.success("Activity logged");
      await onCreated();
    } catch (e) {
      toast.error(errMsg(e, "Could not save"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open} onClose={onClose} title="Log activity"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} loading={saving}>Save</Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="Type" htmlFor="type" required>
          <Select id="type" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
            {TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Duration (min)" htmlFor="duration">
            <Input id="duration" type="number" min={0} max={1440}
                   value={form.duration}
                   onChange={(e) => setForm({ ...form, duration: e.target.value })} />
          </Field>
          <Field label="When" htmlFor="logged_at">
            <Input id="logged_at" type="datetime-local"
                   value={form.logged_at}
                   onChange={(e) => setForm({ ...form, logged_at: e.target.value })} />
          </Field>
        </div>
        <Field label="Notes" htmlFor="notes">
          <Textarea id="notes" value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    placeholder="Optional notes…" />
        </Field>
      </form>
    </Modal>
  );
}
