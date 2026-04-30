"use client";
import { format } from "date-fns";
import {
  AlertTriangle, Building2, Calendar, Cpu, FileText, Paperclip,
  Pill, Plus, Sparkles, Stethoscope, Trash2, Upload, User, X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useDropzone } from "react-dropzone";
import toast from "react-hot-toast";

import {
  Badge, Button, Card, CardBody, CardHeader, EmptyState,
  Field, Modal, PageHeader, Spinner, TabSwitch, Textarea,
} from "@/components/ui";
import { usePatientContext } from "@/features/physical/usePatientContext";
import { errMsg, prescriptionsAPI, uploadedPrescriptionsAPI } from "@/lib/api";
import useAuthStore from "@/lib/auth";
import { fileURL, formatBytes } from "@/lib/utils";


export default function PrescriptionsPage() {
  const [tab, setTab] = useState("doctor");

  return (
    <div className="space-y-6">
      <PageHeader title="Prescriptions" description="View doctor-issued prescriptions and upload your own from external clinics." />

      <TabSwitch
        value={tab} onChange={setTab}
        items={[
          { value: "doctor",   label: "From Doctors",     icon: Stethoscope },
          { value: "uploaded", label: "Uploaded",         icon: Upload },
        ]}
      />

      {tab === "doctor"   && <DoctorPrescriptionsTab />}
      {tab === "uploaded" && <UploadedPrescriptionsTab />}
    </div>
  );
}


// ════════════════════════════════════════════════════════════════════════════
// TAB 1: Doctor-issued prescriptions
// ════════════════════════════════════════════════════════════════════════════
function DoctorPrescriptionsTab() {
  const { user } = useAuthStore();
  const { patientId } = usePatientContext();
  const isDelegated = user?.role !== "ELDERLY";

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [summarizing, setSummarizing] = useState(false);
  const [summary, setSummary] = useState(null);
  const [summaryFor, setSummaryFor] = useState(null);

  const reload = async () => {
    if (isDelegated && !patientId) { setLoading(false); return; }
    setLoading(true); setError(null);
    try {
      const r = await prescriptionsAPI.list(patientId);
      setItems(r.data);
    } catch (e) {
      setError(errMsg(e, "Could not load prescriptions"));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { reload(); }, [patientId, isDelegated]);

  const handleSummarize = async (item) => {
    setSummarizing(true);
    setSummaryFor(item);
    try {
      let data;
      if (item.text) {
        const r = await prescriptionsAPI.summarize(item.text);
        data = r.data;
      } else if (item.attachments?.length > 0) {
        const r = await prescriptionsAPI.summarizeAttachment(item.attachments[0].attachment_id);
        data = r.data;
      } else {
        toast.error("Nothing to summarize");
        setSummaryFor(null);
        return;
      }
      setSummary(data);
    } catch (e) {
      toast.error(errMsg(e, "AI summary failed"));
      setSummaryFor(null);
    } finally {
      setSummarizing(false);
    }
  };

  // Group by visit
  const byVisit = {};
  items.forEach((it) => {
    if (!byVisit[it.visit_id]) {
      byVisit[it.visit_id] = {
        visit_id: it.visit_id,
        visit_title: it.visit_title,
        visit_date: it.visit_date,
        doctor_name: it.doctor_name,
        doctor_specialty: it.doctor_specialty,
        text: null,
        attachments: [],
      };
    }
    if (it.prescription_text) byVisit[it.visit_id].text = it.prescription_text;
    if (it.attachment_id)     byVisit[it.visit_id].attachments.push(it);
  });
  const groups = Object.values(byVisit);

  if (loading) return <Card><CardBody className="text-center py-12"><Spinner size={28} /></CardBody></Card>;

  if (isDelegated && !patientId) {
    return <Card><CardBody><p className="text-sm text-muted">Select a patient to view their prescriptions.</p></CardBody></Card>;
  }

  if (error) {
    return (
      <Card className="border-danger/30 bg-danger/5">
        <CardBody><p className="text-sm text-danger">{error}</p></CardBody>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <h2 className="font-semibold text-text">Prescriptions issued by your doctors</h2>
        </CardHeader>
        {groups.length === 0 ? (
          <EmptyState
            icon={Pill}
            title="No prescriptions yet"
            description="Prescriptions will appear here once your doctor records a visit on CareAI."
          />
        ) : (
          <ul className="divide-y divide-border">
            {groups.map((g) => (
              <DoctorPrescriptionRow key={g.visit_id} g={g}
                onSummarize={handleSummarize}
                summarizing={summarizing}
                summaryFor={summaryFor} />
            ))}
          </ul>
        )}
      </Card>

      <SummaryModal summary={summary} onClose={() => { setSummary(null); setSummaryFor(null); }} />
    </>
  );
}


function DoctorPrescriptionRow({ g, onSummarize, summarizing, summaryFor }) {
  return (
    <li className="px-6 py-4">
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="flex-1 min-w-0">
          <p className="font-medium text-text">{g.visit_title}</p>
          <div className="flex items-center gap-3 text-xs text-muted mt-0.5 flex-wrap">
            <span className="flex items-center gap-1"><Calendar size={11} />{format(new Date(g.visit_date), "PPP")}</span>
            {g.doctor_name && <span className="flex items-center gap-1"><Stethoscope size={11} />{g.doctor_name}{g.doctor_specialty && ` · ${g.doctor_specialty}`}</span>}
          </div>
        </div>
        {(g.text || g.attachments.length > 0) && (
          <Button onClick={() => onSummarize(g)} size="sm" variant="secondary"
                  loading={summarizing && summaryFor?.visit_id === g.visit_id}>
            <Sparkles size={12} /> AI summary
          </Button>
        )}
      </div>

      {g.text && (
        <pre className="text-sm text-text bg-surface2 p-3 rounded-lg whitespace-pre-wrap font-sans mt-2">
          {g.text}
        </pre>
      )}

      {g.attachments.length > 0 && (
        <div className="flex flex-wrap gap-2 mt-2">
          {g.attachments.map((a) => (
            <a key={a.attachment_id} href={fileURL(a.attachment_id)}
               target="_blank" rel="noreferrer"
               className="text-sm flex items-center gap-1.5 px-2 py-1 rounded-md
                          bg-surface2 hover:bg-accent/10 text-text hover:text-accent">
              <Paperclip size={12} />{a.attachment_filename}
            </a>
          ))}
        </div>
      )}
    </li>
  );
}


// ════════════════════════════════════════════════════════════════════════════
// TAB 2: Uploaded prescriptions (patient/family-uploaded)
// ════════════════════════════════════════════════════════════════════════════
function UploadedPrescriptionsTab() {
  const { user } = useAuthStore();
  const { patientId } = usePatientContext();
  const isDelegated = user?.role !== "ELDERLY";

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showUpload, setShowUpload] = useState(false);

  const reload = async () => {
    if (isDelegated && !patientId) { setLoading(false); return; }
    setLoading(true);
    try {
      const r = await uploadedPrescriptionsAPI.list(patientId);
      setItems(r.data);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { reload(); }, [patientId, isDelegated]);

  const handleDelete = async (id) => {
    if (!confirm("Delete this prescription?")) return;
    try {
      await uploadedPrescriptionsAPI.delete(id);
      toast.success("Deleted");
      reload();
    } catch (e) {
      toast.error(errMsg(e));
    }
  };

  if (loading) return <Card><CardBody className="text-center py-12"><Spinner size={28} /></CardBody></Card>;

  if (isDelegated && !patientId) {
    return <Card><CardBody><p className="text-sm text-muted">Select a patient to view their prescriptions.</p></CardBody></Card>;
  }

  return (
    <>
      <Card>
        <CardHeader className="flex items-center justify-between">
          <h2 className="font-semibold text-text">Uploaded prescriptions</h2>
          <Button size="sm" onClick={() => setShowUpload(true)}>
            <Plus size={12} /> Upload prescription
          </Button>
        </CardHeader>
        {items.length === 0 ? (
          <EmptyState
            icon={Upload}
            title="No uploaded prescriptions"
            description="Upload prescriptions from external doctors to keep all your records in one place."
            action={<Button size="sm" onClick={() => setShowUpload(true)}><Plus size={12} /> Upload now</Button>}
          />
        ) : (
          <ul className="divide-y divide-border">
            {items.map((p) => (
              <UploadedPrescriptionRow key={p.id} p={p} onDelete={handleDelete}
                                       canDelete={user?.id === p.created_by?.user_id || user?.id === p.patient_id} />
            ))}
          </ul>
        )}
      </Card>

      <UploadModal open={showUpload}
                   onClose={() => setShowUpload(false)}
                   onSaved={() => { setShowUpload(false); reload(); }}
                   patientId={isDelegated ? patientId : null} />
    </>
  );
}


function UploadedPrescriptionRow({ p, onDelete, canDelete }) {
  return (
    <li className="px-6 py-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            {p.doctor_name && (
              <span className="font-medium text-text flex items-center gap-1.5">
                <Stethoscope size={12} className="text-accent" />
                {p.doctor_name}
              </span>
            )}
            {p.doctor_specialty && <Badge variant="default">{p.doctor_specialty}</Badge>}
          </div>
          <div className="flex items-center gap-3 text-xs text-muted flex-wrap">
            {p.clinic_name && <span className="flex items-center gap-1"><Building2 size={11} />{p.clinic_name}</span>}
            {p.issued_at && <span className="flex items-center gap-1"><Calendar size={11} />{format(new Date(p.issued_at), "PPP")}</span>}
            {p.created_by?.name && p.created_by.role !== "ELDERLY" && (
              <span className="flex items-center gap-1"><User size={11} />uploaded by {p.created_by.name}</span>
            )}
          </div>

          {p.prescription_text && (
            <pre className="text-sm text-text bg-surface2 p-3 rounded-lg whitespace-pre-wrap font-sans mt-2">
              {p.prescription_text}
            </pre>
          )}

          {p.file_id && (
            <a href={fileURL(p.file_id)} target="_blank" rel="noreferrer"
               className="text-sm inline-flex items-center gap-1.5 px-2 py-1 rounded-md
                          bg-surface2 hover:bg-accent/10 text-text hover:text-accent mt-2">
              <Paperclip size={12} />{p.file_filename || "Attached file"}
            </a>
          )}

          {p.notes && (
            <p className="text-xs text-muted italic mt-2">Note: {p.notes}</p>
          )}
        </div>
        {canDelete && (
          <Button variant="ghost" size="sm" onClick={() => onDelete(p.id)} title="Delete">
            <Trash2 size={12} />
          </Button>
        )}
      </div>
    </li>
  );
}


// ════════════════════════════════════════════════════════════════════════════
// Upload modal
// ════════════════════════════════════════════════════════════════════════════
function UploadModal({ open, onClose, onSaved, patientId }) {
  const [doctorName, setDoctorName] = useState("");
  const [doctorSpecialty, setDoctorSpecialty] = useState("");
  const [clinicName, setClinicName] = useState("");
  const [text, setText] = useState("");
  const [issuedAt, setIssuedAt] = useState("");
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const dropzone = useDropzone({
    onDrop: (accepted) => accepted[0] && setFile(accepted[0]),
    accept: { "application/pdf": [".pdf"], "image/*": [".jpg", ".jpeg", ".png"] },
    maxFiles: 1,
    maxSize: 10 * 1024 * 1024,
  });

  const reset = () => {
    setDoctorName(""); setDoctorSpecialty(""); setClinicName("");
    setText(""); setIssuedAt(""); setNotes(""); setFile(null);
  };

  const handleSubmit = async () => {
    if (!text.trim() && !file) {
      toast.error("Provide prescription text or upload a file");
      return;
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      if (patientId)              fd.append("patient_id", patientId);
      if (doctorName.trim())      fd.append("doctor_name", doctorName.trim());
      if (doctorSpecialty.trim()) fd.append("doctor_specialty", doctorSpecialty.trim());
      if (clinicName.trim())      fd.append("clinic_name", clinicName.trim());
      if (text.trim())            fd.append("prescription_text", text.trim());
      if (issuedAt)               fd.append("issued_at", new Date(issuedAt).toISOString());
      if (notes.trim())           fd.append("notes", notes.trim());
      if (file)                   fd.append("file", file);

      await uploadedPrescriptionsAPI.upload(fd);
      toast.success("Prescription uploaded");
      reset();
      onSaved();
    } catch (e) {
      toast.error(errMsg(e, "Upload failed"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Upload Prescription" maxWidth="max-w-2xl">
      <div className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Field label="Doctor name">
            <input type="text" value={doctorName} onChange={(e) => setDoctorName(e.target.value)}
                   placeholder="e.g. Dr. Rahman"
                   className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-text" />
          </Field>
          <Field label="Specialty">
            <input type="text" value={doctorSpecialty} onChange={(e) => setDoctorSpecialty(e.target.value)}
                   placeholder="e.g. Cardiology"
                   className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-text" />
          </Field>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Field label="Clinic / hospital">
            <input type="text" value={clinicName} onChange={(e) => setClinicName(e.target.value)}
                   placeholder="e.g. Apollo Hospitals"
                   className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-text" />
          </Field>
          <Field label="Date issued">
            <input type="date" value={issuedAt} onChange={(e) => setIssuedAt(e.target.value)}
                   className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-text" />
          </Field>
        </div>

        <Field label="Prescription text"
               hint="Type or paste the medications prescribed. Either this or a file is required.">
          <Textarea rows={4} value={text} onChange={(e) => setText(e.target.value)}
                    placeholder={`e.g.\nAmlodipine 5mg, once daily\nMetoprolol 50mg, twice daily`} />
        </Field>

        <Field label="Attach file (optional)" hint="PDF or image, max 10 MB">
          {file ? (
            <div className="flex items-center gap-2 p-3 bg-surface2 rounded-lg">
              <Paperclip size={14} className="text-accent" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{file.name}</p>
                <p className="text-xs text-muted">{formatBytes(file.size)}</p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setFile(null)}>
                <X size={12} />
              </Button>
            </div>
          ) : (
            <div {...dropzone.getRootProps()}
              className={`rounded-xl p-6 text-center cursor-pointer text-sm border-2 border-dashed
                          ${dropzone.isDragActive ? "bg-accent/10 text-accent border-accent"
                                                  : "bg-surface2 text-muted border-border hover:text-text hover:border-accent/50"}`}>
              <input {...dropzone.getInputProps()} />
              <Upload size={20} className="mx-auto mb-1.5" />
              <p>Drop or tap to attach a PDF or image</p>
            </div>
          )}
        </Field>

        <Field label="Notes (optional)">
          <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)}
                    placeholder="Any additional context" />
        </Field>

        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSubmit} loading={submitting}>
            <Upload size={14} /> Upload
          </Button>
        </div>
      </div>
    </Modal>
  );
}


// ════════════════════════════════════════════════════════════════════════════
// AI Summary modal
// ════════════════════════════════════════════════════════════════════════════
function SummaryModal({ summary, onClose }) {
  if (!summary) return null;
  return (
    <Modal open={!!summary} onClose={onClose} title="AI Prescription Summary" maxWidth="max-w-2xl">
      <div className="space-y-4">
        <div className="flex items-center gap-2 flex-wrap">
          <Badge variant={summary.ai_provider === "ollama" ? "success" : "info"}>
            <Cpu size={9} className="inline" /> {summary.ai_provider}
          </Badge>
          {summary.ai_fallback_used && <Badge variant="warn">fallback</Badge>}
        </div>

        {summary.summary_text && (
          <div>
            <p className="text-xs font-semibold text-muted uppercase tracking-wider mb-1.5">Summary</p>
            <p className="text-sm text-text leading-relaxed">{summary.summary_text}</p>
          </div>
        )}

        {summary.medications?.length > 0 && (
          <div>
            <p className="text-xs font-semibold text-muted uppercase tracking-wider mb-1.5">Medications</p>
            <ul className="space-y-2">
              {summary.medications.map((m, i) => (
                <li key={i} className="p-3 bg-surface2 rounded-lg">
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span className="font-medium text-text">{m.name}</span>
                    {m.dose && <Badge variant="default">{m.dose}</Badge>}
                  </div>
                  <div className="text-xs text-muted mt-1">
                    {m.frequency && <span>{m.frequency}</span>}
                    {m.duration && <span> · {m.duration}</span>}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {summary.warnings?.length > 0 && (
          <div className="p-3 bg-warn/10 border border-warn/30 rounded-lg">
            <p className="text-xs font-semibold text-warn uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
              <AlertTriangle size={11} /> Warnings
            </p>
            <ul className="space-y-1">
              {summary.warnings.map((w, i) => (
                <li key={i} className="text-sm text-text">• {w}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Modal>
  );
}
