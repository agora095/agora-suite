import { LibraryBig } from "lucide-react";
import { defineModule } from "@/modules/define";

export const libraryModule = defineModule({
  id: "library",
  name: "Library",
  description: "Personal library, uploaded documents and AI-assisted reading.",
  version: "1.0.0",
  status: "active",
  provides: ["library.documents"],
  requires: ["files", "ai"],
  nav: {
    href: "/library",
    label: "My Library",
    icon: LibraryBig,
    personas: ["student", "rep", "myself"],
    order: 50,
  },
});
