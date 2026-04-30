"use client";
import { format, formatDistanceToNow } from "date-fns";
import {
  Apple, Bookmark, Brain, Check, Dumbbell, Heart, Info, Moon, Sparkles,
  Stethoscope, UserCheck, X, Zap,
} from "lucide-react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";

import {
  Badge, Button, Card, CardBody, CardHeader, EmptyState, PageHeader, Spinner,
} from "@/components/ui";
import { usePatientContext } from "@/features/physical/usePatientContext";
import { errMsg, mentalAPI } from "@/lib/api";
import useAuthStore from "@/lib/auth";
import { cn } from "@/lib/utils";


const CATEGORY_META = {
  sleep:       { icon: Moon,         color: "text-info",   label: "Sleep"        },
  exercise:    { icon: Dumbbell,     color: "text-accent", label: "Exercise"     },
  nutrition:   { icon: Apple,        color: "text-warn",   label: "Nutrition"    },
  social:      { icon: UserCheck,    color: "text-info",   label: "Social"       },
  mindfulness: { icon: Brain,        color: "text-accent", label: "Mindfulness"  },
  medical:     { icon: Stethoscope,  color: "text-danger", label: "Medical"      },
};


export default function WellnessPage() {
  const { user } = useAuthStore();
  const { patientId, picker } = usePatientContext();
  const isDelegated = user?.role !== "ELDERLY";
  const isFamily = user?.role === "FAMILY";

  // Family blocked entirely
  if (isFamily) {
    return (
      <div className="space-y-4">
        <PageHeader title="Wellness" />
        <Card className="border-warn/30 bg-warn/5">
          <CardBody className="text-center py-10">
            <Brain size={32} className="mx-auto text-warn mb-3" />
            <h2 className="font-semibold text-text">Mental health data is private</h2>
            <p className="text-sm text-muted mt-2 max-w-md mx-auto">
              Wellness recommendations are shared only with the patient and their
              linked doctors.
            </p>
          </CardBody>
        </Card>
      </div>
    );
  }

  const [tab, setTab] = useState("ACTIVE");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  const reload = async () => {
    if (isDelegated && !patientId) { setLoading(false); return; }
    setLoading(true);
    try {
      const r = await mentalAPI.listRecs(patientId, tab);
      setItems(r.data);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { reload(); }, [patientId, tab, isDelegated]);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const r = await mentalAPI.generateRecs(patientId, 7);
      toast.success(`Generated ${r.data.length} recommendations`);
      setTab("ACTIVE");
      await reload();
    } catch (e) {
      toast.error(errMsg(e, "Could not generate. Need a few mood entries first."));
    } finally {
      setGenerating(false);
    }
  };

  const handleDismiss = async (id) => {
    try {
      await mentalAPI.dismissRec(id);
      toast.success("Dismissed");
      await reload();
    } catch (e) { toast.error(errMsg(e)); }
  };

  const handleSave = async (id) => {
    try {
      await mentalAPI.saveRec(id);
      toast.success("Saved as helpful");
      await reload();
    } catch (e) { toast.error(errMsg(e)); }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Wellness Recommendations"
        description="AI-generated personalized tips based on your recent mood, activity, and medication patterns."
        action={
          (!isDelegated || patientId) && (
            <Button onClick={handleGenerate} loading={generating}>
              <Sparkles size={14} /> Generate new
            </Button>
          )
        }
      />
      {picker}

      {/* Tabs */}
      <div className="flex gap-2 border-b border-border">
        {[
          { val: "ACTIVE",    label: "Active"    },
          { val: "SAVED",     label: "Saved"     },
          { val: "DISMISSED", label: "Dismissed" },
        ].map((t) => (
          <button
            key={t.val}
            onClick={() => setTab(t.val)}
            className={cn(
              "px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors",
              tab === t.val
                ? "border-accent text-accent"
                : "border-transparent text-muted hover:text-text"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="py-12 flex justify-center"><Spinner size={26} /></div>
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            icon={tab === "ACTIVE" ? Sparkles : tab === "SAVED" ? Bookmark : X}
            title={
              tab === "ACTIVE"  ? "No active recommendations" :
              tab === "SAVED"   ? "Nothing saved yet" :
                                  "Nothing dismissed"
            }
            description={
              tab === "ACTIVE"
                ? 'Tap "Generate new" — needs a few mood entries to work from.'
                : "Recommendations you save or dismiss will appear here."
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((rec) => (
            <RecCard
              key={rec.id}
              rec={rec}
              onDismiss={tab === "ACTIVE" ? () => handleDismiss(rec.id) : null}
              onSave={tab === "ACTIVE" ? () => handleSave(rec.id) : null}
            />
          ))}
        </div>
      )}
    </div>
  );
}


function RecCard({ rec, onDismiss, onSave }) {
  const meta = CATEGORY_META[rec.category] || { icon: Heart, color: "text-muted", label: rec.category };
  const Icon = meta.icon;

  return (
    <Card>
      <CardBody>
        <div className="flex items-start gap-3">
          <div className={cn(
            "w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0",
            "bg-surface2", meta.color
          )}>
            <Icon size={18} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <Badge variant="default">{meta.label}</Badge>
              {rec.status === "SAVED" && (
                <Badge variant="success"><Bookmark size={9} className="inline" /> Saved</Badge>
              )}
              {rec.status === "DISMISSED" && (
                <Badge variant="default">Dismissed</Badge>
              )}
            </div>
            <h3 className="font-semibold text-text">{rec.title}</h3>
            <p className="text-sm text-muted mt-1.5 leading-relaxed">{rec.body}</p>
            {rec.rationale && (
              <div className="mt-3 px-3 py-2 bg-info/5 border border-info/20 rounded-lg">
                <div className="flex items-start gap-1.5">
                  <Info size={11} className="text-info flex-shrink-0 mt-0.5" />
                  <p className="text-xs text-info">{rec.rationale}</p>
                </div>
              </div>
            )}
            <p className="text-xs text-muted mt-2">
              Generated {formatDistanceToNow(new Date(rec.generated_at), { addSuffix: true })}
              {rec.ai_provider && ` · via ${rec.ai_provider}`}
            </p>
          </div>
        </div>

        {(onDismiss || onSave) && (
          <div className="flex gap-2 mt-4 pt-3 border-t border-border">
            <Button onClick={onSave} size="sm" variant="secondary" className="flex-1">
              <Bookmark size={12} /> Save
            </Button>
            <Button onClick={onDismiss} size="sm" variant="ghost" className="flex-1">
              <X size={12} /> Dismiss
            </Button>
          </div>
        )}
      </CardBody>
    </Card>
  );
}
