"use client";
import { format, formatDistanceToNow } from "date-fns";
import {
  Activity, Battery, Brain, Heart, Moon, Plus, Sparkles, Trash2, TrendingUp, Wind,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";

import {
  Badge, Button, Card, CardBody, CardHeader, EmptyState,
  Field, Modal, PageHeader, Spinner, StatCard, Textarea,
} from "@/components/ui";
import { usePatientContext } from "@/features/physical/usePatientContext";
import { errMsg, mentalAPI } from "@/lib/api";
import useAuthStore from "@/lib/auth";
import { cn } from "@/lib/utils";


// Slider definitions — all 1-5 where 5 is best
const SLIDERS = [
  { key: "mood",    label: "Mood",    icon: Heart,    color: "text-warn",
    low: "Sad", high: "Happy",
    emojis: ["😢", "🙁", "😐", "🙂", "😄"] },
  { key: "sleep",   label: "Sleep",   icon: Moon,     color: "text-info",
    low: "Poor", high: "Great",
    emojis: ["😵", "😪", "😐", "😌", "😴"] },
  { key: "energy",  label: "Energy",  icon: Battery,  color: "text-accent",
    low: "Drained", high: "Energetic",
    emojis: ["🔋", "🪫", "⚡", "✨", "💪"] },
  { key: "anxiety", label: "Calm",    icon: Wind,     color: "text-info",
    low: "Anxious", high: "Calm",
    emojis: ["😰", "😟", "😐", "😌", "🧘"] },
];

const SENTIMENT_BADGE = {
  positive: { variant: "success", label: "Positive" },
  negative: { variant: "danger",  label: "Negative" },
  neutral:  { variant: "default", label: "Neutral"  },
};


export default function MoodPage() {
  const { user } = useAuthStore();
  const { patientId, picker } = usePatientContext();
  const isDelegated = user?.role !== "ELDERLY";
  const isFamily = user?.role === "FAMILY";

  const [logs, setLogs] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showCreate, setShowCreate] = useState(false);

  // Family is blocked from this page entirely — show a polite notice
  if (isFamily) {
    return (
      <div className="space-y-4">
        <PageHeader title="Mood Tracker" />
        <Card className="border-warn/30 bg-warn/5">
          <CardBody className="text-center py-10">
            <Brain size={32} className="mx-auto text-warn mb-3" />
            <h2 className="font-semibold text-text">Mental health data is private</h2>
            <p className="text-sm text-muted mt-2 max-w-md mx-auto">
              Mood and chat data is shared only with the patient and their linked
              doctors. As a family member, you don't have access to this section.
            </p>
          </CardBody>
        </Card>
      </div>
    );
  }

  const reload = async () => {
    if (isDelegated && !patientId) { setLoading(false); return; }
    setLoading(true);
    try {
      const [l, s] = await Promise.all([
        mentalAPI.listMood(patientId).then((r) => r.data),
        mentalAPI.moodSummary(patientId, 30).then((r) => r.data),
      ]);
      setLogs(l); setSummary(s); setError(null);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { reload(); }, [patientId, isDelegated]);

  const handleDelete = async (id) => {
    if (!confirm("Delete this mood entry?")) return;
    try {
      await mentalAPI.deleteMood(id);
      toast.success("Deleted");
      await reload();
    } catch (e) { toast.error(errMsg(e, "Could not delete")); }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mood Tracker"
        description="Daily check-in across mood, sleep, energy, and calm. Optional notes get AI sentiment analysis."
        action={
          (!isDelegated || patientId) && user.role === "ELDERLY" && (
            <Button onClick={() => setShowCreate(true)}>
              <Plus size={14} /> Log mood
            </Button>
          )
        }
      />
      {picker}

      {loading ? (
        <div className="py-12 flex justify-center"><Spinner size={26} /></div>
      ) : error ? (
        <Card><CardBody className="text-danger text-sm">{error}</CardBody></Card>
      ) : (
        <>
          {/* Summary stats — last 30 days averages */}
          {summary && summary.entry_count > 0 && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {SLIDERS.map((s) => {
                const Icon = s.icon;
                const avg = summary[`avg_${s.key}`];
                return (
                  <StatCard
                    key={s.key}
                    label={`Avg ${s.label.toLowerCase()}`}
                    value={`${avg.toFixed(1)} / 5`}
                    icon={Icon} color={s.color}
                    sub={`${summary.entry_count} entries / ${summary.days}d`}
                  />
                );
              })}
            </div>
          )}

          {/* Trend chart (simple SVG) */}
          {summary?.trend?.length > 1 && (
            <Card>
              <CardHeader className="flex items-center gap-2">
                <TrendingUp size={16} className="text-accent" />
                <h2 className="font-semibold text-text">30-day trend</h2>
              </CardHeader>
              <CardBody>
                <TrendChart trend={summary.trend} />
              </CardBody>
            </Card>
          )}

          {/* Recent entries */}
          <Card>
            <CardHeader>
              <h2 className="font-semibold text-text">Recent entries ({logs.length})</h2>
            </CardHeader>
            {logs.length === 0 ? (
              <EmptyState
                icon={Brain}
                title="No mood entries yet"
                description="Log your first check-in to start tracking how you feel."
              />
            ) : (
              <ul className="divide-y divide-border">
                {logs.slice(0, 20).map((l) => (
                  <MoodRow key={l.id} log={l}
                    canDelete={user.role === "ELDERLY"}
                    onDelete={() => handleDelete(l.id)} />
                ))}
              </ul>
            )}
          </Card>
        </>
      )}

      <CreateMoodModal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        onSaved={async () => { setShowCreate(false); await reload(); }}
      />
    </div>
  );
}


// ════════════════════════════════════════════════════════════════════════════
// Single mood entry row
// ════════════════════════════════════════════════════════════════════════════
function MoodRow({ log, canDelete, onDelete }) {
  return (
    <li className="px-6 py-4">
      <div className="flex items-start gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 flex-wrap">
            {SLIDERS.map((s) => (
              <div key={s.key} className="flex items-center gap-1.5 text-xs">
                <span className="text-muted">{s.label}:</span>
                <span className="text-base">{s.emojis[log[s.key] - 1]}</span>
                <span className="font-medium text-text">{log[s.key]}</span>
              </div>
            ))}
          </div>
          {log.note && (
            <p className="text-sm text-text mt-2 italic">"{log.note}"</p>
          )}

          {/* AI insight + suggestion block */}
          {(log.ai_insight || log.ai_suggestion) && (
            <div className="mt-3 p-3 rounded-lg bg-accent/5 border border-accent/20">
              <div className="flex items-center gap-1.5 mb-1.5">
                <Sparkles size={11} className="text-accent" />
                <span className="text-xs font-semibold text-accent uppercase tracking-wider">
                  AI Reflection
                </span>
              </div>
              {log.ai_insight && (
                <p className="text-sm text-text leading-relaxed">{log.ai_insight}</p>
              )}
              {log.ai_suggestion && (
                <p className="text-sm text-text/80 mt-2 leading-relaxed">
                  💡 <span className="font-medium">Suggestion:</span> {log.ai_suggestion}
                </p>
              )}
            </div>
          )}

          <div className="flex items-center gap-2 mt-1.5 flex-wrap">
            <span className="text-xs text-muted">
              {formatDistanceToNow(new Date(log.logged_at), { addSuffix: true })}
            </span>
            {log.sentiment_label && SENTIMENT_BADGE[log.sentiment_label] && (
              <Badge variant={SENTIMENT_BADGE[log.sentiment_label].variant}>
                <Sparkles size={9} className="inline mr-0.5" />
                {SENTIMENT_BADGE[log.sentiment_label].label}
                {log.sentiment_score && ` · ${(log.sentiment_score * 100).toFixed(0)}%`}
              </Badge>
            )}
            {log.created_by?.name && log.created_by.role !== "ELDERLY" && (
              <span className="text-xs text-muted">by {log.created_by.name}</span>
            )}
          </div>
        </div>
        {canDelete && (
          <button onClick={onDelete}
            className="p-2 rounded-lg text-muted hover:text-danger hover:bg-danger/10">
            <Trash2 size={14} />
          </button>
        )}
      </div>
    </li>
  );
}


// ════════════════════════════════════════════════════════════════════════════
// Create modal — 4 sliders + note
// ════════════════════════════════════════════════════════════════════════════
function CreateMoodModal({ open, onClose, onSaved }) {
  const [form, setForm] = useState({ mood: 3, sleep: 3, energy: 3, anxiety: 3, note: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) setForm({ mood: 3, sleep: 3, energy: 3, anxiety: 3, note: "" });
  }, [open]);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await mentalAPI.createMood({
        mood: form.mood, sleep: form.sleep, energy: form.energy, anxiety: form.anxiety,
        note: form.note || null,
      });
      toast.success("Mood logged");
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
      title="How are you feeling?" maxWidth="max-w-xl"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} loading={saving}>Save</Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-5">
        {SLIDERS.map((s) => {
          const Icon = s.icon;
          const value = form[s.key];
          return (
            <div key={s.key}>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <Icon size={15} className={s.color} />
                  <label className="text-sm font-medium text-text">{s.label}</label>
                </div>
                <span className="text-2xl">{s.emojis[value - 1]}</span>
              </div>
              <input
                type="range" min={1} max={5} step={1} value={value}
                onChange={(e) => setForm({ ...form, [s.key]: parseInt(e.target.value) })}
                className={cn(
                  "w-full h-2 rounded-lg appearance-none cursor-pointer",
                  "bg-surface2",
                  "accent-accent"
                )}
              />
              <div className="flex justify-between text-xs text-muted mt-1">
                <span>{s.low}</span>
                <span>{s.high}</span>
              </div>
            </div>
          );
        })}

        <Field label="Notes (optional)" hint="AI will analyze sentiment">
          <Textarea rows={3} value={form.note}
                    onChange={(e) => setForm({ ...form, note: e.target.value })}
                    placeholder="What's on your mind today?" maxLength={2000} />
        </Field>
      </form>
    </Modal>
  );
}


// ════════════════════════════════════════════════════════════════════════════
// Trend chart — simple SVG line, no extra deps
// ════════════════════════════════════════════════════════════════════════════
function TrendChart({ trend }) {
  // Show last 14 points max for readability
  const data = trend.slice(-14);
  const W = 600, H = 180, P = 24;
  const xStep = (W - P * 2) / Math.max(1, data.length - 1);

  const lines = SLIDERS.map((s, i) => {
    const colors = ["#f59e0b", "#3b82f6", "#10b981", "#8b5cf6"]; // warn, info, accent, purple
    const points = data.map((d, idx) => {
      const x = P + idx * xStep;
      const y = H - P - ((d[s.key] - 1) / 4) * (H - P * 2);
      return `${x},${y}`;
    }).join(" ");
    return { key: s.key, label: s.label, color: colors[i], points };
  });

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-2xl mx-auto">
        {/* Y axis labels */}
        {[1, 2, 3, 4, 5].map((v) => {
          const y = H - P - ((v - 1) / 4) * (H - P * 2);
          return (
            <g key={v}>
              <line x1={P} y1={y} x2={W - P} y2={y}
                    stroke="currentColor" strokeOpacity="0.08" strokeDasharray="2 2" />
              <text x={6} y={y + 3} fontSize="10" fill="currentColor" opacity="0.5">{v}</text>
            </g>
          );
        })}
        {/* X axis labels — first, middle, last */}
        {[0, Math.floor(data.length / 2), data.length - 1].map((idx) => {
          if (idx >= data.length || idx < 0) return null;
          const x = P + idx * xStep;
          return (
            <text key={idx} x={x} y={H - 6} fontSize="9" textAnchor="middle"
                  fill="currentColor" opacity="0.5">
              {data[idx].date.slice(5)}
            </text>
          );
        })}
        {/* Lines */}
        {lines.map((l) => (
          <polyline key={l.key} points={l.points}
                    fill="none" stroke={l.color} strokeWidth="2"
                    strokeLinecap="round" strokeLinejoin="round" />
        ))}
      </svg>
      <div className="flex flex-wrap gap-3 justify-center mt-3 text-xs">
        {lines.map((l) => (
          <div key={l.key} className="flex items-center gap-1.5">
            <span className="w-3 h-0.5 rounded" style={{ background: l.color }} />
            <span className="text-muted">{l.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
