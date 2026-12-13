import { Building2 } from "lucide-react";
import { defineModule } from "@/modules/define";

export const departmentModule = defineModule({
  id: "department",
  name: "Department",
  description: "Department-wide courses, lecturers and announcements.",
  version: "1.0.0",
  status: "active",
  nav: {
    href: "/department",
    label: "Department",
    icon: Building2,
    personas: ["hod"],
    order: 15,
  },
});
