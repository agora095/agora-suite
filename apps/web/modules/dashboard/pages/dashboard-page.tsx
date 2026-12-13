"use client";

import { Ready } from "@/components/ready";
import { useAgora } from "@/lib/store";
import { StudentDashboard } from "@/modules/dashboard/components/student-dashboard";
import { LecturerDashboard } from "@/modules/dashboard/components/lecturer-dashboard";
import { HodDashboard } from "@/modules/dashboard/components/hod-dashboard";

export default function DashboardPage() {
  const { persona } = useAgora();
  return (
    <Ready>
      {persona === "student" || persona === "rep" || persona === "myself" ? (
        <StudentDashboard />
      ) : persona === "lecturer" || persona === "myself_lecturer" ? (
        <LecturerDashboard />
      ) : (
        <HodDashboard />
      )}
    </Ready>
  );
}
