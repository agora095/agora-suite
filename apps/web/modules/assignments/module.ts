import { ClipboardList } from "lucide-react";
import { defineModule } from "@/modules/define";

export const assignmentsModule = defineModule({
  id: "assignments",
  name: "Assignments",
  description: "Assignment lifecycle, submissions and progress tracking.",
  version: "1.0.0",
  status: "active",
  provides: ["assignments.tracking"],
  nav: {
    href: "/assignments",
    label: "Assignments",
    icon: ClipboardList,
    personas: ["lecturer", "myself_lecturer"],
    order: 55,
  },
});
