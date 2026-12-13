import { Megaphone } from "lucide-react";
import { defineModule } from "@/modules/define";

export const announcementsModule = defineModule({
  id: "announcements",
  name: "Announcements",
  description: "Course and department announcements with read tracking.",
  version: "1.0.0",
  status: "active",
  provides: ["announcements.publishing"],
  nav: {
    href: "/announcements",
    label: "Announcements",
    icon: Megaphone,
    personas: ["lecturer", "hod", "myself_lecturer"],
    order: 120,
  },
});
