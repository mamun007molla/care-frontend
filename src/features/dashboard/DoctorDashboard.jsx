"use client";
import {
  Activity, ArrowRight, Brain, FileSearch, Microscope, MessageCircle,
  Plus, Stethoscope, Users,
} from "lucide-react";
import { format } from "date-fns";
import Link from "next/link";
import { useEffect, useState } from "react";

import {
  Badge, Button, Card, CardBody, CardHeader, EmptyState, Spinner, StatCard,
} from "@/components/ui";
import { doctorAPI, healthAPI, linksAPI } from "@/lib/api";


/**
 * Doctor Dashboard — clinical workspace.
 *
 * Doctors can:
 * - See list of patients linked to them
 * - Quickly create a new visit for any patient
 * - Review recent visits across patients
 * - Access AI medical tools
 * - See classifications and summaries they've created
 */
export default function DoctorDashboard({ user, greeting }) {
  const [patients, setPatients] = useState([]);
  const [recentVisits, setRecentVisits] = useState([]);
  const [classifications, setClassifications] = useState([]);
  const [summaries, setSummaries] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.allSettled([
      linksAPI.myPatients().then((r) => r.data).catch(() => []),
      healthAPI.listVisits().then((r) => r.data?.slice(0, 5) || []).catch(() => []),
      doctorAPI.listClassify().then((r) => r.data?.slice(0, 3) || []).catch(() => []),
      doctorAPI.listSummaries().then((r) => r.data?.slice(0, 3) || []).catch(() => []),
    ]).then(([p, v, c, s]) => {
      setPatients(p.status === "fulfilled" ? p.value : []);
      setRecentVisits(v.status === "fulfilled" ? v.value : []);
      setClassifications(c.status === "fulfilled" ? c.value : []);
      setSummaries(s.status === "fulfilled" ? s.value : []);
      setLoading(false);
    });
  }, []);

  if (loading) {
    return <div className="flex justify-center py-20"><Spinner size={32} /></div>;
  }

  const primaryCount = patients.filter((p) => p.is_primary).length;

  return (
    <div className="space-y-6">
      {/* Greeting */}
      <div>
        <h1 className="text-2xl font-bold text-text">
          {greeting}, Dr. {user.name}
        </h1>
        <p className="text-sm text-muted">
          You have {patients.length} {patients.length === 1 ? "patient" : "patients"} under your care
          {primaryCount > 0 && ` (${primaryCount} as primary)`}.
        </p>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard icon={Users}        color="text-info"
          label="Patients" value={patients.length} />
        <StatCard icon={Stethoscope}  color="text-accent"
          label="Recent visits" value={recentVisits.length} sub="last 5" />
        <StatCard icon={Microscope}   color="text-warn"
          label="AI diagnoses" value={classifications.length}
          sub="recent" />
        <StatCard icon={FileSearch}   color="text-success"
          label="Reports summarized" value={summaries.length} sub="recent" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Patients list */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex items-center justify-between">
            <h2 className="font-semibold text-text">Your patients</h2>
            <Link href="/settings">
              <Button variant="ghost" size="sm">Manage</Button>
            </Link>
          </CardHeader>
          {patients.length === 0 ? (
            <EmptyState icon={Users}
              title="No patients linked"
              description="Patients will appear here once they connect to you."
              action={
                <Link href="/settings">
                  <Button size="sm">Manage links</Button>
                </Link>
              } />
          ) : (
            <ul className="divide-y divide-border">
              {patients.map((p) => (
                <PatientRow key={p.user_id} link={p} />
              ))}
            </ul>
          )}
        </Card>

        {/* AI Tools quick links */}
        <Card>
          <CardHeader>
            <h2 className="font-semibold text-text">AI Medical Tools</h2>
          </CardHeader>
          <CardBody className="space-y-2">
            <ToolLink href="/doctor/classify" icon={Microscope}
              label="Disease Diagnosis" desc="Image classification"
              color="text-warn" bg="bg-warn/10" />
            <ToolLink href="/doctor/summarize" icon={FileSearch}
              label="Report Summary" desc="Extract key findings"
              color="text-info" bg="bg-info/10" />
            <ToolLink href="/doctor/vqa" icon={MessageCircle}
              label="Medical Q&A" desc="Ask about images"
              color="text-accent" bg="bg-accent/10" />
          </CardBody>
        </Card>
      </div>

      {/* Recent visits */}
      <Card>
        <CardHeader className="flex items-center justify-between">
          <h2 className="font-semibold text-text">Recent visits</h2>
          <Link href="/health/visits">
            <Button variant="ghost" size="sm">All visits</Button>
          </Link>
        </CardHeader>
        {recentVisits.length === 0 ? (
          <EmptyState icon={Stethoscope}
            title="No visits recorded"
            description="Record a visit when you see a patient." />
        ) : (
          <ul className="divide-y divide-border">
            {recentVisits.map((v) => (
              <li key={v.id} className="px-6 py-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-text truncate">{v.title}</p>
                    <div className="flex items-center gap-2 text-xs text-muted mt-0.5">
                      <Badge variant="default">{v.visit_type}</Badge>
                      <span>{format(new Date(v.visit_date), "PP")}</span>
                    </div>
                  </div>
                  <Link href="/health/visits">
                    <Button variant="ghost" size="sm">
                      <ArrowRight size={12} />
                    </Button>
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* Recent AI activity */}
      {(classifications.length > 0 || summaries.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {classifications.length > 0 && (
            <Card>
              <CardHeader>
                <h3 className="font-semibold text-text flex items-center gap-2">
                  <Microscope size={14} className="text-warn" />
                  Recent diagnoses
                </h3>
              </CardHeader>
              <ul className="divide-y divide-border">
                {classifications.map((c) => (
                  <li key={c.id} className="px-6 py-3">
                    <p className="text-sm text-text font-medium">
                      {c.image_category}
                    </p>
                    {c.predictions?.[0] && (
                      <p className="text-xs text-muted mt-0.5">
                        Top: {c.predictions[0].condition} ({Math.round((c.predictions[0].confidence || 0) * 100)}%)
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {summaries.length > 0 && (
            <Card>
              <CardHeader>
                <h3 className="font-semibold text-text flex items-center gap-2">
                  <FileSearch size={14} className="text-info" />
                  Recent summaries
                </h3>
              </CardHeader>
              <ul className="divide-y divide-border">
                {summaries.map((s) => (
                  <li key={s.id} className="px-6 py-3">
                    <p className="text-sm text-text font-medium truncate">
                      {s.title || "Untitled report"}
                    </p>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}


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
        <div className="flex items-center gap-1">
          <Link href={`/health/visits`}>
            <Button variant="ghost" size="sm" title="Add visit"><Plus size={12} /></Button>
          </Link>
          <Link href={`/family/messages`}>
            <Button variant="ghost" size="sm" title="Message"><MessageCircle size={12} /></Button>
          </Link>
        </div>
      </div>
    </li>
  );
}


function ToolLink({ href, icon: Icon, label, desc, color, bg }) {
  return (
    <Link href={href}
      className="flex items-center gap-3 p-3 rounded-lg hover:bg-surface2 transition-colors">
      <div className={`w-9 h-9 rounded-lg ${bg} ${color} flex items-center justify-center flex-shrink-0`}>
        <Icon size={16} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-text">{label}</p>
        <p className="text-xs text-muted truncate">{desc}</p>
      </div>
      <ArrowRight size={12} className="text-muted flex-shrink-0" />
    </Link>
  );
}
