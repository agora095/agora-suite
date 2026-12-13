import { School } from "lucide-react";
import { defineModule } from "@/modules/define";

export const lecturersModule = defineModule({
  id: "lecturers",
  name: "Lecturers",
  description: "Department lecturer directory and teaching load.",
  version: "1.0.0",
  status: "active",
  nav: {
    href: "/lecturers",
    label: "Lecturers",
    icon: School,
    personas: ["hod"],
    order: 25,
  },
});
