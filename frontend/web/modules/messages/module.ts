import { Inbox } from "lucide-react";
import { defineModule } from "@/modules/define";

export const messagesModule = defineModule({
  id: "messages",
  name: "Messages",
  description: "Course group chat, direct messages and AI study replies.",
  version: "1.0.0",
  status: "active",
  provides: ["messages.chat"],
  requires: ["ai"],
  nav: {
    href: "/messages",
    label: "Messages",
    icon: Inbox,
    personas: ["student", "rep", "lecturer", "hod", "myself", "myself_lecturer"],
    order: 110,
  },
});
