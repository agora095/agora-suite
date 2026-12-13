import { BookOpen } from "lucide-react";
import { defineModule } from "@/modules/define";

export const coursesModule = defineModule({
  id: "courses",
  name: "Courses",
  description: "Course spaces, materials, rosters and course-level discussion.",
  version: "1.0.0",
  status: "active",
  provides: ["courses.workspace"],
  requires: ["files"],
  nav: {
    href: "/courses",
    label: { default: "My Courses", hod: "Courses" },
    icon: BookOpen,
    personas: ["student", "rep", "lecturer", "hod", "myself", "myself_lecturer"],
    order: 20,
  },
});
