"use client";
import { Stethoscope, User, Users } from "lucide-react";
import { useEffect, useState } from "react";

import { Card, CardBody, Select, Spinner } from "@/components/ui";
import { linksAPI } from "@/lib/api";
import useAuthStore from "@/lib/auth";


/**
 * Renders a "Acting on behalf of:" picker for FAMILY/DOCTOR users.
 * For ELDERLY users renders nothing (they always act on their own data).
 *
 * Pattern:
 *   const { patientId, picker } = usePatientContext();
 *   return <>{picker} ...rest using patientId... </>;
 */
export function usePatientContext() {
  const { user } = useAuthStore();
  const [patients, setPatients] = useState([]);
  const [patientId, setPatientId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!user || user.role === "ELDERLY") return;
    setLoading(true);
    linksAPI.myPatients()
      .then((r) => {
        setPatients(r.data);
        if (r.data.length > 0 && !patientId) setPatientId(r.data[0].user_id);
      })
      .catch((e) => setError(e?.response?.data?.detail || "Failed to load patients"))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // ELDERLY → no picker needed, no patientId
  if (!user || user.role === "ELDERLY") {
    return { patientId: null, picker: null, patients: [], loading: false, error: null };
  }

  let picker;
  if (loading) {
    picker = (
      <Card className="mb-4">
        <CardBody className="flex items-center gap-3">
          <Spinner size={16} />
          <span className="text-sm text-muted">Loading your patients…</span>
        </CardBody>
      </Card>
    );
  } else if (patients.length === 0) {
    picker = (
      <Card className="mb-4 border-warn/30 bg-warn/5">
        <CardBody>
          <div className="flex items-start gap-3">
            <Users size={18} className="text-warn flex-shrink-0 mt-0.5" />
            <div className="text-sm flex-1">
              <p className="font-semibold text-text">No linked patients yet</p>
              <p className="text-muted mt-0.5">
                Connect to a patient using their email address from{" "}
                <a href="/settings" className="text-accent font-medium hover:underline">
                  Settings
                </a>.
              </p>
            </div>
          </div>
        </CardBody>
      </Card>
    );
  } else {
    const Icon = user.role === "DOCTOR" ? Stethoscope : Users;
    picker = (
      <Card className="mb-4">
        <CardBody className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex items-center gap-2 text-muted">
            <Icon size={16} />
            <span className="text-xs font-semibold uppercase tracking-wider">
              Acting on behalf of
            </span>
          </div>
          <Select
            value={patientId || ""}
            onChange={(e) => setPatientId(e.target.value)}
            className="sm:max-w-xs"
          >
            {patients.map((p) => (
              <option key={p.user_id} value={p.user_id}>
                {p.name} ({p.email})
              </option>
            ))}
          </Select>
        </CardBody>
      </Card>
    );
  }

  return { patientId, picker, patients, loading, error };
}
