"use client";
import { CheckCircle2, Cpu, Image as ImageIcon, Pill, Upload, XCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useDropzone } from "react-dropzone";
import toast from "react-hot-toast";

import {
  AuditLine, Badge, Button, Card, CardBody, CardHeader, EmptyState,
  Field, Input, PageHeader, Spinner,
} from "@/components/ui";
import { usePatientContext } from "@/features/physical/usePatientContext";
import { errMsg, physicalAPI } from "@/lib/api";
import useAuthStore from "@/lib/auth";
import { cn, formatRelative } from "@/lib/utils";


export default function MedicationVerifyPage() {
  const { user } = useAuthStore();
  const { patientId, picker } = usePatientContext();
  const isDelegated = user?.role !== "ELDERLY";

  const [prescribed, setPrescribed] = useState("");
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);

  // Cleanup the object URL preview to avoid leaks
  useEffect(() => {
    if (!file) { setPreview(null); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const onDrop = (accepted) => {
    if (accepted.length > 0) {
      setFile(accepted[0]);
      setResult(null);
    }
  };
  const dropzone = useDropzone({
    onDrop, maxFiles: 1,
    accept: { "image/*": [".jpg", ".jpeg", ".png", ".webp", ".heic"] },
    maxSize: 10 * 1024 * 1024,
  });

  const reloadHistory = async () => {
    try {
      const r = await physicalAPI.verifyHistory(patientId);
      setHistory(r.data);
    } catch (e) { /* swallow */ }
  };

  useEffect(() => {
    if (isDelegated && !patientId) return;
    reloadHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patientId, isDelegated]);

  const submit = async (e) => {
    e.preventDefault();
    if (!file) return toast.error("Please add an image");
    if (!prescribed.trim()) return toast.error("Enter the prescribed medication");

    setSubmitting(true);
    setResult(null);
    try {
      const fd = new FormData();
      fd.append("image", file);
      fd.append("prescribed_medication", prescribed.trim());
      if (patientId) fd.append("patient_id", patientId);
      const { data } = await physicalAPI.verifyMedication(fd);
      setResult(data);
      if (data.matched) toast.success("Medication verified");
      else              toast.error("Medication did not match", { duration: 5000 });
      await reloadHistory();
    } catch (err) {
      toast.error(errMsg(err, "Verification failed"));
    } finally {
      setSubmitting(false);
    }
  };

  const reset = () => { setFile(null); setResult(null); setPrescribed(""); };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Medication Verification"
        description="Upload a photo of the medication; AI verifies it against the prescription."
      />
      {picker}

      <div className="grid lg:grid-cols-2 gap-6">
        {/* ── Form ─────────────────────────────────────────────────────────── */}
        <Card>
          <CardHeader>
            <h2 className="font-semibold text-text">Verify a medication</h2>
          </CardHeader>
          <CardBody>
            <form onSubmit={submit} className="space-y-4">
              <Field label="Prescribed medication" htmlFor="prescribed" required
                     hint="Brand name or generic — both are recognized">
                <Input id="prescribed" required value={prescribed}
                       onChange={(e) => setPrescribed(e.target.value)}
                       placeholder="e.g. Napa, Paracetamol, Metformin" />
              </Field>

              <div>
                <p className="text-xs font-medium text-muted uppercase tracking-wider mb-1.5">
                  Photo of medication <span className="text-danger">*</span>
                </p>
                <div
                  {...dropzone.getRootProps()}
                  className={cn(
                    "border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-colors",
                    dropzone.isDragActive
                      ? "border-accent bg-accent/5"
                      : "border-border hover:border-accent/40"
                  )}
                >
                  <input {...dropzone.getInputProps()} />
                  {preview ? (
                    <img src={preview} alt="preview"
                         className="max-h-44 mx-auto rounded-xl mb-2 object-contain" />
                  ) : (
                    <div className="mx-auto w-12 h-12 rounded-xl bg-surface2 flex items-center justify-center mb-3">
                      <ImageIcon size={20} className="text-muted" />
                    </div>
                  )}
                  <p className="text-sm font-medium text-text">
                    {file ? file.name : "Tap or drop an image here"}
                  </p>
                  <p className="text-xs text-muted mt-0.5">
                    JPG, PNG, WebP — up to 10 MB
                  </p>
                </div>
              </div>

              <div className="flex gap-2">
                <Button type="submit" loading={submitting} className="flex-1">
                  <Upload size={14} /> {submitting ? "Verifying…" : "Verify"}
                </Button>
                {(file || result) && (
                  <Button type="button" variant="ghost" onClick={reset}>Reset</Button>
                )}
              </div>
            </form>
          </CardBody>
        </Card>

        {/* ── Result ───────────────────────────────────────────────────────── */}
        <Card>
          <CardHeader>
            <h2 className="font-semibold text-text">Result</h2>
          </CardHeader>
          <CardBody>
            {!result ? (
              <EmptyState
                icon={Pill}
                title="No result yet"
                description="Upload a photo and tap Verify to see the AI analysis."
              />
            ) : (
              <div className="space-y-4">
                <div className={cn(
                  "p-4 rounded-2xl border-2",
                  result.matched
                    ? "border-accent/40 bg-accent/5"
                    : "border-danger/40 bg-danger/5"
                )}>
                  <div className="flex items-center gap-2 mb-2">
                    {result.matched
                      ? <CheckCircle2 size={20} className="text-accent" />
                      : <XCircle size={20} className="text-danger" />
                    }
                    <p className={cn(
                      "font-semibold",
                      result.matched ? "text-accent" : "text-danger"
                    )}>
                      {result.matched ? "Match confirmed" : "No match"}
                    </p>
                    <Badge variant={result.matched ? "success" : "danger"} className="ml-auto">
                      {Math.round(result.confidence * 100)}% confidence
                    </Badge>
                  </div>
                  {result.detected_medication && (
                    <p className="text-sm text-muted mt-2">
                      <span className="font-medium text-text">AI saw:</span>{" "}
                      {result.detected_medication}
                    </p>
                  )}
                </div>

                {result.warnings?.length > 0 && (
                  <div className="bg-warn/10 border border-warn/30 rounded-xl p-3">
                    <p className="text-xs font-semibold text-warn mb-1">Warnings</p>
                    <ul className="text-xs text-warn/90 space-y-0.5 list-disc list-inside">
                      {result.warnings.map((w, i) => <li key={i}>{w}</li>)}
                    </ul>
                  </div>
                )}

                {/* AI provider — important transparency */}
                <div className="text-xs text-muted flex items-center gap-2 pt-2 border-t border-border">
                  <Cpu size={12} />
                  <span>Provider:</span>
                  <Badge variant={result.ai_provider === "ollama" ? "success" : "info"}>
                    {result.ai_provider}
                  </Badge>
                  {result.ai_fallback_used && (
                    <span className="text-warn" title={result.ai_fallback_reason}>
                      (fallback used)
                    </span>
                  )}
                  <span className="ml-auto">{result.latency_ms}ms</span>
                </div>
              </div>
            )}
          </CardBody>
        </Card>
      </div>

      {/* ── History ────────────────────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <h2 className="font-semibold text-text">Verification history</h2>
        </CardHeader>
        {history.length === 0 ? (
          <EmptyState icon={Pill} title="No verifications yet" />
        ) : (
          <ul className="divide-y divide-border">
            {history.map((h) => (
              <li key={h.id} className="px-6 py-3 flex items-center gap-3">
                <div className={cn(
                  "w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0",
                  h.matched ? "bg-accent/10 text-accent" : "bg-danger/10 text-danger"
                )}>
                  {h.matched ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-text truncate">{h.prescribed_medication}</p>
                  <AuditLine
                    audit={h.created_by}
                    when={formatRelative(h.verified_at)}
                    className="mt-0.5"
                  />
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  {h.ai_provider && <Badge>{h.ai_provider}</Badge>}
                  {h.confidence != null && (
                    <Badge variant={h.matched ? "success" : "danger"}>
                      {Math.round(h.confidence * 100)}%
                    </Badge>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
