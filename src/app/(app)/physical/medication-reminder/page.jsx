"use client";
import { format, formatDistanceToNow } from "date-fns";
import {
  AlarmClock, AlertCircle, Award, Check, CheckCircle2, Clock,
  Pill, TrendingUp, Volume2, VolumeX,
} from "lucide-react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";

import {
  Badge, Button, Card, CardBody, CardHeader, EmptyState,
  PageHeader, Spinner, StatCard,
} from "@/components/ui";
import { usePatientContext } from "@/features/physical/usePatientContext";
import { errMsg, reminderAPI } from "@/lib/api";
import useAuthStore from "@/lib/auth";
import { buildReminderScript, isSpeechSupported, speak, stopSpeaking } from "@/lib/speech";
import { cn } from "@/lib/utils";


export default function MedicationReminderPage() {
  const { user } = useAuthStore();
  const { patientId, picker } = usePatientContext();
  const isDelegated = user?.role !== "ELDERLY";

  const [doses, setDoses] = useState([]);
  const [streak, setStreak] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [takingId, setTakingId] = useState(null);
  const [speakingId, setSpeakingId] = useState(null);
  const speechOk = isSpeechSupported();

  const reload = async () => {
    if (isDelegated && !patientId) { setLoading(false); return; }
    setLoading(true);
    try {
      const [d, s, h] = await Promise.all([
        reminderAPI.todaysMeds(patientId).then((r) => r.data),
        reminderAPI.streak(patientId).then((r) => r.data),
        reminderAPI.history(patientId).then((r) => r.data),
      ]);
      setDoses(d); setStreak(s); setHistory(h);
      setError(null);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { reload(); }, [patientId, isDelegated]);

  // Auto-refresh every minute so "minutes_until" stays accurate
  useEffect(() => {
    const id = setInterval(() => reload(), 60_000);
    return () => clearInterval(id);
  }, [patientId]);

  // Cleanup speech on unmount
  useEffect(() => () => stopSpeaking(), []);

  const handleTake = async (dose) => {
    setTakingId(dose.routine_id);
    try {
      await reminderAPI.takeMed({
        patient_id: patientId,
        routine_id: dose.routine_id,
        medication_name: dose.medication_name,
        scheduled_at: dose.scheduled_at,
      });
      toast.success(`✓ ${dose.medication_name} marked as taken`);
      await reload();
    } catch (e) {
      toast.error(errMsg(e, "Could not mark as taken"));
    } finally {
      setTakingId(null);
    }
  };

  const handleSpeak = async (dose) => {
    if (speakingId === dose.routine_id) {
      stopSpeaking();
      setSpeakingId(null);
      return;
    }
    try {
      setSpeakingId(dose.routine_id);
      const text = buildReminderScript({
        title: dose.medication_name,
        scheduled_at: dose.scheduled_at,
      });
      await speak(text);
    } catch (e) {
      toast.error(e.message || "Voice play failed");
    } finally {
      setSpeakingId(null);
    }
  };

  // Bucket doses by status for clearer UI
  const overdue   = doses.filter((d) => d.is_overdue && !d.is_taken);
  const upcoming  = doses.filter((d) => !d.is_overdue && !d.is_taken);
  const taken     = doses.filter((d) => d.is_taken);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Medication Reminder"
        description="Today's medication schedule with voice reminders and dose tracking."
      />
      {picker}

      {loading ? (
        <div className="py-12 flex justify-center"><Spinner size={26} /></div>
      ) : error ? (
        <Card><CardBody className="text-danger">{error}</CardBody></Card>
      ) : (
        <>
          {/* Streak stats */}
          {streak && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <StatCard label="Compliance" value={`${streak.compliance_pct}%`}
                        icon={TrendingUp}
                        color={streak.compliance_pct >= 80 ? "text-accent"
                              : streak.compliance_pct >= 50 ? "text-warn"
                              : "text-danger"}
                        sub="Last 7 days" />
              <StatCard label="Perfect days"
                        value={`${streak.days_with_full_compliance}/7`}
                        icon={Award} color="text-accent" />
              <StatCard label="Doses taken"
                        value={`${streak.taken_last_7_days}/${streak.total_doses_last_7_days}`}
                        icon={CheckCircle2} />
              <StatCard label="Today scheduled"
                        value={doses.length} icon={Clock} />
            </div>
          )}

          {/* Overdue */}
          {overdue.length > 0 && (
            <Card className="border-danger/40 bg-danger/5">
              <CardHeader className="flex items-center gap-2">
                <AlertCircle size={16} className="text-danger" />
                <h2 className="font-semibold text-text">Overdue ({overdue.length})</h2>
              </CardHeader>
              <ul className="divide-y divide-border">
                {overdue.map((d) => (
                  <DoseRow key={d.routine_id} dose={d}
                    onTake={() => handleTake(d)} taking={takingId === d.routine_id}
                    onSpeak={speechOk ? () => handleSpeak(d) : null}
                    speaking={speakingId === d.routine_id}
                    variant="overdue" />
                ))}
              </ul>
            </Card>
          )}

          {/* Upcoming */}
          <Card>
            <CardHeader className="flex items-center gap-2">
              <AlarmClock size={16} className="text-info" />
              <h2 className="font-semibold text-text">Upcoming today ({upcoming.length})</h2>
            </CardHeader>
            {upcoming.length === 0 ? (
              <EmptyState
                icon={Pill}
                title={doses.length === 0 ? "No medications scheduled today" : "All upcoming doses cleared"}
                description={doses.length === 0
                  ? "Add a medication routine from the Routine Schedule page to start receiving reminders."
                  : "Check back later or review the taken section below."}
              />
            ) : (
              <ul className="divide-y divide-border">
                {upcoming.map((d) => (
                  <DoseRow key={d.routine_id} dose={d}
                    onTake={() => handleTake(d)} taking={takingId === d.routine_id}
                    onSpeak={speechOk ? () => handleSpeak(d) : null}
                    speaking={speakingId === d.routine_id}
                    variant="upcoming" />
                ))}
              </ul>
            )}
          </Card>

          {/* Taken */}
          {taken.length > 0 && (
            <Card>
              <CardHeader className="flex items-center gap-2">
                <CheckCircle2 size={16} className="text-accent" />
                <h2 className="font-semibold text-text">Taken today ({taken.length})</h2>
              </CardHeader>
              <ul className="divide-y divide-border">
                {taken.map((d) => (
                  <DoseRow key={d.routine_id} dose={d} variant="taken" />
                ))}
              </ul>
            </Card>
          )}

          {/* Recent history */}
          {history.length > 0 && (
            <Card>
              <CardHeader>
                <h2 className="font-semibold text-text">Recent intake history</h2>
              </CardHeader>
              <ul className="divide-y divide-border">
                {history.slice(0, 10).map((h) => (
                  <li key={h.id} className="px-6 py-3 flex items-center gap-3">
                    <div className={cn(
                      "w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0",
                      h.on_time ? "bg-accent/10 text-accent" : "bg-warn/10 text-warn"
                    )}>
                      <Check size={12} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-text truncate">{h.medication_name}</p>
                      <p className="text-xs text-muted">
                        Scheduled {h.scheduled_at} · taken {formatDistanceToNow(new Date(h.taken_at), { addSuffix: true })}
                      </p>
                    </div>
                    {!h.on_time && (
                      <Badge variant="warn">Late</Badge>
                    )}
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}
    </div>
  );
}


function DoseRow({ dose, onTake, taking, onSpeak, speaking, variant }) {
  const minutes = dose.minutes_until;
  let timeLabel;
  if (variant === "taken") {
    timeLabel = (
      <span className="text-xs text-accent font-medium">
        ✓ Taken {formatDistanceToNow(new Date(dose.taken_at), { addSuffix: true })}
      </span>
    );
  } else if (minutes < 0) {
    timeLabel = (
      <span className="text-xs text-danger font-medium">
        {Math.abs(minutes)} min overdue
      </span>
    );
  } else if (minutes < 60) {
    timeLabel = (
      <span className="text-xs text-warn font-medium">
        in {minutes} min
      </span>
    );
  } else {
    timeLabel = (
      <span className="text-xs text-muted">
        in {Math.floor(minutes / 60)}h {minutes % 60}m
      </span>
    );
  }

  return (
    <li className="px-6 py-4 flex items-center gap-4">
      <div className={cn(
        "w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0",
        variant === "overdue" ? "bg-danger/10 text-danger"
          : variant === "taken" ? "bg-accent/10 text-accent"
          : "bg-info/10 text-info"
      )}>
        <Pill size={20} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <p className={cn(
            "font-medium",
            variant === "taken" ? "text-muted line-through" : "text-text"
          )}>
            {dose.medication_name}
          </p>
          <Badge variant={
            variant === "overdue" ? "danger" :
            variant === "taken"   ? "success" : "info"
          }>
            {dose.scheduled_at}
          </Badge>
        </div>
        {dose.notes && (
          <p className="text-xs text-muted mt-0.5">{dose.notes}</p>
        )}
        <div className="mt-1">{timeLabel}</div>
      </div>
      <div className="flex items-center gap-2">
        {onSpeak && variant !== "taken" && (
          <button onClick={onSpeak}
            title={speaking ? "Stop" : "Speak reminder"}
            className={cn(
              "p-2 rounded-lg transition-colors",
              speaking ? "text-accent bg-accent/10 animate-pulse"
                       : "text-muted hover:text-accent hover:bg-accent/10"
            )}>
            {speaking ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
        )}
        {onTake && variant !== "taken" && (
          <Button onClick={onTake} loading={taking} size="sm"
                  variant={variant === "overdue" ? "danger" : "primary"}>
            <Check size={14} /> Mark taken
          </Button>
        )}
      </div>
    </li>
  );
}
