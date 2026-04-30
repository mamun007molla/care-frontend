"use client";
import { format, formatDistanceToNow } from "date-fns";
import {
  AlertCircle, AlertTriangle, ChevronRight, Cpu, FileText, ListChecks,
  Plus, Sparkles, Stethoscope, Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";

import {
  Badge, Button, Card, CardBody, CardHeader, EmptyState,
  Field, Input, Modal, PageHeader, Spinner, Textarea,
} from "@/components/ui";
import { errMsg, doctorAPI } from "@/lib/api";
import useAuthStore from "@/lib/auth";


const FLAG_BADGE = {
  high:     { variant: "danger",  label: "High"     },
  low:      { variant: "info",    label: "Low"      },
  abnormal: { variant: "warn",    label: "Abnormal" },
};


export default function SummarizePage() {
  const { user } = useAuthStore();

  // AI report summarizer — accessible to all roles

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [openId, setOpenId] = useState(null);

  const reload = async () => {
    setLoading(true);
    try {
      const r = await doctorAPI.listSummaries();
      setItems(r.data);
    } catch (e) { toast.error(errMsg(e)); }
    finally { setLoading(false); }
  };

  useEffect(() => { reload(); }, []);

  const handleDelete = async (id) => {
    if (!confirm("Delete this summary?")) return;
    try {
      await doctorAPI.deleteSummary(id);
      toast.success("Deleted");
      await reload();
    } catch (e) { toast.error(errMsg(e)); }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Report Summarizer"
        description="Paste any medical report — AI extracts key findings, abnormal values, recommendations."
        action={
          <Button onClick={() => setShowCreate(true)}>
            <Plus size={14} /> New summary
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <h2 className="font-semibold text-text">Past summaries ({items.length})</h2>
        </CardHeader>
        {loading ? (
          <div className="py-12 flex justify-center"><Spinner size={26} /></div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No summaries yet"
            description='Tap "New summary" to paste a report and let AI extract structured findings.'
          />
        ) : (
          <ul className="divide-y divide-border">
            {items.map((s) => {
              const abnormalCount = s.abnormal_values?.length || 0;
              return (
                <li key={s.id} onClick={() => setOpenId(s.id)}
                    className="px-6 py-4 flex items-center gap-3 cursor-pointer hover:bg-surface2">
                  <div className="w-10 h-10 rounded-xl bg-accent/10 text-accent flex items-center justify-center">
                    <FileText size={16} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-medium text-text truncate">{s.title}</p>
                      {abnormalCount > 0 && (
                        <Badge variant="warn">
                          {abnormalCount} abnormal
                        </Badge>
                      )}
                    </div>
                    {s.summary_text && (
                      <p className="text-sm text-muted line-clamp-1 mt-0.5">{s.summary_text}</p>
                    )}
                    <p className="text-xs text-muted mt-1">
                      {formatDistanceToNow(new Date(s.summarized_at), { addSuffix: true })}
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
        onDelete={handleDelete}
      />
    </div>
  );
}


function CreateModal({ open, onClose, onCreated }) {
  const [form, setForm] = useState({ title: "", text: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => { if (open) setForm({ title: "", text: "" }); }, [open]);

  const submit = async (e) => {
    e.preventDefault();
    if (form.text.length < 10) return toast.error("Paste a longer report");
    setSaving(true);
    try {
      const { data } = await doctorAPI.summarize({
        title: form.title.trim() || "Medical report",
        text: form.text,
      });
      toast.success(`Summary ready (${data.ai_provider})`);
      await onCreated(data.id);
    } catch (e) {
      toast.error(errMsg(e, "Summarization failed"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open} onClose={onClose}
      title="Summarize report" maxWidth="max-w-2xl"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} loading={saving}>
            <Sparkles size={14} /> Summarize
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="Report title" required>
          <Input required value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="e.g. CBC + Metabolic panel — 12 May" />
        </Field>
        <Field label="Report text" required hint="Paste the full report text — AI works with structured or free-form text">
          <Textarea rows={12} required value={form.text}
            onChange={(e) => setForm({ ...form, text: e.target.value })}
            placeholder="Paste the full report here..." />
        </Field>
      </form>
    </Modal>
  );
}


function DetailModal({ id, onClose, onDelete }) {
  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!id) { setItem(null); return; }
    setLoading(true);
    doctorAPI.getSummary(id)
      .then((r) => setItem(r.data))
      .catch((e) => toast.error(errMsg(e)))
      .finally(() => setLoading(false));
  }, [id]);

  return (
    <Modal
      open={!!id} onClose={onClose}
      title={item?.title || "Summary"} maxWidth="max-w-3xl"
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
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant={item.ai_provider === "ollama" ? "success" : "info"}>
              <Cpu size={9} className="inline" /> {item.ai_provider || "ai"}
            </Badge>
            {item.ai_fallback_used && <Badge variant="warn">fallback</Badge>}
            <span className="text-xs text-muted ml-auto">
              {format(new Date(item.summarized_at), "MMM d, yyyy h:mm a")}
            </span>
          </div>

          {item.summary_text && (
            <Section title="Summary">
              <p className="text-sm text-text leading-relaxed">{item.summary_text}</p>
            </Section>
          )}

          {item.key_findings?.length > 0 && (
            <Section title={`Key findings (${item.key_findings.length})`}>
              <ul className="space-y-1.5">
                {item.key_findings.map((f, i) => (
                  <li key={i} className="text-sm text-text flex items-start gap-2">
                    <ListChecks size={13} className="text-accent flex-shrink-0 mt-0.5" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {item.abnormal_values?.length > 0 && (
            <Section title={`Abnormal values (${item.abnormal_values.length})`}>
              <div className="border border-border rounded-xl overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-surface2 text-xs text-muted">
                    <tr>
                      <th className="text-left px-3 py-2 font-medium">Test</th>
                      <th className="text-left px-3 py-2 font-medium">Value</th>
                      <th className="text-left px-3 py-2 font-medium">Reference</th>
                      <th className="text-left px-3 py-2 font-medium">Flag</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {item.abnormal_values.map((a, i) => {
                      const flag = FLAG_BADGE[a.flag] || FLAG_BADGE.abnormal;
                      return (
                        <tr key={i}>
                          <td className="px-3 py-2 font-medium text-text">{a.name}</td>
                          <td className="px-3 py-2 text-text">{a.value}</td>
                          <td className="px-3 py-2 text-muted text-xs">{a.ref_range || "—"}</td>
                          <td className="px-3 py-2"><Badge variant={flag.variant}>{flag.label}</Badge></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Section>
          )}

          {item.recommendations?.length > 0 && (
            <Section title="Recommendations">
              <ul className="space-y-1.5">
                {item.recommendations.map((r, i) => (
                  <li key={i} className="text-sm text-text flex items-start gap-2">
                    <AlertTriangle size={13} className="text-warn flex-shrink-0 mt-0.5" />
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          <details className="pt-3 border-t border-border">
            <summary className="text-xs text-muted cursor-pointer hover:text-text">
              Original text
            </summary>
            <pre className="text-xs text-text whitespace-pre-wrap font-sans bg-surface2 rounded-lg p-3 mt-2 max-h-60 overflow-y-auto">
              {item.raw_text}
            </pre>
          </details>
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
