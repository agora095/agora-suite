"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, Plus } from "lucide-react";
import { toast } from "sonner";
import { useAgora } from "@/lib/store";
import { PERSONA_META } from "@/lib/nav";
import { Avatar } from "@/components/ui/core";
import { Wordmark } from "@/components/layout/wordmark";
import type { Persona } from "@/lib/seed";

export default function LandingPage() {
  const router = useRouter();
  const { setPersona, person, state, skipOnboarding } = useAgora();

  // A saved identity can be either the student profile or the lecturer
  // profile. Prefer whichever one was active last, then fall back to whichever
  // exists. The landing page must recognise both or a new lecturer is sent
  // back through setup after creating their space.
  const myPersona =
    state.persona === "myself_lecturer" && state.customLecturer
      ? "myself_lecturer"
      : state.customProfile
        ? "myself"
        : state.customLecturer
          ? "myself_lecturer"
          : null;
  const myProfile =
    myPersona === "myself_lecturer" ? state.customLecturer : state.customProfile;

  const continueAsMe = () => {
    if (!myPersona) {
      router.push("/onboarding");
      return;
    }
    setPersona(myPersona);
    toast(`Welcome back, ${myProfile?.name.split(" ")[0] ?? "there"}`, {
      description:
        myPersona === "myself_lecturer"
          ? "Your saved lecturer space on this device"
          : "Your saved student space on this device",
    });
    router.push("/dashboard");
  };

  const enterAs = (p: Persona) => {
    setPersona(p);
    skipOnboarding();
    toast(`Viewing Agora as ${PERSONA_META[p].label}`, {
      description: "University of Maritime Studies — Marine Engineering",
    });
    router.push("/dashboard");
  };

  const personas = (Object.keys(PERSONA_META) as Persona[]).filter(
    (p) => p !== "myself" && p !== "myself_lecturer",
  );

  return (
    <main className="min-h-dvh bg-ivory">
      <div className="mx-auto flex min-h-dvh w-full max-w-[1180px] flex-col px-5 sm:px-8">
        <header className="flex items-center justify-between border-b border-line-strong py-5">
          <Wordmark link={false} />
          <Link
            href="/login"
            className="inline-flex h-9 items-center justify-center rounded-lg border border-line-strong bg-surface px-4 text-[13px] font-medium text-ink-soft transition-colors hover:border-ink hover:text-ink"
          >
            Sign in
          </Link>
        </header>

        <div className="grid flex-1 gap-10 py-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(420px,0.95fr)] lg:items-start lg:gap-16 lg:py-16">
          <section>
            <h1 className="font-display text-[44px] font-extrabold leading-[0.98] tracking-[-0.045em] text-ink sm:text-[62px] lg:text-[70px]">
              <span className="block sm:whitespace-nowrap">Your campus,</span>
              <span className="block">in working</span>
              <span className="block">order.</span>
            </h1>
            <p className="mt-6 max-w-lg text-[16px] leading-relaxed text-ink-soft">
              Courses, lecture notes, attendance, questions and an Office suite
              built for coursework — all in one browser tab.
            </p>

            <dl className="mt-9 grid max-w-lg grid-cols-3 border-y border-line-strong">
              <div className="py-4 pr-4">
                <dt className="font-mono text-[10px] text-ink-faint">Access</dt>
                <dd className="mt-1.5 text-[13px] font-medium text-ink">No sign-up needed</dd>
              </div>
              <div className="border-l border-line px-4 py-4">
                <dt className="font-mono text-[10px] text-ink-faint">Storage</dt>
                <dd className="mt-1.5 text-[13px] font-medium text-ink">Stays on this device</dd>
              </div>
              <div className="border-l border-line pl-4 py-4">
                <dt className="font-mono text-[10px] text-ink-faint">Devices</dt>
                <dd className="mt-1.5 text-[13px] font-medium text-ink">Phone to laptop</dd>
              </div>
            </dl>

            <p className="mt-8 max-w-md text-[13px] leading-relaxed text-ink-faint">
              Built for the way coursework actually moves: a lecture note becomes
              a handout, a register becomes an attendance record, and a question
              gets answered before the next class.
            </p>
          </section>

          <section
            aria-label="Choose a workspace"
            className="overflow-hidden rounded-[12px] border border-line-strong bg-surface"
          >
            <div className="flex items-baseline justify-between border-b border-line px-5 py-4">
              <h2 className="font-display text-[16px] font-semibold tracking-[-0.02em] text-ink">
                Open a workspace
              </h2>
              <span className="font-mono text-[10px] text-ink-faint">5 options</span>
            </div>

            <button
              type="button"
              onClick={continueAsMe}
              className="group flex w-full items-center gap-4 border-b border-line px-5 py-4 text-left transition-colors hover:bg-accent-soft focus-visible:outline"
              aria-label={myProfile ? `Continue as ${myProfile.name}` : "Set up your own space"}
            >
              {myProfile ? (
                <Avatar
                  name={myProfile.name}
                  id={myPersona === "myself_lecturer" ? "lec_me" : "stu_me"}
                  size={38}
                />
              ) : (
                <span className="flex size-[38px] shrink-0 items-center justify-center rounded-md bg-accent text-[color:var(--on-accent)]">
                  <Plus className="size-4" />
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span className="block font-display text-[14px] font-semibold tracking-[-0.01em] text-ink">
                  {myProfile ? myProfile.name : "Set up your own space"}
                </span>
                <span className="mt-0.5 block text-[12px] text-ink-soft">
                  {myProfile
                    ? "Continue as me — one tap"
                    : "Your name, courses and timetable in a few steps"}
                </span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-ink-faint transition-colors group-hover:text-accent" />
            </button>

            <p className="border-b border-line bg-sunken/50 px-5 py-2.5 font-mono text-[10px] text-ink-faint">
              Sample workspaces
            </p>

            {personas.map((p) => {
              const meta = PERSONA_META[p];
              const me = person(meta.personId);
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => enterAs(p)}
                  className="group flex w-full items-center gap-4 border-b border-line px-5 py-4 text-left transition-colors last:border-b-0 hover:bg-accent-soft focus-visible:outline"
                  aria-label={`Enter as ${meta.label}`}
                >
                  <Avatar name={me?.name ?? "A"} id={meta.personId} size={38} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-[14px] font-semibold tracking-[-0.01em] text-ink">
                      {me?.name}
                    </span>
                    <span className="mt-0.5 block font-mono text-[10px] text-ink-faint">
                      {meta.label}
                    </span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-ink-faint transition-colors group-hover:text-accent" />
                </button>
              );
            })}
          </section>
        </div>

        <footer className="flex flex-col gap-1 border-t border-line py-5 text-[11.5px] text-ink-faint sm:flex-row sm:items-center sm:justify-between">
          <span>University of Maritime Studies · Marine Engineering</span>
          <span>Runs in this browser. Your work stays on this device.</span>
        </footer>
      </div>
    </main>
  );
}
