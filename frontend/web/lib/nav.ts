import type { Persona } from "./seed";
import { moduleGateway, type NavItem } from "@/core/gateway";
import "@/modules";

export type { NavItem };

export const PERSONA_META: Record<
  Persona,
  { label: string; personId: string; blurb: string }
> = {
  student: { label: "Student", personId: "stu_cr7", blurb: "Chidera Okafor · 200 Level" },
  rep: { label: "Course Rep", personId: "stu_dp58", blurb: "David Peters · Rep, MEE 203" },
  lecturer: { label: "Lecturer", personId: "lec_amy", blurb: "Dr. Amina Yusuf · MEE 201, MEE 203" },
  hod: { label: "Head of Dept", personId: "hod_prof", blurb: "Prof. Ngozi Eze · Dept. Chair" },
  myself: { label: "My space", personId: "stu_me", blurb: "Your own student identity" },
  myself_lecturer: {
    label: "My lecturer space",
    personId: "lec_me",
    blurb: "Your own lecturer identity",
  },
};

/**
 * Navigation is a projection of the module registry. Features that are not
 * registered (or are disabled for this deployment) disappear from every role
 * automatically.
 */
export const NAV_CONFIG = Object.fromEntries(
  (Object.keys(PERSONA_META) as Persona[]).map((persona) => [
    persona,
    moduleGateway.navFor(persona),
  ]),
) as Record<Persona, NavItem[]>;
