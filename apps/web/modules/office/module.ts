import { FileText } from "lucide-react";
import { defineModule } from "@/modules/define";

export const officeModule = defineModule({
  id: "office",
  name: "Office Suite",
  description:
    "The lecturer document workspace. The editor and the optional conversion engine are independent apps mounted behind the office adapter.",
  version: "1.0.0",
  status: "active",
  provides: ["office.embed"],
  requires: ["office"],
  nav: {
    href: "/office",
    label: "Office Suite",
    icon: FileText,
    personas: ["lecturer", "myself_lecturer"],
    order: 31,
  },
});
