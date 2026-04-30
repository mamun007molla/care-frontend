"use client";
import { format, formatDistanceToNow } from "date-fns";
import {
  AlertTriangle, Check, CheckCircle2, ChevronRight, MapPin, Phone,
  Shield, Siren, X, XCircle,
} from "lucide-react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";

import {
  Badge, Button, Card, CardBody, CardHeader, EmptyState,
  Field, Modal, PageHeader, Spinner, Textarea,
} from "@/components/ui";
import { errMsg, familyAPI } from "@/lib/api";
import useAuthStore from "@/lib/auth";
import { cn } from "@/lib/utils";


const STATUS_META = {
  ACTIVE:       { variant: "danger",  label: "ACTIVE",       icon: Siren        },
  ACKNOWLEDGED: { variant: "warn",    label: "Acknowledged", icon: Shield       },
  RESOLVED:     { variant: "success", label: "Resolved",     icon: CheckCircle2 },
  FALSE_ALARM:  { variant: "default", label: "False alarm",  icon: XCircle      },
};


export default function SOSPage() {
  const { user } = useAuthStore();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId] = useState(null);

  const reload = async () => {
    setLoading(true);
    try {
      const r = await familyAPI.listSOS();
      setItems(r.data);
    } catch (e) { toast.error(errMsg(e)); }
    finally { setLoading(false); }
  };

  useEffect(() => { reload(); }, []);

  // Auto-refresh every 15s — important for caregivers waiting on active alerts
  useEffect(() => {
    const id = setInterval(() => reload(), 15_000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Emergency / SOS"
        description={
          user?.role === "ELDERLY"
            ? "Tap the red button below if you need urgent help. All your contacts will be notified."
            : "Active alerts from patients. Acknowledge to let them know you're responding."
        }
      />

      {/* Big SOS button — patient only */}
      {user?.role === "ELDERLY" && (
        <SOSButton onTriggered={reload} />
      )}

      {/* Alerts list */}
      <Card>
        <CardHeader>
          <h2 className="font-semibold text-text">
            {user?.role === "ELDERLY" ? "Your alert history" : "Patient alerts"} ({items.length})
          </h2>
        </CardHeader>
        {loading ? (
          <div className="py-12 flex justify-center"><Spinner size={26} /></div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={Shield}
            title="No alerts"
            description={
              user?.role === "ELDERLY"
                ? "You haven't triggered any emergency alerts."
                : "No emergency alerts from your linked patients."
            }
          />
        ) : (
          <ul className="divide-y divide-border">
            {items.map((s) => {
              const meta = STATUS_META[s.status] || STATUS_META.ACTIVE;
              const Icon = meta.icon;
              const isActive = s.status === "ACTIVE";
              return (
                <li key={s.id} onClick={() => setOpenId(s.id)}
                    className={cn(
                      "px-6 py-4 flex items-start gap-3 cursor-pointer hover:bg-surface2",
                      isActive && "bg-danger/5 border-l-4 border-danger animate-pulse"
                    )}>
                  <div className={cn(
                    "w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0",
                    isActive ? "bg-danger text-white" : "bg-surface2 text-muted"
                  )}>
                    <Icon size={16} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-semibold text-text">
                        {user?.role === "ELDERLY" ? "Emergency alert" : `🚨 ${s.patient_name}`}
                      </p>
                      <Badge variant={meta.variant}>{meta.label}</Badge>
                    </div>
                    {s.message && (
                      <p className="text-sm text-text mt-0.5">{s.message}</p>
                    )}
                    <div className="flex items-center gap-2 mt-1 text-xs text-muted flex-wrap">
                      <span>{formatDistanceToNow(new Date(s.triggered_at), { addSuffix: true })}</span>
                      {s.acknowledged_by_name && <span>· ack by {s.acknowledged_by_name}</span>}
                      <span>· notified {s.notified_count}</span>
                      {s.sms_sent && <span>· 📱 SMS</span>}
                    </div>
                  </div>
                  <ChevronRight size={16} className="text-muted flex-shrink-0" />
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <DetailModal
        id={openId}
        onClose={() => setOpenId(null)}
        onChanged={reload}
        canActOn={user?.role !== "ELDERLY"}
      />
    </div>
  );
}


// ════════════════════════════════════════════════════════════════════════════
// Big SOS button (ELDERLY only) — confirms before triggering
// ════════════════════════════════════════════════════════════════════════════
function SOSButton({ onTriggered }) {
  const [pressed, setPressed] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  const handleTrigger = async () => {
    setSending(true);
    try {
      // Get geolocation if available (best-effort)
      let coords = null;
      if (typeof navigator !== "undefined" && navigator.geolocation) {
        coords = await new Promise((resolve) => {
          navigator.geolocation.getCurrentPosition(
            (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
            () => resolve(null),
            { timeout: 5000, enableHighAccuracy: false }
          );
        });
      }

      await familyAPI.triggerSOS({
        message: message.trim() || null,
        latitude: coords?.latitude,
        longitude: coords?.longitude,
      });
      toast.success("Alert sent — your contacts have been notified");
      setShowConfirm(false);
      setMessage("");
      onTriggered();
    } catch (e) {
      toast.error(errMsg(e, "Could not send alert"));
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <Card className="border-danger/40 bg-danger/5">
        <CardBody className="text-center py-8">
          <button
            onMouseDown={() => setPressed(true)}
            onMouseUp={() => setPressed(false)}
            onMouseLeave={() => setPressed(false)}
            onTouchStart={() => setPressed(true)}
            onTouchEnd={() => setPressed(false)}
            onClick={() => setShowConfirm(true)}
            className={cn(
              "w-32 h-32 rounded-full bg-danger text-white",
              "flex flex-col items-center justify-center gap-1",
              "shadow-2xl shadow-danger/40",
              "transition-all duration-150 mx-auto",
              "hover:scale-105 active:scale-95",
              pressed && "scale-95"
            )}
          >
            <Siren size={36} />
            <span className="font-bold text-sm">SOS</span>
          </button>
          <p className="text-sm text-text font-medium mt-4">Tap to send an emergency alert</p>
          <p className="text-xs text-muted mt-1">
            All your linked doctors and family will be notified instantly
          </p>
        </CardBody>
      </Card>

      {/* Confirm modal */}
      <Modal
        open={showConfirm} onClose={() => setShowConfirm(false)}
        title="Send emergency alert?" maxWidth="max-w-md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setShowConfirm(false)} disabled={sending}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleTrigger} loading={sending}>
              <Siren size={14} /> Send Alert
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="flex items-start gap-2 p-3 bg-danger/10 rounded-lg border border-danger/30">
            <AlertTriangle size={16} className="text-danger flex-shrink-0 mt-0.5" />
            <p className="text-sm text-text">
              Your contacts will receive a notification, browser alert, email, and
              SMS (if enabled). Use only for genuine emergencies.
            </p>
          </div>
          <Field label="Optional message" hint="What's happening? (max 500 chars)">
            <Textarea rows={3} value={message}
              onChange={(e) => setMessage(e.target.value.slice(0, 500))}
              placeholder="e.g. I fell down, can't get up" />
          </Field>
          <p className="text-xs text-muted">
            Your location will be shared if you've granted permission.
          </p>
        </div>
      </Modal>
    </>
  );
}


// ════════════════════════════════════════════════════════════════════════════
// Detail modal — shows full info + ack/resolve buttons
// ════════════════════════════════════════════════════════════════════════════
function DetailModal({ id, onClose, onChanged, canActOn }) {
  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [resolveNote, setResolveNote] = useState("");
  const [showResolveForm, setShowResolveForm] = useState(false);

  useEffect(() => {
    if (!id) { setItem(null); return; }
    setLoading(true);
    familyAPI.getSOS(id)
      .then((r) => setItem(r.data))
      .catch((e) => toast.error(errMsg(e)))
      .finally(() => setLoading(false));
  }, [id]);

  const handleAck = async () => {
    try {
      const r = await familyAPI.ackSOS(id);
      setItem(r.data);
      toast.success("Acknowledged — patient has been notified");
      onChanged && onChanged();
    } catch (e) { toast.error(errMsg(e)); }
  };

  const handleResolve = async (falseAlarm) => {
    setResolving(true);
    try {
      const r = await familyAPI.resolveSOS(id, resolveNote, falseAlarm);
      setItem(r.data);
      toast.success(falseAlarm ? "Marked as false alarm" : "Resolved");
      setShowResolveForm(false);
      onChanged && onChanged();
    } catch (e) { toast.error(errMsg(e)); }
    finally { setResolving(false); }
  };

  const isActive = item?.status === "ACTIVE";
  const isAcked  = item?.status === "ACKNOWLEDGED";
  const meta = item ? STATUS_META[item.status] : null;
  const Icon = meta?.icon;

  return (
    <Modal
      open={!!id} onClose={onClose}
      title="Alert details" maxWidth="max-w-xl"
    >
      {loading || !item ? (
        <div className="py-12 flex justify-center"><Spinner /></div>
      ) : (
        <div className="space-y-4">
          {/* Status badge */}
          <div className={cn(
            "flex items-center gap-3 p-3 rounded-xl",
            isActive ? "bg-danger/10 border border-danger/30" : "bg-surface2"
          )}>
            <Icon size={20} className={isActive ? "text-danger" : "text-muted"} />
            <div>
              <Badge variant={meta.variant}>{meta.label}</Badge>
              {item.patient_name && (
                <p className="text-sm font-semibold text-text mt-0.5">{item.patient_name}</p>
              )}
            </div>
          </div>

          {/* Message */}
          {item.message && (
            <Section title="Patient's message">
              <p className="text-sm text-text">"{item.message}"</p>
            </Section>
          )}

          {/* Location */}
          {(item.location_text || item.latitude) && (
            <Section title="Location">
              {item.location_text && (
                <p className="text-sm text-text">{item.location_text}</p>
              )}
              {item.latitude && item.longitude && (
                <a href={`https://www.google.com/maps?q=${item.latitude},${item.longitude}`}
                   target="_blank" rel="noopener noreferrer"
                   className="inline-flex items-center gap-1 text-sm text-info hover:underline mt-1">
                  <MapPin size={12} /> Open in Google Maps
                </a>
              )}
            </Section>
          )}

          {/* Timeline */}
          <Section title="Timeline">
            <ul className="space-y-1.5 text-sm">
              <li className="flex items-center gap-2">
                <Siren size={12} className="text-danger" />
                <span>Triggered {format(new Date(item.triggered_at), "MMM d, h:mm a")}</span>
              </li>
              {item.acknowledged_at && (
                <li className="flex items-center gap-2">
                  <Shield size={12} className="text-warn" />
                  <span>{item.acknowledged_by_name} responded {formatDistanceToNow(new Date(item.acknowledged_at), { addSuffix: true })}</span>
                </li>
              )}
              {item.resolved_at && (
                <li className="flex items-center gap-2">
                  <CheckCircle2 size={12} className="text-accent" />
                  <span>Resolved {formatDistanceToNow(new Date(item.resolved_at), { addSuffix: true })}</span>
                </li>
              )}
            </ul>
            {item.resolution_note && (
              <p className="text-sm text-muted italic mt-2">"{item.resolution_note}"</p>
            )}
          </Section>

          {/* Notification stats */}
          <p className="text-xs text-muted">
            {item.notified_count} contacts notified
            {item.sms_sent && " · SMS sent"}
          </p>

          {/* Action buttons */}
          {canActOn && isActive && (
            <div className="flex gap-2 pt-3 border-t border-border">
              <Button onClick={handleAck} variant="warn" className="flex-1">
                <Shield size={14} /> I'm responding
              </Button>
            </div>
          )}
          {canActOn && (isActive || isAcked) && !showResolveForm && (
            <Button onClick={() => setShowResolveForm(true)} variant="success" className="w-full">
              <Check size={14} /> Mark resolved
            </Button>
          )}
          {showResolveForm && (
            <div className="space-y-2 pt-3 border-t border-border">
              <Textarea rows={2} value={resolveNote}
                onChange={(e) => setResolveNote(e.target.value)}
                placeholder="Resolution note (optional)" />
              <div className="grid grid-cols-2 gap-2">
                <Button onClick={() => handleResolve(false)} loading={resolving} variant="success">
                  <Check size={14} /> Resolved
                </Button>
                <Button onClick={() => handleResolve(true)} loading={resolving} variant="ghost">
                  <X size={14} /> False alarm
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}


function Section({ title, children }) {
  return (
    <div>
      <p className="text-xs font-semibold text-muted uppercase tracking-wider mb-1">{title}</p>
      {children}
    </div>
  );
}
