import { ClipboardCheck, MapPin } from "lucide-react";
import { defineModule } from "@/modules/define";

export const attendanceModule = defineModule({
  id: "attendance",
  name: "Attendance",
  description:
    "Semester attendance register plus live sessions with a fixed check-in code, GPS/motion evidence and a tamper-evident ledger.",
  version: "1.0.0",
  status: "active",
  provides: ["attendance.live", "attendance.register"],
  requires: ["storage", "realtime"],
  nav: [
    {
      href: "/attendance",
      label: "Attendance",
      icon: ClipboardCheck,
      personas: ["lecturer", "myself_lecturer"],
      order: 30,
    },
    {
      href: "/locator",
      label: "Live attendance",
      icon: MapPin,
      personas: ["student", "rep", "lecturer", "myself", "myself_lecturer"],
      order: 32,
    },
  ],
});
