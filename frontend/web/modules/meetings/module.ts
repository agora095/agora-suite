import { Users } from "lucide-react";
import { defineModule } from "@/modules/define";

export const meetingsModule = defineModule({
  id: "meetings",
  name: "Meetings",
  description: "Student meeting requests and lecturer office hours.",
  version: "1.0.0",
  status: "active",
  provides: ["meetings.requests"],
  nav: {
    href: "/meetings",
    label: "Meeting Requests",
    icon: Users,
    personas: ["lecturer", "myself_lecturer"],
    order: 80,
  },
});
