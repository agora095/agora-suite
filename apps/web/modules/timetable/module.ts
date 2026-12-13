import { CalendarDays } from "lucide-react";
import { defineModule } from "@/modules/define";

export const timetableModule = defineModule({
  id: "timetable",
  name: "Timetable",
  description: "Weekly timetable, venues and personal schedule.",
  version: "1.0.0",
  status: "active",
  nav: {
    href: "/timetable",
    label: "Timetable",
    icon: CalendarDays,
    personas: ["student", "rep", "myself"],
    order: 40,
  },
});
