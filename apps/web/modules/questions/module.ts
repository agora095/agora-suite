import { HelpCircle } from "lucide-react";
import { defineModule } from "@/modules/define";

export const questionsModule = defineModule({
  id: "questions",
  name: "Questions",
  description: "Course questions, accepted answers and AI-assisted triage.",
  version: "1.0.0",
  status: "active",
  provides: ["questions.qa"],
  requires: ["ai"],
  nav: {
    href: "/questions",
    label: "Questions",
    icon: HelpCircle,
    personas: ["lecturer", "hod", "myself_lecturer"],
    order: 60,
  },
});
