import { CalendarClock } from "lucide-react";
import { defineModule } from "@/modules/define";

export const plannerModule = defineModule({
  id: "planner",
  name: "Study planner",
  description: "Study tasks, calendar planning and AI study support.",
  version: "1.0.0",
  status: "active",
  provides: ["planner.tasks"],
  requires: ["ai"],
  nav: {
    href: "/planner",
    label: "Study Planner",
    icon: CalendarClock,
    personas: ["student", "rep", "myself"],
    order: 75,
  },
});
