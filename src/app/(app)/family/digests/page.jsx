"use client";
import { format, formatDistanceToNow } from "date-fns";
import {
  Activity, AlertTriangle, Calendar, Heart, Newspaper, Pill,
  RefreshCw, Smile, Utensils,
} from "lucide-react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";

import {
  Badge, Button, Card, CardBody, CardHeader, EmptyState, PageHeader, Spinner, StatCard,
} from "@/components/ui";
import { usePatientContext } from "@/features/physical/usePatientContext";
import { errMsg, familyAPI } from "@/lib/api";
import useAuthStore from "@/lib/auth";


export default function DigestsPage() {
  const { user } = useAuthStore();
  const { patientId, picker } = usePatientContext();
  const isDelegated = user?.role !== "ELDERLY";

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  const reload = async () => {
    if (isDelegated && !patientId) { setLoading(false); return; }
    setLoading(true);
    try {
      const r = await familyAPI.listDigests(patientId);
      setItems(r.data);
    } catch (e) { toast.error(errMsg(e)); }
    finally { setLoading(false); }
  };

  useEffect(() => { reload(); }, [patientId, isDelegated]);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      await familyAPI.generateDigest(patientId);
      toast.success("Digest generated");
      await reload();
    } catch (e) {
      toast.error(errMsg(e, "Could not generate"));
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daily Updates"
        description="Daily snapshot of activities, medications, mood, and any alerts. Auto-generated at 8 PM."
        action={
          (!isDelegated || patientId) && (
            <Button onClick={handleGenerate} loading={generating} variant="secondary">
              <RefreshCw size={14} /> Generate today's
            </Button>
          )
        }
      />
      {picker}

      {loading ? (
        <div className="py-12 flex justify-center"><Spinner size={26} /></div>
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            icon={Newspaper}
            title="No daily updates yet"
            description={`Updates are auto-generated at 8 PM. Tap "Generate today's" to create one now.`}
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {items.map((d) => <DigestCard key={d.id} digest={d} />)}
        </div>
      )}
    </div>
  );
}


function DigestCard({ digest }) {
  const compliancePct = digest.medications_total
    ? Math.round((digest.medications_taken / digest.medications_total) * 100)
    : null;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <Calendar size={14} className="text-accent" />
            <h2 className="font-semibold text-text">
              {format(new Date(digest.period_date), "EEEE, MMMM d")}
            </h2>
          </div>
          <div className="flex items-center gap-1.5">
            <Badge variant={digest.status === "SENT" ? "success" : "default"}>
              {digest.status}
            </Badge>
            {digest.fall_alerts > 0 && (
              <Badge variant="danger">
                <AlertTriangle size={9} className="inline" /> {digest.fall_alerts} fall{digest.fall_alerts > 1 ? "s" : ""}
              </Badge>
            )}
          </div>
        </div>
      </CardHeader>

      <CardBody>
        {/* Stats grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
          <MetricBox icon={Activity} label="Activities"
                     value={digest.activities_count} color="text-accent" />
          <MetricBox icon={Pill} label="Medications"
                     value={
                       digest.medications_total
                         ? `${digest.medications_taken}/${digest.medications_total}`
                         : digest.medications_taken
                     }
                     sub={compliancePct !== null ? `${compliancePct}%` : null}
                     color={
                       compliancePct === null ? "text-muted"
                         : compliancePct >= 80 ? "text-accent"
                         : compliancePct >= 50 ? "text-warn"
                         : "text-danger"
                     } />
          <MetricBox icon={Smile} label="Mood"
                     value={digest.avg_mood ? `${digest.avg_mood.toFixed(1)}/5` : "—"}
                     color={
                       !digest.avg_mood ? "text-muted"
                         : digest.avg_mood >= 4 ? "text-accent"
                         : digest.avg_mood >= 3 ? "text-warn"
                         : "text-danger"
                     } />
          <MetricBox icon={AlertTriangle} label="Fall alerts"
                     value={digest.fall_alerts}
                     color={digest.fall_alerts > 0 ? "text-danger" : "text-muted"} />
        </div>

        {/* Body text */}
        <div className="prose prose-sm max-w-none text-text">
          <pre className="whitespace-pre-wrap font-sans text-sm bg-surface2 p-3 rounded-lg border border-border">
            {digest.body_text}
          </pre>
        </div>

        <p className="text-xs text-muted mt-3">
          Generated {formatDistanceToNow(new Date(digest.created_at), { addSuffix: true })}
          {digest.sent_at && ` · sent to family`}
        </p>
      </CardBody>
    </Card>
  );
}


function MetricBox({ icon: Icon, label, value, sub, color = "text-text" }) {
  return (
    <div className="bg-surface2 rounded-lg p-3 border border-border">
      <div className="flex items-center gap-1.5 mb-1">
        <Icon size={11} className={color} />
        <p className="text-xs text-muted">{label}</p>
      </div>
      <p className={`text-xl font-bold ${color}`}>{value}</p>
      {sub && <p className="text-xs text-muted mt-0.5">{sub}</p>}
    </div>
  );
}
