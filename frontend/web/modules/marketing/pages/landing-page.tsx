"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useAgora } from "@/lib/store";
import { PERSONA_META } from "@/lib/nav";
import { Avatar, Card } from "@/components/ui/core";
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
      description: "University of Maritime Studies · Marine Engineering",
    });
    router.push("/dashboard");
  };

  const personas = (Object.keys(PERSONA_META) as Persona[]).filter(
    (p) => p !== "myself" && p !== "myself_lecturer",
  );

  return (
    <main className="flex min-h-dvh flex-col items-center px-4 py-10 sm:py-16">
      <div className="w-full max-w-3xl">
        <div className="flex items-center justify-between">
          <Wordmark link={false} />
          <Link
            href="/login"
            className="inline-flex h-9 items-center justify-center rounded-xl border border-line-strong bg-surface px-3.5 text-[12.5px] font-medium text-ink-soft transition-colors hover:bg-sunken hover:text-ink"
          >
            Sign in
          </Link>
        </div>

        {/* Hero */}
        <section className="mt-12 sm:mt-16">
          <h1 className="text-[32px] font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:text-[46px]">
            One organised place for your
            <br className="hidden sm:block" /> academic life.
          </h1>
          <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-ink-soft sm:text-[16px]">
            Courses, materials, questions and announcements — one calm place for your whole campus.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-2 text-[12.5px] text-ink-faint">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-success" />
              No sign-up needed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-success" />
              Runs in your browser
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-success" />
              Phone, tablet and laptop
            </span>
          </div>
        </section>

        {/* Role picker */}
        <section className="mt-10">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-faint">
            Your space
          </p>

          {/* Custom identity entry — the "from scratch" path */}
          <Card
            interactive
            onClick={continueAsMe}
            className="group mt-3 border-line bg-accent-soft/60 p-4"
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") continueAsMe();
            }}
            aria-label={
              myProfile ? `Continue as ${myProfile.name}` : "Set up your own space"
            }
          >
            <div className="flex items-start gap-3">
              {myProfile ? (
                <Avatar
                  name={myProfile.name}
                  id={myPersona === "myself_lecturer" ? "lec_me" : "stu_me"}
                  size={38}
                />
              ) : (
                <span className="flex size-[38px] shrink-0 items-center justify-center rounded-full bg-accent text-[color:var(--on-accent)]">
                  <Sparkles className="size-4.5" />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[13.5px] font-semibold text-ink">
                    {myProfile ? myProfile.name : "Your name, courses and timetable"}
                  </p>
                  <ArrowRight className="size-4 shrink-0 text-line-strong transition-colors group-hover:text-accent" />
                </div>
                <p className="text-[12px] font-medium text-accent">
                  {myProfile ? "Continue as me · one tap" : "Map my own student space"}
                </p>
              </div>
            </div>
          </Card>

          <p className="mt-8 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-faint">
            Or explore a sample role
          </p>
          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {personas.map((p) => {
              const meta = PERSONA_META[p];
              const me = person(meta.personId);
              return (
                <Card
                  key={p}
                  interactive
                  onClick={() => enterAs(p)}
                  className="group p-4"
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") enterAs(p);
                  }}
                  aria-label={`Enter as ${meta.label}`}
                >
                  <div className="flex items-start gap-3">
                    <Avatar name={me?.name ?? "A"} id={meta.personId} size={38} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[13.5px] font-semibold text-ink">{me?.name}</p>
                        <ArrowRight className="size-4 shrink-0 text-line-strong transition-colors group-hover:text-accent" />
                      </div>
                      <p className="text-[12px] font-medium text-accent">{meta.label}</p>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </section>

      </div>
    </main>
  );
}
