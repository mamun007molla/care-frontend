"use client";
import {
  Crown, Link as LinkIcon, Mail, Phone, Stethoscope, Trash2,
  User as UserIcon, UserPlus, Users,
} from "lucide-react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";

import {
  Badge, Button, Card, CardBody, CardHeader, EmptyState,
  Field, Input, PageHeader, Spinner, Textarea,
} from "@/components/ui";
import { errMsg, linksAPI } from "@/lib/api";
import useAuthStore from "@/lib/auth";
import { cn, formatRelative } from "@/lib/utils";


export default function SettingsPage() {
  const { user } = useAuthStore();

  if (!user) return null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Manage who is connected to your care."
      />

      {user.role === "ELDERLY" ? (
        <PatientView />
      ) : (
        <CaregiverView role={user.role} />
      )}

      <ProfileCard user={user} />
    </div>
  );
}


// ════════════════════════════════════════════════════════════════════════════
// Patient view — sees their doctors + family members + can unlink + set primary
// ════════════════════════════════════════════════════════════════════════════
function PatientView() {
  const [doctors, setDoctors] = useState([]);
  const [family, setFamily] = useState([]);
  const [loading, setLoading] = useState(true);

  const reload = async () => {
    setLoading(true);
    try {
      const [d, f] = await Promise.all([
        linksAPI.myDoctors().then((r) => r.data),
        linksAPI.myFamily().then((r) => r.data),
      ]);
      setDoctors(d); setFamily(f);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { reload(); }, []);

  const handleUnlink = async (linkId, name) => {
    if (!confirm(`Disconnect ${name}?`)) return;
    try {
      await linksAPI.unlink(linkId);
      toast.success("Disconnected");
      await reload();
    } catch (e) { toast.error(errMsg(e, "Could not unlink")); }
  };

  const handleSetPrimary = async (linkId) => {
    try {
      await linksAPI.setPrimary(linkId);
      toast.success("Primary doctor updated");
      await reload();
    } catch (e) { toast.error(errMsg(e, "Could not update")); }
  };

  if (loading) {
    return <div className="py-12 flex justify-center"><Spinner /></div>;
  }

  return (
    <div className="space-y-5">
      {/* Doctors */}
      <Card>
        <CardHeader className="flex items-center gap-2">
          <Stethoscope size={16} className="text-info" />
          <h2 className="font-semibold text-text">Your Doctors ({doctors.length})</h2>
        </CardHeader>
        {doctors.length === 0 ? (
          <EmptyState
            icon={Stethoscope}
            title="No doctors connected"
            description="When a doctor connects to your account, they'll appear here."
          />
        ) : (
          <ul className="divide-y divide-border">
            {doctors.map((d) => (
              <PersonRow
                key={d.link_id}
                person={d}
                onUnlink={() => handleUnlink(d.link_id, d.name)}
                onSetPrimary={d.is_primary ? null : () => handleSetPrimary(d.link_id)}
                showPrimaryToggle
              />
            ))}
          </ul>
        )}
      </Card>

      {/* Family */}
      <Card>
        <CardHeader className="flex items-center gap-2">
          <Users size={16} className="text-warn" />
          <h2 className="font-semibold text-text">Family Members ({family.length})</h2>
        </CardHeader>
        {family.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No family connected"
            description="Family members can connect using your email address."
          />
        ) : (
          <ul className="divide-y divide-border">
            {family.map((f) => (
              <PersonRow
                key={f.link_id}
                person={f}
                onUnlink={() => handleUnlink(f.link_id, f.name)}
              />
            ))}
          </ul>
        )}
      </Card>

      {/* Help — how others connect */}
      <Card className="bg-accent/5 border-accent/30">
        <CardBody>
          <h3 className="font-semibold text-text text-sm mb-1">How others connect to you</h3>
          <p className="text-sm text-muted">
            Share <span className="font-mono text-accent">your email address</span>{" "}
            with your doctor or family. They sign up, then add you from
            their own Settings page.
          </p>
        </CardBody>
      </Card>
    </div>
  );
}


// ════════════════════════════════════════════════════════════════════════════
// Caregiver view — doctor/family see linked patients + can add new ones
// ════════════════════════════════════════════════════════════════════════════
function CaregiverView({ role }) {
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);

  const reload = async () => {
    setLoading(true);
    try {
      const r = await linksAPI.myPatients();
      setPatients(r.data);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { reload(); }, []);

  const handleUnlink = async (linkId, name) => {
    if (!confirm(`Disconnect from ${name}?`)) return;
    try {
      await linksAPI.unlink(linkId);
      toast.success("Disconnected");
      await reload();
    } catch (e) { toast.error(errMsg(e, "Could not unlink")); }
  };

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UserIcon size={16} className="text-accent" />
            <h2 className="font-semibold text-text">Your Patients ({patients.length})</h2>
          </div>
          <Button onClick={() => setShowAdd(!showAdd)} size="sm">
            <UserPlus size={14} /> {showAdd ? "Cancel" : "Add patient"}
          </Button>
        </CardHeader>

        {showAdd && (
          <CardBody className="border-b border-border bg-surface2">
            <AddPatientForm
              role={role}
              onAdded={async () => {
                // CRITICAL: reload list FIRST, then close form.
                // If we close first, React batches the form removal but
                // the reloaded list may not have rendered yet — visible
                // as "doctor added but list looks empty until refresh".
                await reload();
                setShowAdd(false);
              }}
            />
          </CardBody>
        )}

        {loading ? (
          <div className="py-12 flex justify-center"><Spinner /></div>
        ) : patients.length === 0 ? (
          <EmptyState
            icon={UserIcon}
            title="No patients connected yet"
            description="Add a patient using their registered email address to start monitoring their health."
          />
        ) : (
          <ul className="divide-y divide-border">
            {patients.map((p) => (
              <PersonRow
                key={p.link_id}
                person={p}
                onUnlink={() => handleUnlink(p.link_id, p.name)}
              />
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}


function AddPatientForm({ role, onAdded }) {
  const [email, setEmail] = useState("");
  const [relation, setRelation] = useState(role === "DOCTOR" ? "GP" : "family");
  const [notes, setNotes] = useState("");
  const [isPrimary, setIsPrimary] = useState(false);
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSaving(true);
    try {
      await linksAPI.linkToPatient({
        patient_email: email.trim().toLowerCase(),
        relation: relation || null,
        is_primary: isPrimary,
        notes: notes || null,
      });
      toast.success("Patient connected");
      setEmail(""); setRelation(role === "DOCTOR" ? "GP" : "family");
      setNotes(""); setIsPrimary(false);
      await onAdded();
    } catch (e) {
      toast.error(errMsg(e, "Could not connect"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <Field label="Patient's email address" required
             hint="The email they used to register">
        <Input type="email" required value={email}
               onChange={(e) => setEmail(e.target.value)}
               placeholder="patient@example.com" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Relation" hint={role === "DOCTOR" ? "GP, Specialist, etc." : "Son, Spouse, etc."}>
          <Input value={relation}
                 onChange={(e) => setRelation(e.target.value)} />
        </Field>
        {role === "DOCTOR" && (
          <Field label="Primary doctor?">
            <label className="flex items-center gap-2 mt-2 cursor-pointer">
              <input type="checkbox" checked={isPrimary}
                     onChange={(e) => setIsPrimary(e.target.checked)}
                     className="rounded accent-accent" />
              <span className="text-sm text-text">Set as primary doctor</span>
            </label>
          </Field>
        )}
      </div>
      <Field label="Notes (optional)">
        <Textarea rows={2} value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Internal notes, only visible to you" />
      </Field>
      <Button type="submit" loading={saving}>
        <LinkIcon size={14} /> Connect
      </Button>
    </form>
  );
}


// ════════════════════════════════════════════════════════════════════════════
// Reusable person row
// ════════════════════════════════════════════════════════════════════════════
function PersonRow({ person, onUnlink, onSetPrimary, showPrimaryToggle }) {
  const roleIcons = {
    DOCTOR:  Stethoscope,
    FAMILY:  Users,
    ELDERLY: UserIcon,
  };
  const Icon = roleIcons[person.role] || UserIcon;

  return (
    <li className="px-6 py-4 flex items-start gap-3">
      <div className={cn(
        "w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0",
        person.is_primary
          ? "bg-accent text-white dark:text-slate-900"
          : "bg-surface2 text-muted"
      )}>
        <Icon size={18} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <p className="font-medium text-text">{person.name}</p>
          {person.is_primary && (
            <Badge variant="accent">
              <Crown size={9} className="inline mr-0.5" />Primary
            </Badge>
          )}
          {person.relation && (
            <Badge variant="default">{person.relation}</Badge>
          )}
          {person.specialty && (
            <Badge variant="info">{person.specialty}</Badge>
          )}
        </div>
        <div className="flex items-center gap-3 mt-1 text-xs text-muted flex-wrap">
          <span className="flex items-center gap-1"><Mail size={11} />{person.email}</span>
          {person.phone && (
            <span className="flex items-center gap-1"><Phone size={11} />{person.phone}</span>
          )}
        </div>
        {person.notes && (
          <p className="text-xs text-muted mt-1.5 italic">{person.notes}</p>
        )}
      </div>
      <div className="flex flex-col gap-1">
        {showPrimaryToggle && onSetPrimary && (
          <Button variant="ghost" size="sm" onClick={onSetPrimary}
                  title="Make primary doctor">
            <Crown size={12} />
          </Button>
        )}
        {onUnlink && (
          <button onClick={onUnlink}
                  className="p-2 rounded-lg text-muted hover:text-danger hover:bg-danger/10 transition-colors"
                  title="Disconnect">
            <Trash2 size={14} />
          </button>
        )}
      </div>
    </li>
  );
}


// ════════════════════════════════════════════════════════════════════════════
// Profile card
// ════════════════════════════════════════════════════════════════════════════
function ProfileCard({ user }) {
  return (
    <Card>
      <CardHeader>
        <h2 className="font-semibold text-text">Your Profile</h2>
      </CardHeader>
      <CardBody className="space-y-2">
        <Row label="Name" value={user.name} />
        <Row label="Email" value={user.email} />
        {user.phone && <Row label="Phone" value={user.phone} />}
        <Row label="Role" value={user.role} />
        {user.specialty && <Row label="Specialty" value={user.specialty} />}
        {user.license_no && <Row label="License" value={user.license_no} />}
        {user.created_at && (
          <Row label="Member since" value={formatRelative(user.created_at)} />
        )}
      </CardBody>
    </Card>
  );
}


function Row({ label, value }) {
  return (
    <div className="flex items-center justify-between text-sm py-1">
      <span className="text-muted">{label}</span>
      <span className="text-text font-medium">{value}</span>
    </div>
  );
}
