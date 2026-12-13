"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, GraduationCap, IdCard, RotateCcw, Trash2, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Ready } from "@/components/ready";
import { useAgora } from "@/lib/store";
import * as seed from "@/lib/seed";
import * as ai from "@/modules/ai/lib/ai";
import {
  Avatar,
  Badge,
  Button,
  Card,
  PageHeading,
} from "@/components/ui/core";
import { AIConfigWidget } from "@/modules/ai/components/study-assistant";
import { AcademicRecord } from "@/modules/profile/components/academic-record";
import { clearAllFiles } from "@/lib/filestore";
import type { GradeRecord } from "@/lib/types";

export default function Page() {
  return (
    <Ready>
      <ProfileView />
    </Ready>
  );
}

function ProfileView() {
  const { viewer, persona, role, resetDemo, enrolledCoursesOf, state } = useAgora();
  const router = useRouter();
  const [config, setConfig] = useState<ai.AIConfig>(() => ({ provider: "none", apiKey: "", model: "" }));
  const [configLoaded, setConfigLoaded] = useState(false);

  React.useEffect(() => {
    const t = setTimeout(() => {
      setConfig(ai.loadAIConfig());
      setConfigLoaded(true);
    }, 0);
    return () => clearTimeout(t);
  }, []);


  const ownRecords: GradeRecord[] = seed.gradesSeed.filter((r) => r.studentId === viewer.id);
  // Fall back to the showcase transcript so the academic-history view is always demoable.
  const records: GradeRecord[] =
    ownRecords.length > 0
      ? ownRecords
      : seed.gradesSeed.filter((r) => r.studentId === "stu_cr7");
  const isSampleTranscript = ownRecords.length === 0;

  const isStudentKind = role === "student";
  const personaLabel =
    persona === "rep"
      ? "Student · Course Rep"
      : persona === "myself"
        ? "Student · my space"
        : persona === "myself_lecturer"
          ? "Lecturer · my space"
          : role === "lecturer"
            ? "Lecturer"
            : role === "hod"
              ? "Head of Department"
              : "Student";

  const handleReset = () => {
    resetDemo();
    void clearAllFiles();
    toast.success("Workspace reset — uploaded files cleared too");
  };

  const handleClearKey = () => {
    ai.clearAIConfig();
    const def = ai.defaultAIConfig();
    setConfig(def);
    toast.success(
      def.provider === "openrouter"
        ? "Your saved key was removed — the built-in key is active again"
        : "AI key removed — AI is offline in this build",
    );
  };

  return (
    <div>
      <PageHeading
        title="Profile"
        description="Your identity, academic record and AI assistant settings — saved on this device."
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Identity */}
        <Card className="p-5 lg:col-span-2">
          <div className="flex items-start gap-4">
            <Avatar name={viewer.name} id={viewer.id} size={56} />
            <div className="min-w-0">
              <h2 className="text-[16px] font-semibold text-ink">{viewer.name}</h2>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <Badge variant="accent">{personaLabel}</Badge>
                {isStudentKind ? <Badge variant="outline">{viewer.level}</Badge> : null}
                <Badge variant="neutral">Marine Engineering</Badge>
              </div>
              <div className="mt-3 grid grid-cols-1 gap-2 text-[12.5px] text-ink-soft">
                {isStudentKind ? (
                  <span className="inline-flex items-center gap-1.5">
                    <IdCard className="size-3.5 text-ink-faint" /> Matric no:{" "}
                    <strong className="font-medium text-ink">{viewer.matric ?? "—"}</strong>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5">
                    <IdCard className="size-3.5 text-ink-faint" />{" "}
                    {viewer.title ?? "Staff"} · University of Maritime Studies
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <CalendarClock className="size-3.5 text-ink-faint" /> Session 2026/2027 · First
                  Semester
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <GraduationCap className="size-3.5 text-ink-faint" />{" "}
                  {isStudentKind
                    ? `${enrolledCoursesOf(viewer.id).length} courses offered this session`
                    : "Department of Marine Engineering"}
                </span>
              </div>
            </div>
          </div>

          <p className="mt-4 rounded-lg border border-warn-ink/20 bg-warn-soft px-3 py-2 text-[11.5px] leading-relaxed text-warn-ink">
            {persona === "myself" || persona === "myself_lecturer"
              ? `Your space is saved on this device under access code ${state.accessCode ?? "—"} — enter it on the login page to sign back in. Clearing browser data erases it.`
              : "Sample profile — sample academic record. Resetting the workspace restores the original data and clears anything you have added."}
          </p>
        </Card>

        {/* Workspace actions */}
        <Card className="p-5">
          <h2 className="text-[15px] font-semibold text-ink">Workspace controls</h2>
          <p className="mt-1 text-[12px] leading-relaxed text-ink-faint">
            Restores every course, group chat, upload and setting to its starting state.
          </p>
          <div className="mt-3 space-y-2">
            {persona === "myself" || persona === "myself_lecturer" ? (
              <Button
                variant="secondary"
                className="w-full"
                onClick={() => router.push("/onboarding")}
              >
                <UserRound className="size-3.5" /> Update my details & courses
              </Button>
            ) : null}
            <Button variant="secondary" className="w-full" onClick={handleReset}>
              <RotateCcw className="size-3.5" /> Reset workspace data
            </Button>
            <Button
              variant="ghost"
              className="w-full text-danger"
              onClick={handleClearKey}
              disabled={config.provider === "none"}
            >
              <Trash2 className="size-3.5" /> Remove saved AI key
            </Button>
          </div>
        </Card>

        {/* Academic record */}
        {isStudentKind ? (
          <div className="lg:col-span-2">
            <AcademicRecord records={records} sample={isSampleTranscript} />
          </div>
        ) : (
          <Card className="p-5 lg:col-span-2">
            <h2 className="text-[15px] font-semibold text-ink">Staff record</h2>
            <p className="mt-2 text-[13px] leading-relaxed text-ink-soft">
              {viewer.title ? `${viewer.title} ` : ""}
              {viewer.name} — Department of Marine Engineering, University of Maritime Studies.
              Course materials, group answers and attendance sessions you create are listed under
              your staff tools.
            </p>
          </Card>
        )}

        {/* AI settings */}
        <Card className="p-5 lg:col-span-2">
          <h2 className="text-[15px] font-semibold text-ink">AI study assistant</h2>
          <p className="mt-1 text-[12px] leading-relaxed text-ink-faint">
            The assistant answers through the built-in OpenRouter key when present, drops to
            offline mode (deterministic answers from the built-in knowledge base) otherwise. Save
            your own OpenRouter or Groq key to use it instead — it stays on this device.
          </p>
          {configLoaded ? (
            <div className="mt-3">
              <AIConfigWidget
                initialConfig={config}
                onSave={(c) => {
                  ai.saveAIConfig(c);
                  setConfig(c);
                  toast.success(
                    c.provider === "none" ? "AI disconnected" : "AI settings saved on this device",
                  );
                }}
              />
            </div>
          ) : (
            <div className="mt-3 h-24 animate-pulse rounded-lg bg-sunken" />
          )}
        </Card>
      </div>
    </div>
  );
}
