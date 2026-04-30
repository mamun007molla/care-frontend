"use client";
import { format } from "date-fns";
import {
  Camera, ChefHat, Coffee, Cpu, Flame, Pencil, Plus, Sparkles, Trash2,
  Utensils, X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useDropzone } from "react-dropzone";
import toast from "react-hot-toast";

import {
  AuditLine, Badge, Button, Card, CardBody, CardHeader, EmptyState,
  Field, Input, Modal, PageHeader, Select, Spinner, StatCard, Textarea,
} from "@/components/ui";
import { usePatientContext } from "@/features/physical/usePatientContext";
import { errMsg, healthAPI } from "@/lib/api";
import useAuthStore from "@/lib/auth";
import { cn, formatRelative } from "@/lib/utils";


const MEAL_TYPES = [
  { value: "breakfast", label: "Breakfast", icon: Coffee   },
  { value: "lunch",     label: "Lunch",     icon: Utensils },
  { value: "dinner",    label: "Dinner",    icon: ChefHat  },
  { value: "snack",     label: "Snack",     icon: Coffee   },
];

const mealMeta = (t) => MEAL_TYPES.find((m) => m.value === t) || MEAL_TYPES[3];


export default function MealsPage() {
  const { user } = useAuthStore();
  const { patientId, picker } = usePatientContext();
  const isDelegated = user?.role !== "ELDERLY";

  const [meals, setMeals] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [editing, setEditing] = useState(null); // null = closed, {} = new, obj = edit

  useEffect(() => {
    if (isDelegated && !patientId) { setLoading(false); return; }
    setLoading(true);
    Promise.all([
      healthAPI.listMeals(patientId).then((r) => r.data),
      healthAPI.dailySummary(patientId).then((r) => r.data),
    ])
      .then(([m, s]) => { setMeals(m); setSummary(s); setError(null); })
      .catch((e) => setError(errMsg(e)))
      .finally(() => setLoading(false));
  }, [patientId, isDelegated]);

  const reload = async () => {
    if (isDelegated && !patientId) return;
    const [m, s] = await Promise.all([
      healthAPI.listMeals(patientId).then((r) => r.data),
      healthAPI.dailySummary(patientId).then((r) => r.data),
    ]);
    setMeals(m); setSummary(s);
  };

  const handleDelete = async (id) => {
    if (!confirm("Delete this meal log?")) return;
    try {
      await healthAPI.deleteMeal(id);
      toast.success("Deleted");
      await reload();
    } catch (e) { toast.error(errMsg(e, "Could not delete")); }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Meals & Nutrition"
        description="Track meals manually or let AI estimate nutrition from a photo."
        action={
          (!isDelegated || patientId) && (
            <Button onClick={() => setEditing({})}>
              <Plus size={14} /> Log meal
            </Button>
          )
        }
      />
      {picker}

      {/* Daily summary */}
      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard label="Today's calories" value={Math.round(summary.total_calories)}
                    icon={Flame} color="text-warn" sub={`${summary.meal_count} meals`} />
          <StatCard label="Protein"  value={`${Math.round(summary.total_protein_g)}g`} />
          <StatCard label="Carbs"    value={`${Math.round(summary.total_carbs_g)}g`} />
          <StatCard label="Fat"      value={`${Math.round(summary.total_fat_g)}g`} />
        </div>
      )}

      <Card>
        <CardHeader>
          <h2 className="font-semibold text-text">Recent meals</h2>
        </CardHeader>

        {loading ? (
          <div className="py-12 flex justify-center"><Spinner size={26} /></div>
        ) : error ? (
          <div className="px-6 py-4 text-sm text-danger">{error}</div>
        ) : meals.length === 0 ? (
          <EmptyState
            icon={Utensils}
            title="No meals logged"
            description="Tap “Log meal” to add the first one. You can use a photo for AI estimation."
          />
        ) : (
          <ul className="divide-y divide-border">
            {meals.map((m) => {
              const meta = mealMeta(m.meal_type);
              const Icon = meta.icon;
              return (
                <li key={m.id} className="px-6 py-4 flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-surface2 flex items-center justify-center flex-shrink-0">
                    <Icon size={16} className="text-warn" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-medium text-text capitalize">{m.meal_type}</p>
                      {m.calories != null && (
                        <Badge variant="warn">{Math.round(m.calories)} cal</Badge>
                      )}
                      {m.ai_estimated && (
                        <Badge variant="info" title="Estimated by AI from photo">
                          <Sparkles size={9} className="inline mr-0.5" />AI
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-text mt-0.5">{m.description}</p>
                    {(m.protein_g || m.carbs_g || m.fat_g) && (
                      <p className="text-xs text-muted mt-1">
                        {m.protein_g ? <>P {Math.round(m.protein_g)}g · </> : null}
                        {m.carbs_g  ? <>C {Math.round(m.carbs_g)}g · </> : null}
                        {m.fat_g    ? <>F {Math.round(m.fat_g)}g</> : null}
                      </p>
                    )}
                    <AuditLine audit={m.created_by} when={formatRelative(m.eaten_at)} className="mt-1.5" />
                  </div>
                  <div className="flex flex-col gap-1">
                    <button onClick={() => setEditing(m)}
                      className="p-2 rounded-lg text-muted hover:text-text hover:bg-surface2">
                      <Pencil size={14} />
                    </button>
                    <button onClick={() => handleDelete(m.id)}
                      className="p-2 rounded-lg text-muted hover:text-danger hover:bg-danger/10">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <MealModal
        editing={editing}
        onClose={() => setEditing(null)}
        patientId={patientId}
        onSaved={async () => { await reload(); setEditing(null); }}
      />
    </div>
  );
}


// ════════════════════════════════════════════════════════════════════════════
// Meal modal — supports manual entry AND AI-estimate-then-edit flow
// ════════════════════════════════════════════════════════════════════════════
function MealModal({ editing, onClose, patientId, onSaved }) {
  const open = editing !== null;
  const isEdit = !!editing?.id;

  const [form, setForm] = useState({
    meal_type: "breakfast", description: "",
    eaten_at: format(new Date(), "yyyy-MM-dd'T'HH:mm"),
    calories: "", protein_g: "", carbs_g: "", fat_g: "",
    image_file_id: null, notes: "",
  });
  const [aiPhoto, setAiPhoto] = useState(null);
  const [aiPreview, setAiPreview] = useState(null);
  const [aiResult, setAiResult] = useState(null);
  const [estimating, setEstimating] = useState(false);
  const [saving, setSaving] = useState(false);

  // Hydrate form when modal opens
  useEffect(() => {
    if (!open) return;
    if (isEdit) {
      setForm({
        meal_type: editing.meal_type || "breakfast",
        description: editing.description || "",
        eaten_at: format(new Date(editing.eaten_at), "yyyy-MM-dd'T'HH:mm"),
        calories: editing.calories ?? "",
        protein_g: editing.protein_g ?? "",
        carbs_g: editing.carbs_g ?? "",
        fat_g: editing.fat_g ?? "",
        image_file_id: editing.image_file_id ?? null,
        notes: editing.notes || "",
      });
    } else {
      setForm({
        meal_type: "breakfast", description: "",
        eaten_at: format(new Date(), "yyyy-MM-dd'T'HH:mm"),
        calories: "", protein_g: "", carbs_g: "", fat_g: "",
        image_file_id: null, notes: "",
      });
    }
    setAiPhoto(null); setAiResult(null);
  }, [open, isEdit, editing]);

  // Cleanup preview URL
  useEffect(() => {
    if (!aiPhoto) { setAiPreview(null); return; }
    const url = URL.createObjectURL(aiPhoto);
    setAiPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [aiPhoto]);

  const dropzone = useDropzone({
    onDrop: (accepted) => accepted[0] && setAiPhoto(accepted[0]),
    accept: { "image/*": [".jpg", ".jpeg", ".png", ".webp"] },
    maxFiles: 1, maxSize: 10 * 1024 * 1024,
  });

  const runEstimate = async () => {
    if (!aiPhoto) return toast.error("Select a photo first");
    setEstimating(true);
    try {
      const fd = new FormData();
      fd.append("image", aiPhoto);
      if (patientId) fd.append("patient_id", patientId);
      const { data } = await healthAPI.estimateMeal(fd);
      setAiResult(data);
      // Pre-fill form with AI result — user can edit before saving
      setForm((f) => ({
        ...f,
        description: data.description || f.description,
        calories:  data.calories  ?? "",
        protein_g: data.protein_g ?? "",
        carbs_g:   data.carbs_g   ?? "",
        fat_g:     data.fat_g     ?? "",
        image_file_id: data.image_file_id,
      }));
      toast.success(`AI estimate ready (${data.ai_provider})`);
    } catch (e) {
      toast.error(errMsg(e, "AI estimation failed"));
    } finally {
      setEstimating(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.description.trim()) return toast.error("Add a description");
    setSaving(true);
    try {
      const num = (v) => (v === "" || v == null ? null : parseFloat(v));
      const payload = {
        patient_id: patientId,
        meal_type: form.meal_type,
        description: form.description.trim(),
        eaten_at: new Date(form.eaten_at).toISOString(),
        calories: num(form.calories),
        protein_g: num(form.protein_g),
        carbs_g: num(form.carbs_g),
        fat_g: num(form.fat_g),
        image_file_id: form.image_file_id,
        notes: form.notes || null,
      };
      if (isEdit) await healthAPI.updateMeal(editing.id, payload);
      else        await healthAPI.createMeal(payload);
      toast.success(isEdit ? "Meal updated" : "Meal logged");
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
      title={isEdit ? "Edit meal" : "Log a meal"} maxWidth="max-w-2xl"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} loading={saving}>{isEdit ? "Update" : "Save"}</Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        {/* AI photo flow — only on create */}
        {!isEdit && (
          <div className="border-2 border-dashed border-accent/30 bg-accent/5 rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2 text-accent">
              <Sparkles size={14} />
              <p className="text-sm font-semibold">AI nutrition estimator (optional)</p>
            </div>
            {aiPreview ? (
              <div className="relative">
                <img src={aiPreview} alt="preview"
                     className="max-h-40 rounded-lg mx-auto" />
                <button type="button" onClick={() => { setAiPhoto(null); setAiResult(null); }}
                  className="absolute top-1 right-1 p-1 rounded-full bg-surface border border-border">
                  <X size={12} />
                </button>
              </div>
            ) : (
              <div {...dropzone.getRootProps()}
                   className={cn(
                     "rounded-lg p-4 text-center cursor-pointer text-sm transition-colors",
                     dropzone.isDragActive
                       ? "bg-accent/10 text-accent"
                       : "bg-surface text-muted hover:text-text"
                   )}>
                <input {...dropzone.getInputProps()} />
                <Camera size={18} className="mx-auto mb-1" />
                <span>Tap or drop a food photo</span>
              </div>
            )}
            {aiPhoto && (
              <Button type="button" onClick={runEstimate} loading={estimating}
                      variant="secondary" className="w-full" size="sm">
                <Sparkles size={12} /> {estimating ? "Analyzing…" : "Get AI estimate"}
              </Button>
            )}
            {aiResult && (
              <div className="text-xs text-muted flex items-center gap-2 pt-1">
                <Cpu size={11} />
                <Badge variant={aiResult.ai_provider === "ollama" ? "success" : "info"}>
                  {aiResult.ai_provider}
                </Badge>
                {aiResult.ai_fallback_used && <span className="text-warn">(fallback)</span>}
                <span className="ml-auto text-text">Edit values below before saving</span>
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <Field label="Meal type" required>
            <Select value={form.meal_type}
                    onChange={(e) => setForm({ ...form, meal_type: e.target.value })}>
              {MEAL_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </Select>
          </Field>
          <Field label="When" required>
            <Input type="datetime-local" required value={form.eaten_at}
                   onChange={(e) => setForm({ ...form, eaten_at: e.target.value })} />
          </Field>
        </div>

        <Field label="Description" required>
          <Input required value={form.description} maxLength={500}
                 onChange={(e) => setForm({ ...form, description: e.target.value })}
                 placeholder="e.g. Rice, daal, fish curry" />
        </Field>

        <div className="grid grid-cols-4 gap-2">
          <Field label="Calories">
            <Input type="number" min={0} step={1} value={form.calories}
                   onChange={(e) => setForm({ ...form, calories: e.target.value })} />
          </Field>
          <Field label="Protein (g)">
            <Input type="number" min={0} step={0.1} value={form.protein_g}
                   onChange={(e) => setForm({ ...form, protein_g: e.target.value })} />
          </Field>
          <Field label="Carbs (g)">
            <Input type="number" min={0} step={0.1} value={form.carbs_g}
                   onChange={(e) => setForm({ ...form, carbs_g: e.target.value })} />
          </Field>
          <Field label="Fat (g)">
            <Input type="number" min={0} step={0.1} value={form.fat_g}
                   onChange={(e) => setForm({ ...form, fat_g: e.target.value })} />
          </Field>
        </div>

        <Field label="Notes">
          <Textarea rows={2} value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </Field>
      </form>
    </Modal>
  );
}
