"use client";
import { format, formatDistanceToNow } from "date-fns";
import {
  Activity, AlertCircle, Camera, ChevronRight, Cpu, FileImage,
  Image as ImageIcon, Microscope, Pencil, Plus, Sparkles, Stethoscope,
  Trash2, X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useDropzone } from "react-dropzone";
import toast from "react-hot-toast";

import {
  Badge, Button, Card, CardBody, CardHeader, EmptyState,
  Field, Input, Modal, PageHeader, Select, Spinner, Textarea,
} from "@/components/ui";
import { errMsg, doctorAPI } from "@/lib/api";
import useAuthStore from "@/lib/auth";
import { cn, fileURL, formatBytes } from "@/lib/utils";


const CATEGORIES = [
  { value: "skin",    label: "Skin / Dermatology" },
  { value: "xray",    label: "X-Ray" },
  { value: "general", label: "General Medical Image" },
];


export default function ClassifyPage() {
  const { user } = useAuthStore();

  // AI clinical decision support — accessible to all roles
  // (Doctors can also override AI with their own diagnosis)

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [openId, setOpenId] = useState(null);

  const reload = async () => {
    setLoading(true);
    try {
      const r = await doctorAPI.listClassify();
      setItems(r.data);
    } catch (e) { toast.error(errMsg(e)); }
    finally { setLoading(false); }
  };

  useEffect(() => { reload(); }, []);

  const handleDelete = async (id) => {
    if (!confirm("Delete this classification?")) return;
    try {
      await doctorAPI.deleteClassify(id);
      toast.success("Deleted");
      await reload();
    } catch (e) { toast.error(errMsg(e)); }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Disease Classification"
        description="AI-assisted image analysis. NEVER a substitute for clinical judgment."
        action={
          <Button onClick={() => setShowCreate(true)}>
            <Plus size={14} /> New analysis
          </Button>
        }
      />

      <Card className="border-warn/30 bg-warn/5">
        <CardBody>
          <div className="flex items-start gap-2">
            <AlertCircle size={14} className="text-warn flex-shrink-0 mt-0.5" />
            <p className="text-xs text-text">
              <span className="font-semibold">Decision support only.</span>{" "}
              <span className="text-muted">
                AI predictions are advisory. Always confirm with clinical examination,
                history, and additional tests as appropriate.
              </span>
            </p>
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="font-semibold text-text">Past analyses ({items.length})</h2>
        </CardHeader>
        {loading ? (
          <div className="py-12 flex justify-center"><Spinner size={26} /></div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={Microscope}
            title="No analyses yet"
            description='Tap "New analysis" to upload an image and get AI predictions.'
          />
        ) : (
          <ul className="divide-y divide-border">
            {items.map((c) => {
              const top = c.ai_predictions?.[0];
              return (
                <li key={c.id} onClick={() => setOpenId(c.id)}
                    className="px-6 py-4 flex items-center gap-3 cursor-pointer hover:bg-surface2">
                  <div className="w-10 h-10 rounded-xl bg-accent/10 text-accent flex items-center justify-center">
                    <Microscope size={16} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-medium text-text truncate">
                        {top?.name || "Analysis"}
                      </p>
                      <Badge variant="default">{c.image_category}</Badge>
                      {top && (
                        <Badge variant={top.confidence >= 0.7 ? "warn" : "default"}>
                          {Math.round(top.confidence * 100)}%
                        </Badge>
                      )}
                      {c.doctor_diagnosis && (
                        <Badge variant="success">Reviewed</Badge>
                      )}
                    </div>
                    {c.ai_summary && (
                      <p className="text-sm text-muted line-clamp-1 mt-0.5">{c.ai_summary}</p>
                    )}
                    <p className="text-xs text-muted mt-1">
                      {formatDistanceToNow(new Date(c.classified_at), { addSuffix: true })}
                    </p>
                  </div>
                  <ChevronRight size={16} className="text-muted" />
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <CreateModal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        onCreated={async (id) => { setShowCreate(false); await reload(); setOpenId(id); }}
      />

      <DetailModal
        id={openId}
        onClose={() => setOpenId(null)}
        onChanged={reload}
        onDelete={handleDelete}
      />
    </div>
  );
}


function CreateModal({ open, onClose, onCreated }) {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [category, setCategory] = useState("general");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) { setFile(null); setNotes(""); setCategory("general"); }
  }, [open]);

  useEffect(() => {
    if (!file) { setPreview(null); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const dropzone = useDropzone({
    onDrop: (a) => a[0] && setFile(a[0]),
    accept: { "image/*": [".jpg", ".jpeg", ".png", ".webp"] },
    maxFiles: 1, maxSize: 10 * 1024 * 1024,
  });

  const submit = async () => {
    if (!file) return toast.error("Select an image first");
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("image", file);
      fd.append("image_category", category);
      if (notes) fd.append("clinical_notes", notes);
      const { data } = await doctorAPI.classify(fd);
      toast.success(`Analysis complete (${data.ai_provider})`);
      await onCreated(data.id);
    } catch (e) {
      toast.error(errMsg(e, "Analysis failed"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open} onClose={onClose}
      title="New image analysis" maxWidth="max-w-xl"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} loading={saving} disabled={!file}>
            <Sparkles size={14} /> Analyze
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Image category">
          <Select value={category} onChange={(e) => setCategory(e.target.value)}>
            {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </Select>
        </Field>

        {preview ? (
          <div className="relative">
            <img src={preview} alt="preview"
                 className="max-h-64 rounded-lg mx-auto" />
            <button type="button" onClick={() => setFile(null)}
              className="absolute top-1 right-1 p-1 rounded-full bg-surface border border-border">
              <X size={12} />
            </button>
          </div>
        ) : (
          <div {...dropzone.getRootProps()}
            className={cn(
              "rounded-xl p-6 text-center cursor-pointer text-sm border-2 border-dashed",
              dropzone.isDragActive
                ? "bg-accent/10 text-accent border-accent"
                : "bg-surface2 text-muted border-border hover:text-text"
            )}>
            <input {...dropzone.getInputProps()} />
            <Camera size={24} className="mx-auto mb-2" />
            <p>Tap or drop an image</p>
            <p className="text-xs mt-1 opacity-70">JPG, PNG, WebP · max 10MB</p>
          </div>
        )}
        {file && (
          <p className="text-xs text-muted text-center">
            {file.name} ({formatBytes(file.size)})
          </p>
        )}

        <Field label="Clinical context (optional)" hint="Helps AI focus on relevant findings">
          <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Patient 78F, 3-day history of itchy rash on forearm" />
        </Field>
      </div>
    </Modal>
  );
}


function DetailModal({ id, onClose, onChanged, onDelete }) {
  const { user } = useAuthStore();
  const isDoctorViewing = user?.role === "DOCTOR";
  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState(false);
  const [diagnosis, setDiagnosis] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id) { setItem(null); return; }
    setLoading(true);
    doctorAPI.getClassify(id)
      .then((r) => { setItem(r.data); setDiagnosis(r.data.doctor_diagnosis || ""); })
      .catch((e) => toast.error(errMsg(e)))
      .finally(() => setLoading(false));
  }, [id]);

  const saveDiagnosis = async () => {
    if (!diagnosis.trim()) return;
    setSaving(true);
    try {
      const r = await doctorAPI.updateDiagnosis(id, diagnosis.trim());
      setItem(r.data);
      setEditing(false);
      toast.success("Diagnosis saved");
      onChanged && onChanged();
    } catch (e) { toast.error(errMsg(e)); }
    finally { setSaving(false); }
  };

  return (
    <Modal
      open={!!id} onClose={onClose}
      title="Classification details" maxWidth="max-w-3xl"
      footer={item && (
        <>
          <Button variant="danger" onClick={() => { onDelete(id); onClose(); }}>
            <Trash2 size={14} /> Delete
          </Button>
          <div className="flex-1" />
          <Button variant="ghost" onClick={onClose}>Close</Button>
        </>
      )}
    >
      {loading || !item ? (
        <div className="py-12 flex justify-center"><Spinner /></div>
      ) : (
        <div className="space-y-5">
          {/* Image preview */}
          <AuthedImage fileId={item.image_file_id} />

          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant="default">{item.image_category}</Badge>
            <Badge variant={item.ai_provider === "ollama" ? "success" : "info"}>
              <Cpu size={9} className="inline" /> {item.ai_provider || "ai"}
            </Badge>
            {item.ai_fallback_used && <Badge variant="warn">fallback</Badge>}
            <span className="text-xs text-muted ml-auto">
              {format(new Date(item.classified_at), "MMM d, yyyy h:mm a")}
            </span>
          </div>

          {item.clinical_notes && (
            <Section title="Clinical context">
              <p className="text-sm text-text">{item.clinical_notes}</p>
            </Section>
          )}

          {/* AI predictions */}
          <Section title={`AI predictions (${item.ai_predictions?.length || 0})`}>
            {item.ai_predictions?.length === 0 ? (
              <p className="text-sm text-muted italic">No predictions returned</p>
            ) : (
              <ul className="space-y-2">
                {item.ai_predictions.map((p, i) => {
                  const pct = Math.round(p.confidence * 100);
                  return (
                    <li key={i} className="border border-border rounded-lg p-3">
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <p className="font-medium text-text text-sm">{p.name}</p>
                        <Badge variant={pct >= 70 ? "warn" : pct >= 40 ? "info" : "default"}>
                          {pct}%
                        </Badge>
                      </div>
                      {/* Confidence bar */}
                      <div className="h-1.5 rounded-full bg-surface2 overflow-hidden">
                        <div className={cn(
                          "h-full",
                          pct >= 70 ? "bg-warn" : pct >= 40 ? "bg-info" : "bg-muted"
                        )} style={{ width: `${pct}%` }} />
                      </div>
                      {p.description && (
                        <p className="text-xs text-muted mt-1.5">{p.description}</p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Section>

          {item.ai_summary && (
            <Section title="AI summary">
              <p className="text-sm text-text">{item.ai_summary}</p>
            </Section>
          )}

          {item.ai_recommendations && (
            <Section title="Suggested next steps">
              <p className="text-sm text-text">{item.ai_recommendations}</p>
            </Section>
          )}

          {/* Doctor's clinical diagnosis (only doctors can write) */}
          {(item.doctor_diagnosis || isDoctorViewing) && (
            <Section title={isDoctorViewing ? "Your diagnosis" : "Doctor's diagnosis"}>
              {!isDoctorViewing && item.doctor_diagnosis ? (
                <p className="text-sm text-text whitespace-pre-wrap p-3 bg-accent/5 border border-accent/30 rounded-lg">
                  {item.doctor_diagnosis}
                </p>
              ) : !isDoctorViewing && !item.doctor_diagnosis ? (
                <p className="text-sm text-muted italic">A doctor has not yet recorded a diagnosis.</p>
              ) : editing || !item.doctor_diagnosis ? (
                <div className="space-y-2">
                  <Textarea rows={3} value={diagnosis}
                    onChange={(e) => setDiagnosis(e.target.value)}
                    placeholder="Confirm AI prediction or override with your own assessment" />
                  <div className="flex gap-2">
                    <Button onClick={saveDiagnosis} loading={saving} size="sm">Save</Button>
                    {item.doctor_diagnosis && (
                      <Button variant="ghost" size="sm" onClick={() => { setEditing(false); setDiagnosis(item.doctor_diagnosis); }}>
                        Cancel
                      </Button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-2">
                  <p className="text-sm text-text flex-1 whitespace-pre-wrap p-3 bg-accent/5 border border-accent/30 rounded-lg">
                    {item.doctor_diagnosis}
                  </p>
                  <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
                    <Pencil size={12} />
                  </Button>
                </div>
              )}
            </Section>
          )}
        </div>
      )}
    </Modal>
  );
}


function Section({ title, children }) {
  return (
    <div>
      <p className="text-xs font-semibold text-muted uppercase tracking-wider mb-1.5">{title}</p>
      {children}
    </div>
  );
}


function AuthedImage({ fileId }) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    if (!fileId) return;
    const token = localStorage.getItem("careai_token");
    fetch(fileURL(fileId), { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.blob())
      .then((b) => setUrl(URL.createObjectURL(b)))
      .catch(() => {});
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [fileId]);
  if (!url) return <div className="h-48 bg-surface2 rounded-lg flex items-center justify-center"><Spinner /></div>;
  return <img src={url} alt="analysis" className="max-h-72 rounded-lg mx-auto" />;
}
