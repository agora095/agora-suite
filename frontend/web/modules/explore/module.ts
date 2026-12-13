import { Sparkles } from "lucide-react";
import { defineModule } from "@/modules/define";

export const exploreModule = defineModule({
  id: "explore",
  name: "Explore Agora",
  description: "Discover upcoming Agora capabilities and partner services.",
  version: "1.0.0",
  status: "active",
  nav: {
    href: "/explore",
    label: "Explore Agora",
    icon: Sparkles,
    personas: ["student", "rep", "hod", "myself"],
    order: 140,
  },
});
