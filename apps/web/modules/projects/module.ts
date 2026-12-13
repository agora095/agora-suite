import { Network } from "lucide-react";
import { defineModule } from "@/modules/define";

export const projectsModule = defineModule({
  id: "projects",
  name: "Projects",
  description: "Student projects, collaboration and AI project guidance.",
  version: "1.0.0",
  status: "active",
  provides: ["projects.collaboration"],
  requires: ["ai"],
  nav: {
    href: "/projects",
    label: "Projects",
    icon: Network,
    personas: ["student", "rep", "lecturer", "myself", "myself_lecturer"],
    order: 70,
  },
});
