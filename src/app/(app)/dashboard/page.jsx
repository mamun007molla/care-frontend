"use client";

import { Spinner } from "@/components/ui";
import DoctorDashboard from "@/features/dashboard/DoctorDashboard";
import FamilyDashboard from "@/features/dashboard/FamilyDashboard";
import PatientDashboard from "@/features/dashboard/PatientDashboard";
import useAuthStore from "@/lib/auth";


/**
 * Dashboard router — routes the home page to a role-specific dashboard.
 *
 * Each role gets a tailored experience:
 *  - ELDERLY  → PatientDashboard (own data + write actions)
 *  - FAMILY   → FamilyDashboard  (read-mostly across linked patients)
 *  - DOCTOR   → DoctorDashboard  (clinical workspace)
 */
export default function DashboardPage() {
  const { user } = useAuthStore();

  if (!user) {
    return (
      <div className="flex justify-center py-20">
        <Spinner size={32} />
      </div>
    );
  }

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 17) return "Good afternoon";
    return "Good evening";
  })();

  switch (user.role) {
    case "DOCTOR":
      return <DoctorDashboard user={user} greeting={greeting} />;
    case "FAMILY":
      return <FamilyDashboard user={user} greeting={greeting} />;
    case "ELDERLY":
    default:
      return <PatientDashboard user={user} greeting={greeting} />;
  }
}
