"use client";
import { format } from "date-fns";
import {
  AlertTriangle, ChevronRight, FileText, Image as ImageIcon, Lock,
  Paperclip, Pill, Plus, Stethoscope, Trash2, Upload,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useDropzone } from "react-dropzone";
import toast from "react-hot-toast";

import {
  AuditLine, Badge, Button, Card, CardBody, CardHeader, EmptyState,
  Field, Input, Modal, PageHeader, Select, Spinner, Textarea,
} from "@/components/ui";
import { usePatientContext } from "@/features/physical/usePatientContext";
import { errMsg, healthAPI } from "@/lib/api";
import useAuthStore from "@/lib/auth";
import { cn, fileURL, formatBytes, formatRelative } from "@/lib/utils";


const VISIT_TYPES = [
  { value: "CONSULTATION", label: "Consultation" },
  { value: "FOLLOWUP",     label: "Follow-up"    },
  { value: "DIAGNOSTIC",   label: "Diagnostic"   },
  { value: "EMERGENCY",    label: "Emergency"    },
  { value: "OTHER",        label: "Other"        },
];

const ATTACHMENT_KINDS = [
  { value: "PRESCRIPTION",      label: "Prescription"     },
  { value: "LAB_REPORT",        label: "Lab report"       },
  { value: "IMAGING",           label: "Imaging / X-ray"  },
  { value: "DISCHARGE_SUMMARY", label: "Discharge summary"},
  { value: "OTHER",             label: "Other"            },
];

const visitTypeBadge = (t) => ({
  CONSULTATION: "info", FOLLOWUP: "default", DIAGNOSTIC: "warn",
  EMERGENCY: "danger", OTHER: "default",
}[t] || "default");

const attachmentIcon = (kind) => ({
  PRESCRIPTION: Pill, LAB_REPORT: FileText, IMAGING: ImageIcon,
  DISCHARGE_SUMMARY: FileText, OTHER: Paperclip,
}[kind] || Paperclip);


export default function VisitsPage() {
  const { user } = useAuthStore();
  const { patientId, picker } = usePatientContext();
  const isDelegated = user?.role !== "ELDERLY";
  const isDoctor = user?.role === "DOCTOR";

  const [visits, setVisits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [openVisit, setOpenVisit] = useState(null);

  useEffect(() => {
    if (isDelegated && !patientId) { setLoading(false); return; }
    setLoading(true);
    healthAPI.listVisits(patientId)
      .then((r) => setVisits(r.data))
      .catch((e) => setError(errMsg(e)))
      .finally(() => setLoading(false));
  }, [patientId, isDelegated]);

  const reload = async () => {
    if (isDelegated && !patientId) return;
    const r = await healthAPI.listVisits(patientId);
    setVisits(r.data);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Visits & Medical Records"
        description={isDoctor
          ? "Create visits and attach prescriptions, lab reports, imaging."
          : "View medical history. Doctors add records during consultations."}
        action={
          isDoctor && (!isDelegated || patientId) && (
            <Button onClick={() => setShowCreate(true)}>
              <Plus size={14} /> New visit
            </Button>
          )
        }
      />
      {picker}

      {/* Read-only notice for non-doctors */}
      {!isDoctor && (
        <Card className="border-info/30 bg-info/5">
          <CardBody>
            <div className="flex items-center gap-3">
              <Lock size={16} className="text-info flex-shrink-0" />
              <p className="text-sm text-text">
                <span className="font-semibold">Read-only access.</span>{" "}
                <span className="text-muted">
                  Only doctors can create visits or attach prescriptions.
                </span>
              </p>
            </div>
          </CardBody>
        </Card>
      )}

      <Card>
        <CardHeader>
          <h2 className="font-semibold text-text">All visits</h2>
        </CardHeader>

        {loading ? (
          <div className="py-12 flex justify-center"><Spinner size={26} /></div>
        ) : error ? (
          <div className="px-6 py-4 text-sm text-danger">{error}</div>
        ) : visits.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No visits recorded"
            description={isDoctor
              ? "Create the first visit to start the medical history."
              : "Your doctor will add visit records here."}
          />
        ) : (
          <ul className="divide-y divide-border">
            {visits.map((v) => (
              <li
                key={v.id}
                onClick={() => setOpenVisit(v.id)}
                className="px-6 py-4 flex items-center gap-4 cursor-pointer hover:bg-surface2 transition-colors"
              >
                <div className="w-10 h-10 rounded-xl bg-accent/10 text-accent flex items-center justify-center flex-shrink-0">
                  <Stethoscope size={18} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-medium text-text truncate">{v.title}</p>
                    <Badge variant={visitTypeBadge(v.visit_type)}>
                      {VISIT_TYPES.find((t) => t.value === v.visit_type)?.label || v.visit_type}
                    </Badge>
                    {v.attachments?.length > 0 && (
                      <Badge variant="default">
                        <Paperclip size={10} className="inline mr-0.5" />
                        {v.attachments.length}
                      </Badge>
                    )}
                  </div>
                  {v.diagnosis && (
                    <p className="text-sm text-muted mt-0.5 line-clamp-1">{v.diagnosis}</p>
                  )}
                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    <span className="text-xs text-muted">
                      {format(new Date(v.visit_date), "MMM d, yyyy")}
                    </span>
                    {v.doctor_name && (
                      <span className="text-xs text-info">· {v.doctor_name}</span>
                    )}
                  </div>
                </div>
                <ChevronRight size={16} className="text-muted flex-shrink-0" />
              </li>
            ))}
          </ul>
        )}
      </Card>

      <CreateVisitModal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        patientId={patientId}
        onCreated={async (id) => {
          setShowCreate(false);
          await reload();
          setOpenVisit(id);
        }}
      />

      <VisitDetailModal
        visitId={openVisit}
        onClose={() => setOpenVisit(null)}
        onChanged={reload}
        canEdit={isDoctor}
      />
    </div>
  );
}


// ════════════════════════════════════════════════════════════════════════════
// Create-visit modal (DOCTOR only — gating done in parent)
// ════════════════════════════════════════════════════════════════════════════
function CreateVisitModal({ open, onClose, patientId, onCreated }) {
  const [form, setForm] = useState({
    visit_type: "CONSULTATION",
    visit_date: format(new Date(), "yyyy-MM-dd'T'HH:mm"),
    title: "",
    diagnosis: "",
    prescription_text: "",
    notes: "",
    follow_up_at: "",
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setForm({
        visit_type: "CONSULTATION",
        visit_date: format(new Date(), "yyyy-MM-dd'T'HH:mm"),
        title: "", diagnosis: "", prescription_text: "", notes: "", follow_up_at: "",
      });
    }
  }, [open]);

  const submit = async (e) => {
    e.preventDefault();
    if (!patientId) return toast.error("No patient selected");
    setSaving(true);
    try {
      const payload = {
        patient_id: patientId,
        visit_type: form.visit_type,
        title: form.title.trim(),
        visit_date: new Date(form.visit_date).toISOString(),
        diagnosis: form.diagnosis || null,
        prescription_text: form.prescription_text || null,
        notes: form.notes || null,
        follow_up_at: form.follow_up_at ? new Date(form.follow_up_at).toISOString() : null,
      };
      const { data } = await healthAPI.createVisit(payload);
      toast.success("Visit created");
      await onCreated(data.id);
    } catch (e) {
      toast.error(errMsg(e, "Could not save visit"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open} onClose={onClose} title="New visit" maxWidth="max-w-2xl"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} loading={saving}>Create</Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Type" required>
            <Select value={form.visit_type}
                    onChange={(e) => setForm({ ...form, visit_type: e.target.value })}>
              {VISIT_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </Select>
          </Field>
          <Field label="Date & time" required>
            <Input type="datetime-local" required value={form.visit_date}
                   onChange={(e) => setForm({ ...form, visit_date: e.target.value })} />
          </Field>
        </div>
        <Field label="Title" required hint="Short summary, e.g. 'Routine BP checkup'">
          <Input required value={form.title} maxLength={255}
                 onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </Field>
        <Field label="Diagnosis">
          <Textarea rows={2} value={form.diagnosis}
                    onChange={(e) => setForm({ ...form, diagnosis: e.target.value })}
                    placeholder="Findings, conditions identified" />
        </Field>
        <Field label="Prescription (text)" hint="Free-text rx; you can also attach a PDF after creating">
          <Textarea rows={3} value={form.prescription_text}
                    onChange={(e) => setForm({ ...form, prescription_text: e.target.value })}
                    placeholder="e.g. Amlodipine 5mg once daily for 30 days" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Follow-up date" hint="Optional">
            <Input type="datetime-local" value={form.follow_up_at}
                   onChange={(e) => setForm({ ...form, follow_up_at: e.target.value })} />
          </Field>
          <Field label="Notes">
            <Textarea rows={2} value={form.notes}
                      onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </Field>
        </div>
      </form>
    </Modal>
  );
}


// ════════════════════════════════════════════════════════════════════════════
// Visit detail modal — view + (doctor only) attach files
// ════════════════════════════════════════════════════════════════════════════
function VisitDetailModal({ visitId, onClose, onChanged, canEdit }) {
  const [visit, setVisit] = useState(null);
  const [loading, setLoading] = useState(false);
  const [attaching, setAttaching] = useState(false);

  useEffect(() => {
    if (!visitId) { setVisit(null); return; }
    setLoading(true);
    healthAPI.getVisit(visitId)
      .then((r) => setVisit(r.data))
      .catch((e) => toast.error(errMsg(e)))
      .finally(() => setLoading(false));
  }, [visitId]);

  const reload = async () => {
    const r = await healthAPI.getVisit(visitId);
    setVisit(r.data);
    onChanged && onChanged();
  };

  const handleDelete = async () => {
    if (!confirm("Delete this visit? Attachments will also be removed.")) return;
    try {
      await healthAPI.deleteVisit(visitId);
      toast.success("Visit deleted");
      onClose();
      onChanged && onChanged();
    } catch (e) { toast.error(errMsg(e, "Could not delete")); }
  };

  const handleDeleteAttachment = async (id) => {
    if (!confirm("Remove this attachment?")) return;
    try {
      await healthAPI.deleteAttachment(id);
      toast.success("Removed");
      await reload();
    } catch (e) { toast.error(errMsg(e, "Could not delete")); }
  };

  return (
    <Modal
      open={!!visitId} onClose={onClose}
      title={visit?.title || "Visit"} maxWidth="max-w-3xl"
      footer={
        canEdit && visit && (
          <>
            <Button variant="danger" onClick={handleDelete}>
              <Trash2 size={14} /> Delete visit
            </Button>
            <div className="flex-1" />
            <Button variant="ghost" onClick={onClose}>Close</Button>
          </>
        )
      }
    >
      {loading || !visit ? (
        <div className="py-12 flex justify-center"><Spinner /></div>
      ) : (
        <div className="space-y-5">
          {/* Meta */}
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant={visitTypeBadge(visit.visit_type)}>
              {VISIT_TYPES.find((t) => t.value === visit.visit_type)?.label}
            </Badge>
            <span className="text-xs text-muted">
              {format(new Date(visit.visit_date), "MMM d, yyyy · h:mm a")}
            </span>
          </div>

          {visit.doctor_name && (
            <div className="flex items-center gap-2 text-sm">
              <Stethoscope size={14} className="text-info" />
              <span className="font-medium text-text">{visit.doctor_name}</span>
              {visit.doctor_specialty && (
                <span className="text-muted">· {visit.doctor_specialty}</span>
              )}
            </div>
          )}

          {/* Sections */}
          {visit.diagnosis && (
            <Section title="Diagnosis">
              <p className="text-sm text-text whitespace-pre-wrap">{visit.diagnosis}</p>
            </Section>
          )}
          {visit.prescription_text && (
            <Section title="Prescription">
              <pre className="text-sm text-text whitespace-pre-wrap font-sans
                              bg-surface2 rounded-lg p-3">{visit.prescription_text}</pre>
            </Section>
          )}
          {visit.notes && (
            <Section title="Notes">
              <p className="text-sm text-text whitespace-pre-wrap">{visit.notes}</p>
            </Section>
          )}
          {visit.follow_up_at && (
            <Section title="Follow-up">
              <p className="text-sm text-text">
                {format(new Date(visit.follow_up_at), "MMM d, yyyy · h:mm a")}
              </p>
            </Section>
          )}

          {/* Attachments */}
          <Section title={`Attachments (${visit.attachments.length})`}>
            {visit.attachments.length === 0 ? (
              <p className="text-xs text-muted">No attachments yet.</p>
            ) : (
              <ul className="space-y-2">
                {visit.attachments.map((a) => {
                  const I = attachmentIcon(a.kind);
                  return (
                    <li key={a.id}
                        className="flex items-center gap-3 p-3 rounded-xl border border-border bg-surface">
                      <I size={16} className="text-muted flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-text truncate">
                          {a.filename || "file"}
                        </p>
                        <div className="flex items-center gap-2 text-xs text-muted">
                          <span>{ATTACHMENT_KINDS.find((k) => k.value === a.kind)?.label || a.kind}</span>
                          {a.size_bytes ? <span>· {formatBytes(a.size_bytes)}</span> : null}
                          {a.created_by?.name && <span>· by {a.created_by.name}</span>}
                        </div>
                      </div>
                      <AuthedDownloadLink fileId={a.file_id} filename={a.filename} />
                      {canEdit && (
                        <button onClick={() => handleDeleteAttachment(a.id)}
                                className="p-2 rounded-lg text-muted hover:text-danger hover:bg-danger/10">
                          <Trash2 size={14} />
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            {canEdit && (
              <div className="mt-3">
                <AttachmentUploader
                  visitId={visit.id}
                  onUploaded={reload}
                  busy={attaching}
                  setBusy={setAttaching}
                />
              </div>
            )}
          </Section>

          <AuditLine
            audit={visit.created_by}
            when={`created ${formatRelative(visit.created_at)}`}
          />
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


// ════════════════════════════════════════════════════════════════════════════
// Authed download link — fetches with token, triggers download via blob URL
// ════════════════════════════════════════════════════════════════════════════
function AuthedDownloadLink({ fileId, filename }) {
  const [loading, setLoading] = useState(false);

  const onClick = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem("careai_token");
      const r = await fetch(fileURL(fileId), {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const blob = await r.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename || "file";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      toast.error("Download failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button variant="ghost" size="sm" onClick={onClick} loading={loading}>
      View
    </Button>
  );
}


// ════════════════════════════════════════════════════════════════════════════
// Attachment uploader — small inline form
// ════════════════════════════════════════════════════════════════════════════
function AttachmentUploader({ visitId, onUploaded, busy, setBusy }) {
  const [kind, setKind] = useState("PRESCRIPTION");
  const [file, setFile] = useState(null);
  const [description, setDescription] = useState("");

  const dropzone = useDropzone({
    onDrop: (accepted) => accepted[0] && setFile(accepted[0]),
    maxFiles: 1, maxSize: 100 * 1024 * 1024,
    accept: { "image/*": [], "application/pdf": [".pdf"] },
  });

  const submit = async () => {
    if (!file) return toast.error("Select a file first");
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("kind", kind);
      if (description) fd.append("description", description);
      await healthAPI.attachToVisit(visitId, fd);
      toast.success("Attached");
      setFile(null);
      setDescription("");
      await onUploaded();
    } catch (e) {
      toast.error(errMsg(e, "Upload failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="border-2 border-dashed border-border rounded-xl p-3 space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <Select value={kind} onChange={(e) => setKind(e.target.value)}>
          {ATTACHMENT_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
        </Select>
        <Input value={description} onChange={(e) => setDescription(e.target.value)}
               placeholder="Description (optional)" />
      </div>
      <div
        {...dropzone.getRootProps()}
        className={cn(
          "rounded-lg p-3 text-center cursor-pointer text-sm transition-colors",
          dropzone.isDragActive
            ? "bg-accent/10 text-accent"
            : "bg-surface2 text-muted hover:text-text"
        )}
      >
        <input {...dropzone.getInputProps()} />
        {file ? (
          <span className="text-text font-medium">{file.name} <span className="text-muted">({formatBytes(file.size)})</span></span>
        ) : (
          <span>Tap or drop a file (PDF, image)</span>
        )}
      </div>
      <Button onClick={submit} loading={busy} className="w-full" size="sm" disabled={!file}>
        <Upload size={12} /> Attach
      </Button>
    </div>
  );
}
