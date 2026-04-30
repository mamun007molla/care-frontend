"use client";
import {
  AlertTriangle, ArrowRight, Newspaper, Pill, Siren, MessageCircle,
  Stethoscope, Users,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import {
  Badge, Button, Card, CardBody, CardHeader, EmptyState, Spinner, StatCard,
} from "@/components/ui";
import { familyAPI, linksAPI } from "@/lib/api";
import { formatRelative } from "@/lib/utils";


/**
 * Family Dashboard — read-mostly view of linked patients.
 *
 * Family can:
 * - See list of linked patients with status
 * - View active SOS alerts (acknowledge, resolve)
 * - Read the latest daily digest for each patient
 * - Open caregiver chat threads
 */
export default function FamilyDashboard({ user, greeting }) {
  const [patients, setPatients] = useState([]);
  const [activeSOS, setActiveSOS] = useState([]);
  const [recentDigest, setRecentDigest] = useState(null);
  const [threads, setThreads] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.allSettled([
      linksAPI.myPatients().then((r) => r.data).catch(() => []),
      familyAPI.listSOS(null, "active").then((r) => r.data).catch(() => []),
      familyAPI.listDigests().then((r) => r.data).catch(() => []),
      familyAPI.listThreads().then((r) => r.data).catch(() => []),
    ]).then(([p, s, d, t]) => {
      setPatients(p.status === "fulfilled" ? p.value : []);
      setActiveSOS(s.status === "fulfilled" ? s.value : []);
      const digests = d.status === "fulfilled" ? d.value : [];
      setRecentDigest(digests[0] || null);
      setThreads(t.status === "fulfilled" ? t.value : []);
      setLoading(false);
    });
  }, []);

  if (loading) {
    return <div className="flex justify-center py-20"><Spinner size={32} /></div>;
  }

  return (
    <div className="space-y-6">
      {/* Greeting */}
      <div>
        <h1 className="text-2xl font-bold text-text">{greeting}, {user.name}</h1>
        <p className="text-sm text-muted">
          You're caring for {patients.length} {patients.length === 1 ? "patient" : "patients"}.
        </p>
      </div>

      {/* Active SOS — most important, top priority */}
      {activeSOS.length > 0 && (
        <Card className="border-danger/40 bg-danger/5">
          <CardHeader>
            <h2 className="font-semibold text-danger flex items-center gap-2">
              <Siren size={16} className="animate-pulse" />
              {activeSOS.length} active emergency {activeSOS.length === 1 ? "alert" : "alerts"}
            </h2>
          </CardHeader>
          <ul className="divide-y divide-danger/20">
            {activeSOS.map((s) => (
              <li key={s.id} className="px-6 py-3">
                <Link href={`/family/sos`} className="block hover:bg-danger/5 -mx-6 -my-3 px-6 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-text truncate">
                        {s.patient_name} triggered SOS
                      </p>
                      {s.message && (
                        <p className="text-xs text-muted truncate mt-0.5">{s.message}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className="text-xs text-muted">{formatRelative(s.triggered_at)}</span>
                      <ArrowRight size={14} className="text-danger" />
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* Stats row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard icon={Users}        color="text-info"
          label="Linked patients" value={patients.length} />
        <StatCard icon={Siren}        color="text-danger"
          label="Active alerts"   value={activeSOS.length}
          sub={activeSOS.length === 0 ? "all clear" : "needs attention"} />
        <StatCard icon={Newspaper}    color="text-accent"
          label="Daily digests"   value={recentDigest ? "Ready" : "—"}
          sub={recentDigest ? formatRelative(recentDigest.created_at) : "no digests yet"} />
        <StatCard icon={MessageCircle} color="text-success"
          label="Chat threads"    value={threads.length} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Patients overview */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex items-center justify-between">
            <h2 className="font-semibold text-text">Your patients</h2>
            <Link href="/settings">
              <Button variant="ghost" size="sm">Manage</Button>
            </Link>
          </CardHeader>
          {patients.length === 0 ? (
            <EmptyState icon={Users}
              title="No linked patients yet"
              description="Connect with an elderly family member to start monitoring their care."
              action={
                <Link href="/settings">
                  <Button size="sm">Add patient</Button>
                </Link>
              } />
          ) : (
            <ul className="divide-y divide-border">
              {patients.map((p) => (
                <PatientRow key={p.id} link={p} />
              ))}
            </ul>
          )}
        </Card>

        {/* Recent digest */}
        <Card>
          <CardHeader className="flex items-center justify-between">
            <h2 className="font-semibold text-text">Latest digest</h2>
            <Link href="/family/digests">
              <Button variant="ghost" size="sm">All</Button>
            </Link>
          </CardHeader>
          {!recentDigest ? (
            <EmptyState icon={Newspaper}
              title="No digests yet"
              description="Daily digests appear at 8 PM each day." />
          ) : (
            <CardBody className="space-y-3">
              <div>
                <p className="text-xs text-muted uppercase tracking-wider">Date</p>
                <p className="text-sm font-medium text-text">{recentDigest.period_date}</p>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div>
                  <p className="text-base font-semibold text-text">{recentDigest.activities_count}</p>
                  <p className="text-[10px] text-muted uppercase tracking-wider">activities</p>
                </div>
                <div>
                  <p className="text-base font-semibold text-text">
                    {recentDigest.medications_taken}/{recentDigest.medications_total}
                  </p>
                  <p className="text-[10px] text-muted uppercase tracking-wider">meds</p>
                </div>
                <div>
                  <p className="text-base font-semibold text-text">
                    {recentDigest.avg_mood ? recentDigest.avg_mood.toFixed(1) : "—"}
                  </p>
                  <p className="text-[10px] text-muted uppercase tracking-wider">mood</p>
                </div>
              </div>
              <p className="text-sm text-text leading-relaxed line-clamp-3">
                {recentDigest.body_text || "No summary available."}
              </p>
              <Link href="/family/digests">
                <Button variant="secondary" size="sm" className="w-full">
                  Read full digest <ArrowRight size={12} />
                </Button>
              </Link>
            </CardBody>
          )}
        </Card>
      </div>

      {/* Quick links */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <QuickLink href="/family/messages" icon={MessageCircle}
          label="Caregiver chat" desc={`${threads.length} ${threads.length === 1 ? "thread" : "threads"}`}
          color="text-info" bg="bg-info/10" />
        <QuickLink href="/family/digests" icon={Newspaper}
          label="Daily updates" desc="Auto-generated at 8 PM"
          color="text-accent" bg="bg-accent/10" />
        <QuickLink href="/family/sos" icon={Siren}
          label="Emergency alerts" desc={`${activeSOS.length} active`}
          color="text-danger" bg="bg-danger/10" />
      </div>
    </div>
  );
}


// ─── Patient row ───────────────────────────────────────────────────────────
function PatientRow({ link }) {
  return (
    <li className="px-6 py-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-full bg-accent/10 text-accent flex items-center justify-center font-medium">
            {(link.name || "?")[0]?.toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-text truncate">{link.name}</p>
            <div className="flex items-center gap-2 text-xs text-muted">
              {link.relation && <span>{link.relation}</span>}
              {link.is_primary && <Badge variant="success">Primary</Badge>}
            </div>
          </div>
        </div>
        <Link href={`/family/messages`}>
          <Button variant="ghost" size="sm">
            <MessageCircle size={12} />
          </Button>
        </Link>
      </div>
    </li>
  );
}


function QuickLink({ href, icon: Icon, label, desc, color, bg }) {
  return (
    <Link href={href}
      className="flex items-center gap-3 p-4 rounded-xl border border-border
                 hover:border-accent/40 hover:bg-surface2 transition-colors">
      <div className={`w-10 h-10 rounded-xl ${bg} ${color} flex items-center justify-center flex-shrink-0`}>
        <Icon size={18} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-text">{label}</p>
        <p className="text-xs text-muted truncate">{desc}</p>
      </div>
      <ArrowRight size={14} className="text-muted flex-shrink-0" />
    </Link>
  );
}
