import { LayoutDashboard } from "lucide-react";
import { defineModule } from "@/modules/define";

export const dashboardModule = defineModule({
  id: "dashboard",
  name: "Dashboard",
  description: "Role-specific overview of courses, deadlines and activity.",
  version: "1.0.0",
  status: "active",
  nav: {
    href: "/dashboard",
    label: "Overview",
    icon: LayoutDashboard,
    personas: ["student", "rep", "lecturer", "hod", "myself", "myself_lecturer"],
    order: 10,
  },
});
