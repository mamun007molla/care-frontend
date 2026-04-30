"use client";
import {
  Activity, AlertTriangle, Brain, CalendarClock, ClipboardList,
  Heart, Pill, Plus, Siren, Sparkles, TrendingUp, UtensilsCrossed,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import {
  Badge, Button, Card, CardBody, CardHeader, EmptyState, Spinner, StatCard,
} from "@/components/ui";
import { mentalAPI, physicalAPI, reminderAPI } from "@/lib/api";
import { formatRelative } from "@/lib/utils";


/**
 * Patient (Elderly) Dashboard
 * Focus: own daily summary + quick action buttons (write-heavy).
 */
export default function PatientDashboard({ user, greeting }) {
  const [stats, setStats] = useState(null);
  const [activities, setActivities] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [moodToday, setMoodToday] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.allSettled([
      physicalAPI.activityStats().then((r) => r.data),
      physicalAPI.listActivities().then((r) => r.data.slice(0, 5)),
      reminderAPI.todaysMeds().then((r) => r.data).catch(() => []),
      mentalAPI.listMood().then((r) => r.data?.[0] || null).catch(() => null),
    ]).then(([s, a, t, m]) => {
      setStats(s.status === "fulfilled" ? s.value : null);
      setActivities(a.status === "fulfilled" ? a.value : []);
      setReminders(t.status === "fulfilled" ? t.value : []);
      setMoodToday(m.status === "fulfilled" ? m.value : null);
      setLoading(false);
    });
  }, []);

  if (loading) return <DashboardSpinner />;

  const overdueRemind  = reminders.filter((r) => r.is_overdue && !r.is_taken);
  const upcomingRemind = reminders.filter((r) => !r.is_taken && !r.is_overdue).slice(0, 3);
  const takenCount     = reminders.filter((r) => r.is_taken).length;
  const moodLoggedToday = moodToday &&
    new Date(moodToday.logged_at).toDateString() === new Date().toDateString();

  return (
    <div className="space-y-6">
      {/* Greeting */}
      <div>
        <h1 className="text-2xl font-bold text-text">{greeting}, {user.name}</h1>
        <p className="text-sm text-muted">Here's your day at a glance.</p>
      </div>

      {/* Top stats row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard
          icon={Activity} color="text-info"
          label="Today" value={stats?.today ?? 0}
          sub="activities"
        />
        <StatCard
          icon={Pill} color="text-warn"
          label="Medications" value={`${takenCount}/${reminders.length || 0}`}
          sub="today"
        />
        <StatCard
          icon={Heart} color="text-danger"
          label="Mood" value={moodLoggedToday ? `${moodToday.mood}/5` : "—"}
          sub={moodLoggedToday ? "logged today" : "not logged"}
        />
        <StatCard
          icon={TrendingUp} color="text-success"
          label="Total" value={stats?.total ?? 0}
          sub="all time"
        />
      </div>

      {/* Action prompts */}
      {(overdueRemind.length > 0 || !moodLoggedToday) && (
        <Card className="border-accent/30 bg-accent/5">
          <CardBody>
            <p className="font-semibold text-text mb-2">Quick reminders for you</p>
            <div className="space-y-2">
              {overdueRemind.length > 0 && (
                <Link href="/physical/medication-reminder"
                  className="flex items-center justify-between p-3 bg-warn/10 rounded-lg hover:bg-warn/15">
                  <div className="flex items-center gap-2">
                    <AlertTriangle size={14} className="text-warn" />
                    <span className="text-sm text-text font-medium">
                      {overdueRemind.length} overdue medication{overdueRemind.length > 1 ? "s" : ""}
                    </span>
                  </div>
                  <Badge variant="warn">Take now</Badge>
                </Link>
              )}
              {!moodLoggedToday && (
                <Link href="/mental/mood"
                  className="flex items-center justify-between p-3 bg-accent/10 rounded-lg hover:bg-accent/15">
                  <div className="flex items-center gap-2">
                    <Heart size={14} className="text-accent" />
                    <span className="text-sm text-text font-medium">
                      How are you feeling today?
                    </span>
                  </div>
                  <Badge variant="info">Log mood</Badge>
                </Link>
              )}
            </div>
          </CardBody>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Quick actions */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <h2 className="font-semibold text-text">Quick actions</h2>
          </CardHeader>
          <CardBody>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              <ActionTile href="/physical/activity-log" icon={ClipboardList}
                label="Log activity" color="text-accent" bg="bg-accent/10" />
              <ActionTile href="/physical/medication-verify" icon={Pill}
                label="Verify medication" color="text-warn" bg="bg-warn/10" />
              <ActionTile href="/mental/mood" icon={Heart}
                label="Log mood" color="text-danger" bg="bg-danger/10" />
              <ActionTile href="/mental/chat" icon={Brain}
                label="AI companion" color="text-info" bg="bg-info/10" />
              <ActionTile href="/health/meals" icon={UtensilsCrossed}
                label="Log meal" color="text-success" bg="bg-success/10" />
              <ActionTile href="/family/sos" icon={Siren}
                label="Emergency SOS" color="text-danger" bg="bg-danger/15" />
            </div>
          </CardBody>
        </Card>

        {/* Upcoming reminders */}
        <Card>
          <CardHeader className="flex items-center justify-between">
            <h2 className="font-semibold text-text">Upcoming today</h2>
            <Link href="/physical/medication-reminder">
              <Button variant="ghost" size="sm">View all</Button>
            </Link>
          </CardHeader>
          {upcomingRemind.length === 0 ? (
            <EmptyState icon={CalendarClock} title="Nothing pending"
              description="All caught up for today." />
          ) : (
            <ul className="divide-y divide-border">
              {upcomingRemind.map((r) => (
                <li key={r.routine_id} className="px-6 py-3 flex items-center justify-between">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-text truncate">{r.medication_name}</p>
                    <p className="text-xs text-muted">{r.scheduled_at}</p>
                  </div>
                  <Badge variant="info">in {r.minutes_until}m</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Recent activity */}
      <Card>
        <CardHeader className="flex items-center justify-between">
          <h2 className="font-semibold text-text">Recent activity</h2>
          <Link href="/physical/activity-log">
            <Button variant="ghost" size="sm"><Plus size={12} /> Log activity</Button>
          </Link>
        </CardHeader>
        {activities.length === 0 ? (
          <EmptyState icon={Activity} title="No activities logged yet"
            description="Tap 'Log activity' to record your first activity."
            action={
              <Link href="/physical/activity-log">
                <Button size="sm"><Plus size={12} /> Log activity</Button>
              </Link>
            } />
        ) : (
          <ul className="divide-y divide-border">
            {activities.map((a) => (
              <li key={a.id} className="px-6 py-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <Badge variant="default">{a.activity_type}</Badge>
                    {a.notes && (
                      <span className="text-sm text-muted truncate">{a.notes}</span>
                    )}
                  </div>
                  <span className="text-xs text-muted whitespace-nowrap">
                    {formatRelative(a.performed_at)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}


// ─── Tile primitive ────────────────────────────────────────────────────────
function ActionTile({ href, icon: Icon, label, color, bg }) {
  return (
    <Link href={href}
      className="group flex flex-col items-center justify-center gap-2 py-5 px-3 rounded-xl
                 border border-border hover:border-accent/40 hover:bg-surface2 transition-colors">
      <div className={`w-12 h-12 rounded-xl ${bg} ${color} flex items-center justify-center
                        group-hover:scale-105 transition-transform`}>
        <Icon size={20} />
      </div>
      <span className="text-xs font-medium text-text text-center leading-tight">{label}</span>
    </Link>
  );
}


function DashboardSpinner() {
  return (
    <div className="flex justify-center py-20">
      <Spinner size={32} />
    </div>
  );
}
