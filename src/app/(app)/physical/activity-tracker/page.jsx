"use client";
import {
  Activity, AlertTriangle, CheckCircle2, FileVideo, Play, Upload,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useDropzone } from "react-dropzone";
import toast from "react-hot-toast";

import {
  AuditLine, Badge, Button, Card, CardBody, CardHeader, EmptyState,
  PageHeader, Spinner,
} from "@/components/ui";
import { usePatientContext } from "@/features/physical/usePatientContext";
import { errMsg, physicalAPI } from "@/lib/api";
import useAuthStore from "@/lib/auth";
import { cn, fileURL, formatBytes, formatRelative } from "@/lib/utils";


/**
 * Authenticated <video> source.
 *
 * The /files/{id} endpoint requires a Bearer token, but <video src=> can't
 * send headers. We fetch the file as a blob, then point the <video> at the
 * resulting blob URL. Cleanup happens on unmount.
 */
function AuthedVideo({ fileId, className }) {
  const [url, setUrl] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!fileId) return;
    let cancelled = false;
    let createdUrl = null;

    const token = typeof window !== "undefined" ? localStorage.getItem("careai_token") : null;
    fetch(fileURL(fileId), { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.ok ? r.blob() : Promise.reject(new Error(`HTTP ${r.status}`)))
      .then((blob) => {
        if (cancelled) return;
        createdUrl = URL.createObjectURL(blob);
        setUrl(createdUrl);
      })
      .catch((e) => !cancelled && setError(e.message));

    return () => {
      cancelled = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [fileId]);

  if (error) return <div className="text-xs text-danger">Could not load video: {error}</div>;
  if (!url)  return <div className="flex items-center justify-center py-6"><Spinner /></div>;
  return <video src={url} controls className={className} />;
}


export default function ActivityTrackerPage() {
  const { user } = useAuthStore();
  const { patientId, picker } = usePatientContext();
  const isDelegated = user?.role !== "ELDERLY";

  const [file, setFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [expanded, setExpanded] = useState(null); // history item to expand

  const onDrop = (accepted) => {
    if (accepted.length > 0) { setFile(accepted[0]); setResult(null); }
  };
  const dropzone = useDropzone({
    onDrop, maxFiles: 1,
    accept: { "video/*": [".mp4", ".mov", ".webm", ".mkv"] },
    maxSize: 100 * 1024 * 1024,
  });

  const reloadHistory = async () => {
    try {
      const r = await physicalAPI.fallHistory(patientId);
      setHistory(r.data);
    } catch { /* swallow */ }
  };
  useEffect(() => {
    if (isDelegated && !patientId) return;
    reloadHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patientId, isDelegated]);

  const submit = async (e) => {
    e.preventDefault();
    if (!file) return toast.error("Select a video first");
    setSubmitting(true); setResult(null);
    try {
      const fd = new FormData();
      fd.append("video", file);
      if (patientId) fd.append("patient_id", patientId);
      const { data } = await physicalAPI.detectFall(fd);
      setResult(data);
      data.fall_detected
        ? toast.error("⚠️ Fall detected", { duration: 6000 })
        : toast.success("No fall detected");
      await reloadHistory();
    } catch (err) {
      toast.error(errMsg(err, "Detection failed"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Activity Tracker & Fall Detection"
        description="Upload a video; AI analyzes for falls and stores the result."
      />
      {picker}

      <div className="grid lg:grid-cols-2 gap-6">
        {/* ── Upload ──────────────────────────────────────────────────────── */}
        <Card>
          <CardHeader>
            <h2 className="font-semibold text-text">Analyze video</h2>
          </CardHeader>
          <CardBody>
            <form onSubmit={submit} className="space-y-4">
              <div
                {...dropzone.getRootProps()}
                className={cn(
                  "border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-colors",
                  dropzone.isDragActive
                    ? "border-accent bg-accent/5"
                    : "border-border hover:border-accent/40"
                )}
              >
                <input {...dropzone.getInputProps()} />
                <div className="mx-auto w-14 h-14 rounded-2xl bg-surface2 flex items-center justify-center mb-3">
                  <FileVideo size={24} className="text-muted" />
                </div>
                {file ? (
                  <>
                    <p className="font-medium text-text truncate">{file.name}</p>
                    <p className="text-xs text-muted mt-0.5">{formatBytes(file.size)}</p>
                  </>
                ) : (
                  <>
                    <p className="font-medium text-text">
                      Tap or drop a video here
                    </p>
                    <p className="text-xs text-muted mt-0.5">
                      MP4, MOV, WebM — up to 100 MB
                    </p>
                  </>
                )}
              </div>

              <Button type="submit" loading={submitting}
                      className="w-full" size="lg" disabled={!file}>
                <Upload size={14} />
                {submitting ? "Analyzing…" : "Run detection"}
              </Button>

              {submitting && (
                <p className="text-xs text-muted text-center">
                  This can take 30 seconds to a few minutes depending on video length.
                </p>
              )}
            </form>
          </CardBody>
        </Card>

        {/* ── Result ──────────────────────────────────────────────────────── */}
        <Card>
          <CardHeader>
            <h2 className="font-semibold text-text">Result</h2>
          </CardHeader>
          <CardBody>
            {!result ? (
              <EmptyState
                icon={Activity}
                title="No result yet"
                description="Upload a video and run detection to see the analysis."
              />
            ) : (
              <div className="space-y-4">
                <div className={cn(
                  "p-4 rounded-2xl border-2",
                  result.fall_detected
                    ? "border-danger/50 bg-danger/5"
                    : "border-accent/40 bg-accent/5"
                )}>
                  <div className="flex items-center gap-2 mb-1">
                    {result.fall_detected
                      ? <AlertTriangle size={20} className="text-danger" />
                      : <CheckCircle2 size={20} className="text-accent" />
                    }
                    <p className={cn(
                      "font-semibold",
                      result.fall_detected ? "text-danger" : "text-accent"
                    )}>
                      {result.fall_detected ? "Fall detected" : "No fall detected"}
                    </p>
                    <Badge
                      variant={result.fall_detected ? "danger" : "success"}
                      className="ml-auto"
                    >
                      {Math.round(result.confidence * 100)}% confidence
                    </Badge>
                  </div>
                  <p className="text-xs text-muted mt-2">{result.message}</p>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="bg-surface2 rounded-lg px-3 py-2">
                    <p className="text-muted">Mode</p>
                    <p className="font-medium text-text capitalize">{result.mode}</p>
                  </div>
                  <div className="bg-surface2 rounded-lg px-3 py-2">
                    <p className="text-muted">Audio</p>
                    <p className="font-medium text-text">
                      {result.has_audio ? "Detected" : "None"}
                    </p>
                  </div>
                </div>

                {/* Annotated output video */}
                {result.output_video_file_id && (
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted">Annotated output</p>
                    <AuthedVideo
                      fileId={result.output_video_file_id}
                      className="w-full rounded-xl border border-border"
                    />
                  </div>
                )}

                {result.segments?.length > 0 && (
                  <details className="text-xs">
                    <summary className="cursor-pointer text-muted hover:text-text">
                      View {result.segments.length} segment{result.segments.length > 1 ? "s" : ""}
                    </summary>
                    <div className="mt-2 max-h-40 overflow-y-auto bg-surface2 rounded-lg p-2 font-mono">
                      {result.segments.map((s, i) => (
                        <div key={i} className="flex items-center gap-2 py-0.5">
                          <span className="text-muted">#{s.window ?? i}</span>
                          <span className={s.fall ? "text-danger font-bold" : "text-text"}>
                            {s.label || s.info || "—"}
                          </span>
                          {s.confidence != null && (
                            <span className="text-muted ml-auto">
                              {Math.round(s.confidence * 100)}%
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </details>
                )}
              </div>
            )}
          </CardBody>
        </Card>
      </div>

      {/* ── History ────────────────────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <h2 className="font-semibold text-text">Detection history</h2>
        </CardHeader>
        {history.length === 0 ? (
          <EmptyState icon={Activity} title="No detections yet" />
        ) : (
          <ul className="divide-y divide-border">
            {history.map((h) => (
              <li key={h.id} className="px-6 py-3">
                <div className="flex items-center gap-3">
                  <div className={cn(
                    "w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0",
                    h.fall_detected ? "bg-danger/10 text-danger" : "bg-accent/10 text-accent"
                  )}>
                    {h.fall_detected
                      ? <AlertTriangle size={16} />
                      : <CheckCircle2 size={16} />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-text">
                      {h.fall_detected ? "Fall detected" : "No fall detected"}
                    </p>
                    <AuditLine
                      audit={h.created_by}
                      when={formatRelative(h.detected_at)}
                      className="mt-0.5"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    {h.confidence != null && (
                      <Badge variant={h.fall_detected ? "danger" : "success"}>
                        {Math.round(h.confidence * 100)}%
                      </Badge>
                    )}
                    {h.output_video_file_id && (
                      <Button variant="ghost" size="sm"
                              onClick={() => setExpanded(expanded === h.id ? null : h.id)}>
                        <Play size={12} /> {expanded === h.id ? "Hide" : "Watch"}
                      </Button>
                    )}
                  </div>
                </div>
                {expanded === h.id && h.output_video_file_id && (
                  <div className="mt-3 pl-12">
                    <AuthedVideo
                      fileId={h.output_video_file_id}
                      className="w-full rounded-xl border border-border"
                    />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
