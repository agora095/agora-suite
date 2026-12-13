"use client";

import React, { Suspense } from "react";
import { Ready } from "@/components/ready";
import { PageHeading } from "@/components/ui/core";
import { useAgora } from "@/lib/store";
import { LecturerConsole } from "@/modules/attendance/components/lecturer-console";
import { StudentConsole } from "@/modules/attendance/components/student-console";

export default function Page() {
  return (
    <Ready>
      <LocatorView />
    </Ready>
  );
}

function LocatorView() {
  const { role } = useAgora();
  const isLecturer = role === "lecturer";

  return (
    <div>
      <PageHeading
        title="Live attendance"
        description="Start or join a live class. Students use a room code and a fixed 6-digit code; GPS, motion and device checks are recorded against the register."
      />

      <Suspense
        fallback={
          <p className="text-[12.5px] text-ink-faint">Loading live attendance…</p>
        }
      >
        {isLecturer ? <LecturerConsole /> : <StudentConsole />}
      </Suspense>

      <p className="mt-5 max-w-3xl text-[11.5px] leading-relaxed text-ink-faint">
        Keep the host page open while a session is live. Browser checks cover
        GPS accuracy, motion evidence and device reuse; background alerts and
        BLE ranging arrive with the native app.
      </p>
    </div>
  );
}
