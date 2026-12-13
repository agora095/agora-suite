import { UserRound } from "lucide-react";
import { defineModule } from "@/modules/define";

export const profileModule = defineModule({
  id: "profile",
  name: "Profile",
  description: "Identity, academic record, AI settings and workspace controls.",
  version: "1.0.0",
  status: "active",
  provides: ["profile.identity"],
  requires: ["storage", "ai"],
  nav: {
    href: "/profile",
    label: "Profile",
    icon: UserRound,
    personas: ["student", "rep", "lecturer", "hod", "myself", "myself_lecturer"],
    order: 130,
  },
});
