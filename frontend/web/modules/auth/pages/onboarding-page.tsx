"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ClipboardCheck,
  Copy,
  GraduationCap,
  Sparkles,
  UserRound,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { useAgora } from "@/lib/store";
import { Badge, Button, Card, EmptyState, Input, Label, Select } from "@/components/ui/core";
import { cn } from "@/lib/utils";
import type { Course, FreshSetup } from "@/lib/types";
import { generateAccessCode } from "@/lib/profiles";

const LEVELS = ["100 Level", "200 Level", "300 Level", "400 Level", "500 Level"];
const TITLES = ["Dr.", "Engr.", "Prof.", "Mr.", "Mrs."];

/**
 * Where to send the user after setup. The app layout preserves the page they
 * were trying to open (for example a scanned ClassPulse join link) in `next`.
 */
function nextHref(): string {
  if (typeof window === "undefined") return "/dashboard";
  const raw = new URLSearchParams(window.location.search).get("next");
  if (!raw) return "/dashboard";
  if (raw.startsWith("/") && !raw.startsWith("//")) return raw;
  return "/dashboard";
}

export default function OnboardingPage() {
  const router = useRouter();
  const { state, courses, completeOnboarding, skipOnboarding, person } = useAgora();

  const [role, setRole] = useState<"student" | "lecturer" | null>(null);
  const [step, setStep] = useState<number | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      const asked = new URLSearchParams(window.location.search).get("role");
      if (asked === "lecturer" || asked === "student") setRole(asked);
      setStep(asked === "lecturer" || asked === "student" ? 1 : 0);
    }, 0);
    return () => clearTimeout(t);
  }, []);

  const existingStudent = state.customProfile;
  const existingLecturer = state.customLecturer;
  const meStudentId = state?.extraEnrollments?.[0]?.studentId ?? null;

  useEffect(() => {
    if (role === null && (existingStudent || existingLecturer) && step === 0) {
      const t = setTimeout(() => {
        setRole(existingStudent ? "student" : "lecturer");
        setStep(1);
      }, 0);
      return () => clearTimeout(t);
    }
  }, [role, step, existingStudent, existingLecturer]);

  const [name, setName] = useState(existingStudent?.name ?? existingLecturer?.name ?? "");
  const [matric, setMatric] = useState(existingStudent?.matric ?? "");
  const [level, setLevel] = useState(existingStudent?.level ?? "200 Level");
  const [title, setTitle] = useState(existingLecturer?.title ?? "Engr.");
  // The Student type select shows "Undergraduate" by default, so the state
  // must actually hold that value. Leaving it undefined made the form look
  // complete while validation still failed.
  const [studentType, setStudentType] = useState<"undergraduate" | "postgraduate" | "phd">(
    "undergraduate",
  );

  const [faculty, setFaculty] = useState("");
  const [department, setDepartment] = useState("");
  const [programme, setProgramme] = useState("");
  const [currentSemester, setCurrentSemester] = useState<number | undefined>(undefined);
  const [cgpa, setCgpa] = useState<string | undefined>(undefined);

  const [picked, setPicked] = useState<string[]>(() => {
    if (existingStudent) {
      return state.extraEnrollments
        .filter((e) => e.studentId === meStudentId)
        .map((e) => e.courseId);
    }
    if (existingLecturer) return [...state.teaching];
    return [];
  });
  const [error, setError] = useState("");
  const [finishing, setFinishing] = useState(false);
  const enteredRef = useRef(false);

  const [generated, setGenerated] = useState("");
  // Reuse the code only when editing the profile that is currently active.
  // A genuinely new identity (or the other role's profile) must get a fresh
  // code, otherwise two profiles collide on the same snapshot key.
  const editingActiveProfile =
    (role === "student" && state.persona === "myself" && Boolean(existingStudent)) ||
    (role === "lecturer" && state.persona === "myself_lecturer" && Boolean(existingLecturer));
  const accessCode = editingActiveProfile ? state.accessCode ?? generated : generated;

  useEffect(() => {
    if (step === 3 && !accessCode) {
      const t = setTimeout(() => setGenerated(generateAccessCode()), 0);
      return () => clearTimeout(t);
    }
  }, [step, accessCode]);

  // Navigate only after the provider has committed the new identity. Calling
  // router.replace immediately after completeOnboarding can race the state
  // update and let the app layout bounce the new user back to setup.
  useEffect(() => {
    if (!finishing || enteredRef.current || !state.onboarded) return;
    const ready =
      role === "lecturer"
        ? state.customLecturer?.name === name.trim()
        : state.customProfile?.name === name.trim();
    if (!ready) return;

    enteredRef.current = true;
    toast.success(`Welcome to Agora, ${name.trim().split(" ")[0] || "there"}`, {
      description: `Access code ${accessCode} — find it anytime in Profile.`,
    });
    router.replace(nextHref());
  }, [
    finishing,
    state.onboarded,
    state.customProfile,
    state.customLecturer,
    role,
    name,
    accessCode,
    router,
  ]);

  const roleChosen = role !== null;
  const stepIndex = step ?? 0;

  const nameLooksGood = name.trim().length >= 2;
  const facultyOK = faculty.trim().length > 0;
  const departmentOK = department.trim().length > 0;

  const pickRole = (r: "student" | "lecturer") => {
    setRole(r);
    setError("");
    setStudentType("undergraduate");
    setFaculty("");
    setDepartment("");
    setPicked([]);
    setGenerated("");
    setStep(1);
  };

  const toggleCourse = (id: string) => {
    setError("");
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  };

  const next = () => {
    if (stepIndex === 1) {
      if (!nameLooksGood) {
        setError("Enter your name (at least 2 characters).");
        return;
      }
      if (role === "student" && !facultyOK) {
        setError("Enter your faculty.");
        return;
      }
      if (role === "student" && !departmentOK) {
        setError("Enter your department.");
        return;
      }
    }
    setError("");
    setStep((s) => Math.min((s ?? 0) + 1, 3));
  };

  const back = () => {
    setError("");
    if (stepIndex === 1) setStep(0);
    else setStep((s) => Math.max((s ?? 0) - 1, 0));
  };

  const finish = () => {
    if (picked.length === 0) {
      setError(
        role === "lecturer"
          ? "Pick at least one course you teach."
          : "Pick at least one course.",
      );
      return;
    }
    if (!role) return;
    if (!accessCode) {
      setError("One moment — your access code is still generating.");
      return;
    }

    const setup: FreshSetup = {
      role,
      name: name.trim(),
      matric: role === "student" ? matric.trim() : undefined,
      level: role === "student" ? level : undefined,
      title: role === "lecturer" ? title : undefined,
      deptId: department || "mee",
      courseIds: picked,
      student_type: role === "student" ? studentType : undefined,
      faculty: role === "student" ? faculty : undefined,
      programme: role === "student" ? programme : undefined,
      current_semester: role === "student" ? currentSemester : undefined,
      cgpa: role === "student" ? cgpa : undefined,
    };

    if (finishing) return;
    setFinishing(true);
    completeOnboarding(setup, accessCode);
  };

  const skip = () => {
    skipOnboarding();
    toast("Exploring with the sample students", {
      description: "University of Maritime Studies · Marine Engineering",
    });
    router.push(nextHref());
  };

  return (
    <main className="flex min-h-dvh flex-col items-center px-4 py-8 sm:py-12">
      <div className="w-full max-w-lg">
        <div className="flex items-center justify-between gap-3">
          <Badge variant="warn">Agora Setup</Badge>
        </div>

        <h1 className="mt-10 text-[24px] font-semibold leading-[1.15] tracking-[-0.02em] text-ink sm:text-[28px]">
          Who are you?
        </h1>

        {roleChosen ? <div className="mt-2" /> : null}

        {/* Step 0 */}
        {stepIndex === 0 ? (
          <>
            <p className="mt-2 text-[13.5px] leading-relaxed text-ink-soft">
              Set up your own space — it stays on this device and you get an access code to sign
              back in.
            </p>

            <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => pickRole("student")}
                className="group rounded-3xl border border-line bg-surface p-4 text-left transition-colors hover:border-accent hover:bg-accent-soft/40"
              >
                <span className="flex size-9 items-center justify-center rounded-md bg-accent-soft text-accent">
                  <GraduationCap className="size-4.5" />
                </span>
                <p className="mt-2.5 text-[13.5px] font-semibold text-ink">I&apos;m a student</p>
                <p className="mt-1 text-[12px] leading-relaxed text-ink-faint">
                  Course workspace, uploads, timetable, planner and an AI study companion.
                </p>
              </button>
              <button
                type="button"
                onClick={() => pickRole("lecturer")}
                className="group rounded-3xl border border-line bg-surface p-4 text-left transition-colors hover:border-accent hover:bg-accent-soft/40"
              >
                <span className="flex size-9 items-center justify-center rounded-md bg-accent-soft text-accent">
                  <ClipboardCheck className="size-4.5" />
                </span>
                <p className="mt-2.5 text-[13.5px] font-semibold text-ink">I&apos;m a lecturer</p>
                <p className="mt-1 text-[12px] leading-relaxed text-ink-faint">
                  Assignments, live attendance, answering questions and meeting requests.
                </p>
              </button>
            </div>

            {role === "student" ? (
              <Card className="mt-4 p-5">
                <h2 className="mb-3 text-[20px] font-semibold text-ink">Student type</h2>
                <p className="mt-1 text-[12px] text-ink-soft">
                  This determines the Study Companion&apos;s tone and depth.
                </p>
                <div className="grid grid-cols-1 gap-2">
                  <Label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="student-type"
                      value="undergraduate"
                      checked={studentType === "undergraduate"}
                      onChange={() => setStudentType("undergraduate")}
                      className="rounded border-primary"
                    />
                    <span>Undergraduate</span>
                  </Label>
                  <Label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="student-type"
                      value="postgraduate"
                      checked={studentType === "postgraduate"}
                      onChange={() => setStudentType("postgraduate")}
                      className="rounded border-primary"
                    />
                    <span>Postgraduate</span>
                  </Label>
                  <Label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="student-type"
                      value="phd"
                      checked={studentType === "phd"}
                      onChange={() => setStudentType("phd")}
                      className="rounded border-primary"
                    />
                    <span>PhD</span>
                  </Label>
                </div>
                <p className="mt-2 text-[11px] text-ink-soft">
                  Undergraduate: step-by-step, quizzes &amp; flashcards
                  <br />
                  Postgraduate: critical depth, literature support, concise summaries
                  <br />
                  PhD: junior researcher help, methodology, literature search
                </p>
              </Card>
            ) : null}

            <Button variant="ghost" onClick={skip} className="mt-5 w-full sm:w-auto">
              Skip setup and explore
            </Button>
          </>
        ) : null}

        {/* Step 1 */}
        {stepIndex === 1 && role ? (
          <>
            <h2 className="mt-8 text-[24px] font-semibold leading-[1.15] tracking-[-0.02em] text-ink sm:text-[28px]">
              {role === "lecturer" ? "Lecturer details" : "Your details"}
            </h2>

            <Card className="mt-4 p-5">
              <div className="flex items-center gap-2.5">
                <span className="flex size-8 items-center justify-center rounded-md bg-accent-soft text-accent">
                  <UserRound className="size-4" />
                </span>
                <p className="text-[13.5px] font-semibold text-ink">
                  {role === "lecturer" ? "How the department sees you" : "How classmates see you"}
                </p>
                <button
                  className="ml-auto text-[11.5px] font-medium text-ink-faint underline underline-offset-2 hover:text-accent"
                  onClick={() => setStep(0)}
                >
                  change role
                </button>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4">
                <div>
                  <Label htmlFor="ob-name">Full name *</Label>
                  <Input
                    id="ob-name"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      setError("");
                    }}
                    placeholder={role === "lecturer" ? "e.g. Bola Adeyemi" : "e.g. Ifeanyi Okafor"}
                    className="mt-1.5"
                    autoComplete="name"
                  />
                </div>

                {role === "student" ? (
                  <>
                    <div>
                      <Label htmlFor="ob-type">Student type</Label>
                      <Select
                        id="ob-type"
                        value={studentType}
                        onChange={(e) =>
                          setStudentType(
                            e.target.value as "undergraduate" | "postgraduate" | "phd",
                          )
                        }
                        className="mt-1.5"
                      >
                        <option value="undergraduate">Undergraduate</option>
                        <option value="postgraduate">Postgraduate</option>
                        <option value="phd">PhD</option>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="ob-matric">Matric number (optional)</Label>
                      <Input
                        id="ob-matric"
                        value={matric}
                        onChange={(e) => setMatric(e.target.value)}
                        placeholder="UMS/MEE/2024/0000"
                        className="mt-1.5"
                      />
                    </div>
                    <div>
                      <Label htmlFor="ob-level">Level</Label>
                      <Select
                        id="ob-level"
                        value={level}
                        onChange={(e) => setLevel(e.target.value)}
                        className="mt-1.5"
                      >
                        {LEVELS.map((l) => (
                          <option key={l} value={l}>
                            {l}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="ob-faculty">Faculty</Label>
                      <Input
                        id="ob-faculty"
                        value={faculty}
                        onChange={(e) => setFaculty(e.target.value)}
                        placeholder="Science"
                        className="mt-1.5"
                      />
                    </div>
                    <div>
                      <Label htmlFor="ob-department">Department</Label>
                      <Input
                        id="ob-department"
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        placeholder="Computer Science"
                        className="mt-1.5"
                      />
                    </div>
                    <div>
                      <Label htmlFor="ob-programme">Programme</Label>
                      <Input
                        id="ob-programme"
                        value={programme}
                        onChange={(e) => setProgramme(e.target.value)}
                        placeholder="B.Sc. Computer Science"
                        className="mt-1.5"
                      />
                    </div>
                    <div>
                      <Label htmlFor="ob-semester">Current semester</Label>
                      <Input
                        id="ob-semester"
                        type="number"
                        value={currentSemester ?? 1}
                        onChange={(e) => setCurrentSemester(Number(e.target.value) || undefined)}
                        min={1}
                        max={10}
                        className="mt-1.5"
                      />
                    </div>
                    <div>
                      <Label htmlFor="ob-cgpa">CGPA (optional)</Label>
                      <Input
                        id="ob-cgpa"
                        value={cgpa || ""}
                        onChange={(e) => setCgpa(e.target.value || undefined)}
                        placeholder="e.g. 3.5"
                        className="mt-1.5"
                      />
                    </div>
                  </>
                ) : (
                  <div>
                    <Label htmlFor="ob-title">Title</Label>
                    <Select
                      id="ob-title"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="mt-1.5"
                    >
                      {TITLES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </Select>
                  </div>
                )}
              </div>
            </Card>
            {error ? <p className="mt-2 text-[12px] font-medium text-danger">{error}</p> : null}
          </>
        ) : null}

        {/* Step 2 */}
        {stepIndex === 2 && role ? (
          <>
            <h2 className="mt-8 text-[24px] font-semibold leading-[1.15] tracking-[-0.02em] text-ink sm:text-[28px]">
              {role === "lecturer" ? "What do you teach?" : "What are you taking?"}
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-4">
              <Card className="p-5">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-8 items-center justify-center rounded-md bg-accent-soft text-accent">
                    <BookOpen className="size-4" />
                  </span>
                  <p className="text-[13.5px] font-semibold text-ink">
                    {role === "lecturer" ? "Assigned courses" : "Courses this session"} ({picked.length})
                  </p>
                </div>
                <p className="mt-1 text-[11.5px] text-ink-faint">
                  Marine Engineering · 2026/2027 First Semester.
                </p>
                <div className="mt-3 grid grid-cols-1 gap-2">
                  {courses.map((c: Course) => {
                    const on = picked.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => toggleCourse(c.id)}
                        aria-pressed={on}
                        className={cn(
                          "flex items-start gap-3 rounded-3xl border p-3 text-left transition-colors",
                          on ? "border-accent bg-accent-soft/60" : "border-line bg-surface hover:bg-sunken",
                        )}
                      >
                        <span
                          className={cn(
                            "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-[5px] border",
                            on ? "border-accent bg-accent text-[color:var(--on-accent)]" : "border-line-strong bg-surface",
                          )}
                        >
                          {on ? <Check className="size-3.5" /> : null}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[13px] font-semibold text-ink">
                            {c.code} · {c.title}
                          </span>
                          <span className="mt-0.5 block truncate text-[11.5px] text-ink-faint">
                            {person(c.lecturerId)?.name ?? "Staff"} · {c.credits} credits · {c.semester}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </Card>
              {error ? <p className="text-[12px] font-medium text-danger">{error}</p> : null}
            </div>
          </>
        ) : null}

        {/* Step 3 */}
        {stepIndex === 3 && role ? (
          <>
            <h2 className="mt-8 text-[24px] font-semibold leading-[1.15] tracking-[-0.02em] text-ink sm:text-[28px]">
              Your access code
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-4">
              <Card className="p-5">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-8 items-center justify-center rounded-md bg-accent-soft text-accent">
                    <Check className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-semibold text-ink">
                      All set, {name.trim().split(" ")[0]}
                    </p>
                    <p className="truncate text-[12px] text-ink-faint">
                      {role === "lecturer"
                        ? `${title} (${name.trim()}) · teaching ${picked.length} courses`
                        : `${level} · ${studentType || "Undergraduate"} · ${picked.length} courses`}
                    </p>
                  </div>
                </div>

                <div className="mt-4 rounded-3xl border border-line bg-sunken p-4 text-center">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-faint">
                    Access code
                  </p>
                  {accessCode ? (
                    <>
                      <p className="mt-1.5 font-mono text-[26px] font-bold tracking-[0.14em] text-ink">
                        {accessCode}
                      </p>
                      <Button
                        size="sm"
                        variant="secondary"
                        className="mt-2.5"
                        onClick={() => {
                          void navigator.clipboard
                            ?.writeText(accessCode)
                            .then(() => toast.success("Access code copied"))
                            .catch(() => toast.error("Couldn't copy — write it down instead"));
                        }}
                      >
                        <Copy className="size-3.5" /> Copy code
                      </Button>
                    </>
                  ) : (
                    <div className="mx-auto mt-3 h-8 w-40 animate-pulse rounded-md bg-line" />
                  )}
                </div>

                <p className="mt-3 text-[12px] leading-relaxed text-ink-faint">
                  Write it down or screenshot it. On this device, entering that code on the{" "}
                  <span className="font-medium text-ink-soft">login page</span> brings back your
                  space.
                </p>
              </Card>
              {error ? <p className="text-[12px] font-medium text-danger">{error}</p> : null}
            </div>
          </>
        ) : null}

        {roleChosen ? (
          <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <Button
              variant="secondary"
              onClick={back}
              className={cn("w-full", stepIndex === 1 && "hidden sm:flex")}
            >
              <ArrowLeft className="size-4" /> Back
            </Button>
            {stepIndex < 3 ? (
              <Button onClick={next} className="w-full sm:w-auto">
                Continue <ArrowRight className="size-4" />
              </Button>
            ) : (
              <Button
                onClick={finish}
                disabled={!accessCode || finishing}
                className="w-full sm:w-auto"
              >
                <Sparkles className="size-4" />{" "}
                {finishing ? "Opening your space…" : "Enter my space"}
              </Button>
            )}
          </div>
        ) : null}

        <EmptyState
          className="mt-10 border-0"
          title="Also available after setup"
          description="Student, lecturer and HOD workspaces stay one click away in the profile menu — switch freely."
          icon={Users}
        />
      </div>
    </main>
  );
}