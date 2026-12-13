# Agora portal architecture

The portal lives in `frontend/web/` and is deployed independently with the
Vercel project root set to `frontend/`. It is a
**modular monolith**: one Next.js deployment, but every product area is an
independent module that plugs into the shared shell through two gateways.

```
frontend/web/
  app/                       # Next.js routes only — thin wrappers
  core/gateway/              # module registry + adapter gateway
  modules/
    attendance/              # full feature: components, lib, pages, manifest
    office/                  # portal side of the Office Suite
    courses/                 # courses, course detail, join by code
    dashboard/               # role dashboards
    ...                      # one folder per feature
  components/
    ui/                      # shared design system
    layout/                  # sidebar, topbar, wordmark
    upload/                  # shared document upload/preview
    ready.tsx                # hydration guard
    section-stub.tsx         # shared empty/coming-soon section
  lib/                       # shared infrastructure only
    store.tsx                # local-first workspace state
    seed.ts / types.ts       # shared domain data and types
    utils.ts / filestore.ts  # shared helpers
    nav.ts                   # nav projection of the module registry
```

## 1. Module contract

Every feature lives in `frontend/web/modules/<id>/` and exports a manifest from
`module.ts`:

```ts
import { FileText } from "lucide-react";
import { defineModule } from "@/modules/define";

export const officeModule = defineModule({
  id: "office",
  name: "Office Suite",
  description: "Independent lecturer document workspace.",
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
```

The manifest is the module's public contract:

- `provides` — capabilities other modules can discover.
- `requires` — adapter kinds the module expects.
- `nav` — one or more navigation entries, with role targeting and order.
- `status` — `active`, `beta`, or `planned` (planned modules stay out of nav).
- `enabledByDefault` — set `false` to keep the code shipped but hidden.

Register the module once in `frontend/web/modules/index.ts`. Nothing else in the shell
needs to change.

## 2. Navigation is derived, not hard-coded

`frontend/web/lib/nav.ts` reads the registry:

```ts
export const NAV_CONFIG = Object.fromEntries(
  personas.map((persona) => [persona, moduleGateway.navFor(persona)]),
);
```

Add a module, and its nav entry appears for the declared personas. Disable it,
and it disappears everywhere — sidebar and topbar page title included.

## 3. Adapter gateway

Features never talk to a vendor directly. They resolve an adapter kind:

```ts
const office = adapterGateway.resolve<OfficeAdapter>("office");
const ai = adapterGateway.require<AiAdapter>("ai");
const api = adapterGateway.resolve<ApiAdapter>("api");
```

Default local-first adapters are registered in
`frontend/web/core/gateway/defaults.ts`:

| Kind | Default | Swap target |
|---|---|---|
| `api` | FastAPI base URL or local mode | hosted API, staging API |
| `storage` | browser localStorage | remote persistence |
| `ai` | OpenRouter / offline knowledge | another AI provider or gateway |
| `office` | embedded `/office-app` | standalone Office deployment |
| `realtime` | BroadcastChannel / PeerJS | managed WebRTC or WebSocket service |
| `files` | IndexedDB | object storage |

Higher-priority adapters win. A deployment can register a new adapter without
touching any feature code:

```ts
adapterGateway.register<ApiAdapter>({
  id: "staging-api",
  kind: "api",
  priority: 200,
  create: () => ({ baseUrl: "https://staging.example.com", mode: "fastapi" }),
});
```

## 4. Per-deployment module toggles

`NEXT_PUBLIC_AGORA_MODULES` is a comma-separated allow-list of module IDs. If it
is unset, every `active` module is enabled.

```bash
# Launch with attendance, courses, office and profile only
NEXT_PUBLIC_AGORA_MODULES=attendance,courses,office,profile
```

This is how a new market or institution can receive a smaller product surface
without maintaining a fork.

## 5. Current modules

| Module | Owns | Nav |
|---|---|---|
| `dashboard` | role dashboards | Overview |
| `department` | HOD department view | Department |
| `courses` | courses, detail, join | My Courses / Courses |
| `lecturers` | lecturer directory | Lecturers |
| `attendance` | register + live attendance | Attendance, Live attendance |
| `office` | Office Suite portal shell | Office Suite |
| `timetable` | timetable | Timetable |
| `library` | personal library | My Library |
| `assignments` | assignments | Assignments |
| `questions` | Q&A | Questions |
| `projects` | projects | Projects |
| `planner` | study planner | Study Planner |
| `meetings` | meeting requests | Meeting Requests |
| `messages` | group chat | Messages |
| `announcements` | announcements | Announcements |
| `profile` | identity + academic record | Profile |
| `explore` | product discovery | Explore Agora |
| `ai` | shared AI adapter + assistant UI | — |
| `auth` | login, onboarding | — |
| `marketing` | landing page | — |

## 6. Office Suite boundary

The Office Suite is deliberately separate:

- `frontend/web/modules/office/` — portal integration, access control and embed shell.
- `frontend/web/public/office-app/` — built standalone Vite editor.
- `frontend/office/` — source for the editor.
- `backend/office-engine/` — optional FastAPI + LibreOffice conversion service.

The portal talks to the editor through the `office` adapter, so the editor can
move to its own subdomain or deployment without changing the route.

## 7. Adding a feature

1. Create `frontend/web/modules/<id>/module.ts` with a manifest.
2. Add `components/`, `lib/` and `pages/` inside that folder as needed.
3. Register the manifest in `frontend/web/modules/index.ts`.
4. Add a thin route in `frontend/web/app/.../page.tsx` that renders the module page.
5. Run `npx tsc --noEmit`, `npm run build` and the route smoke test.

Keep shared UI in `frontend/web/components/ui`, shared state/types in `frontend/web/lib`, and everything
else inside the owning module.
