"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, GraduationCap, KeyRound, UserRound } from "lucide-react";
import { toast } from "sonner";
import { useAgora } from "@/lib/store";
import { adapterGateway, type ApiAdapter } from "@/core/gateway";
import { Button, Card, Input, Label } from "@/components/ui/core";
import { Wordmark } from "@/components/layout/wordmark";
import { cn } from "@/lib/utils";
import {
  findProfile,
  listProfiles,
  normalizeCode,
  type ProfileMeta,
} from "@/lib/profiles";

type AccountType = "undergraduate" | "postgraduate" | "phd" | "lecturer";
type Mode = "space" | "account";

const TYPES: { id: AccountType; title: string; blurb: string; icon: React.ComponentType<{ className?: string }> }[] = [
  {
    id: "undergraduate",
    title: "Undergraduate",
    blurb: "Matric · Level",
    icon: GraduationCap,
  },
  {
    id: "postgraduate",
    title: "Postgraduate",
    blurb: "Matric · Programme",
    icon: GraduationCap,
  },
  {
    id: "phd",
    title: "PhD",
    blurb: "Matric · Research",
    icon: UserRound,
  },
  {
    id: "lecturer",
    title: "Lecturer",
    blurb: "Staff ID · Courses",
    icon: UserRound,
  },
];

const API_BASE = adapterGateway.resolve<ApiAdapter>("api")?.baseUrl ?? "";

/** Return to the page that sent the user to sign-in (for example a join link). */
function nextHref(): string {
  if (typeof window === "undefined") return "/dashboard";
  const raw = new URLSearchParams(window.location.search).get("next");
  if (!raw) return "/dashboard";
  if (raw.startsWith("/") && !raw.startsWith("//")) return raw;
  return "/dashboard";
}

export default function LoginPage() {
  const router = useRouter();
  const { setPersona, skipOnboarding, signInWithCode, state } = useAgora();

  const [mode, setMode] = useState<Mode>("space");
  const [step, setStep] = useState<"choose" | "credentials">("choose");
  const [accountType, setAccountType] = useState<AccountType>("undergraduate");
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const [profiles, setProfiles] = useState<ProfileMeta[]>([]);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState("");

  useEffect(() => {
    // Defer the read so the login page can prerender without touching
    // localStorage, then fill the saved-profile list after mount.
    const t = setTimeout(() => setProfiles(listProfiles()), 0);
    return () => clearTimeout(t);
  }, []);

  const activeProfile = useMemo(() => {
    const student = state.customProfile
      ? {
          name: state.customProfile.name,
          code: state.accessCode ?? "",
          kind: "Student",
        }
      : null;
    const lecturer = state.customLecturer
      ? {
          name: state.customLecturer.name,
          code: state.accessCode ?? "",
          kind: "Lecturer",
        }
      : null;

    if (state.persona === "myself_lecturer" && lecturer) return lecturer;
    if (state.persona === "myself" && student) return student;
    return student ?? lecturer;
  }, [
    state.customProfile,
    state.customLecturer,
    state.accessCode,
    state.persona,
  ]);

  const otherProfiles = useMemo(
    () => profiles.filter((p) => p.code !== activeProfile?.code),
    [profiles, activeProfile?.code],
  );

  const label = TYPES.find((t) => t.id === accountType)!.title;
  const isLecturer = accountType === "lecturer";

  const openWithCode = (raw: string) => {
    const normalized = normalizeCode(raw);
    if (!normalized) {
      setCodeError("Enter the access code shown on your Profile page.");
      return;
    }
    const result = signInWithCode(normalized);
    if (result !== "ok") {
      setCodeError("No saved profile matches that code on this device.");
      return;
    }
    const meta = findProfile(normalized);
    setCodeError("");
    toast.success(meta ? `Welcome back, ${meta.name.split(" ")[0]}` : "Welcome back", {
      description: "Your saved space is open on this device.",
    });
    router.replace(nextHref());
  };

  const enterDemo = async (why?: string) => {
    // Demo fallback: drop the user into the matching sample workspace.
    setPersona(isLecturer ? "myself_lecturer" : "myself");
    skipOnboarding();
    toast.success(`Signed in as ${label}`, {
      description: why ?? "Session ready · use the profile menu to switch roles",
    });
    router.replace(nextHref());
  };

  const handleLogin = async () => {
    if (!loginId.trim() || !password.trim()) {
      toast.error("Enter both your ID and password");
      return;
    }
    setBusy(true);

    // Try the FastAPI backend first (student types share /student/login).
    const endpoint = isLecturer ? "/api/v1/auth/lecturer/login" : "/api/v1/auth/student/login";
    try {
      const res = await fetch(`${API_BASE}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          login_id: loginId.trim(),
          password,
          account_type: accountType,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        try {
          localStorage.setItem("agora_access_token", data.access_token ?? "");
          localStorage.setItem("agora_refresh_token", data.refresh_token ?? "");
          localStorage.setItem("agora_account_type", accountType);
        } catch {
          /* storage may be unavailable */
        }
        await enterDemo("Connected to the Agora API");
        return;
      }

      const data = await res.json().catch(() => ({}));
      // 401/403 from a live API are real errors.
      if (res.status === 401 || res.status === 403) {
        toast.error(data.detail || "Invalid credentials for this account type");
        setBusy(false);
        return;
      }
      // Any other status → fall through to demo.
      await enterDemo("API unavailable — continuing offline");
    } catch {
      // No backend running → demo session so the browser flow still works.
      await enterDemo("Offline session");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="flex items-center justify-between gap-3">
          <Wordmark link={false} />
          <Link href="/" className="text-[12px] font-medium text-ink-soft hover:text-accent">
            Home
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-2 gap-1 rounded-2xl border border-line bg-sunken p-1">
          <button
            type="button"
            onClick={() => setMode("space")}
            aria-pressed={mode === "space"}
            className={cn(
              "rounded-xl px-3 py-2 text-[12.5px] font-medium transition-colors",
              mode === "space"
                ? "bg-surface text-ink shadow-sm"
                : "text-ink-soft hover:text-ink",
            )}
          >
            My space
          </button>
          <button
            type="button"
            onClick={() => setMode("account")}
            aria-pressed={mode === "account"}
            className={cn(
              "rounded-xl px-3 py-2 text-[12.5px] font-medium transition-colors",
              mode === "account"
                ? "bg-surface text-ink shadow-sm"
                : "text-ink-soft hover:text-ink",
            )}
          >
            Agora account
          </button>
        </div>

        {mode === "space" ? (
          <>
            <h1 className="mt-8 text-[30px] font-semibold leading-[1.12] tracking-[-0.03em] text-ink">
              Welcome back
            </h1>
            <p className="mt-2 text-[13.5px] leading-relaxed text-ink-soft">
              Open your saved profile.
            </p>

            {activeProfile?.code ? (
              <Card className="mt-5 p-4">
                <button
                  type="button"
                  onClick={() => openWithCode(activeProfile.code)}
                  className="flex w-full items-center gap-3 text-left"
                >
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-sky-soft text-sky">
                    <UserRound className="size-4.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-semibold text-ink">
                      Continue as {activeProfile.name}
                    </span>
                    <span className="mt-0.5 block text-[11.5px] text-ink-faint">
                      {activeProfile.kind} · saved on this device
                    </span>
                  </span>
                  <span className="text-[11.5px] font-medium text-accent">Open</span>
                </button>
              </Card>
            ) : null}

            <Card className="mt-4 p-5">
              <div className="flex items-center gap-2.5">
                <span className="flex size-8 items-center justify-center rounded-lg bg-butter-soft text-butter">
                  <KeyRound className="size-4" />
                </span>
                <p className="text-[13.5px] font-semibold text-ink">Use your access code</p>
              </div>

              <form
                className="mt-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  openWithCode(code);
                }}
              >
                <Label htmlFor="access-code">Access code</Label>
                <Input
                  id="access-code"
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value.toUpperCase());
                    setCodeError("");
                  }}
                  placeholder="ABCD-EFGH"
                  className="mt-1.5 w-full font-mono tracking-[0.12em]"
                  autoComplete="one-time-code"
                  spellCheck={false}
                />
                {codeError ? (
                  <p className="mt-2 text-[12px] font-medium text-danger">{codeError}</p>
                ) : null}
                <Button type="submit" className="mt-3 w-full" disabled={!code.trim()}>
                  Open my space
                </Button>
              </form>
            </Card>

            {otherProfiles.length > 0 ? (
              <div className="mt-5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-faint">
                  Other profiles on this device
                </p>
                <div className="mt-2 grid grid-cols-1 gap-2">
                  {otherProfiles.map((p) => (
                    <button
                      key={p.code}
                      type="button"
                      onClick={() => openWithCode(p.code)}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-3.5 py-2.5 text-left transition-colors hover:border-line-strong hover:bg-sunken/60"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-[12.5px] font-medium text-ink">
                          {p.name}
                        </span>
                        <span className="block text-[11px] text-ink-faint">
                          {p.level || "Profile"} · {p.code}
                        </span>
                      </span>
                      <span className="text-[11.5px] font-medium text-accent">Open</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            <p className="mt-5 text-[12px] leading-relaxed text-ink-soft">
              New here?{" "}
              <Link href="/onboarding" className="font-medium text-accent hover:underline">
                Create your space
              </Link>
              .
            </p>
          </>
        ) : (
          <>
            {step === "choose" ? (
              <>
                <h1 className="mt-8 text-[30px] font-semibold leading-[1.12] tracking-[-0.03em] text-ink">
                  Choose your account type
                </h1>
                <p className="mt-2 text-[13.5px] leading-relaxed text-ink-soft">
                  Sign in with an Agora ID and password. You can switch types after logout.
                </p>

                <div className="mt-5 grid grid-cols-1 gap-2.5">
                  {TYPES.map((t) => {
                    const active = accountType === t.id;
                    const Icon = t.icon;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setAccountType(t.id)}
                        aria-pressed={active}
                        className={cn(
                          "flex items-start gap-3 rounded-3xl border p-3.5 text-left transition-colors",
                          active
                            ? "border-accent bg-accent-soft/60"
                            : "border-line bg-surface hover:bg-sunken",
                        )}
                      >
                        <span
                          className={cn(
                            "flex size-9 shrink-0 items-center justify-center rounded-md",
                            active ? "bg-accent text-[color:var(--on-accent)]" : "bg-accent-soft text-accent",
                          )}
                        >
                          <Icon className="size-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-[13.5px] font-semibold text-ink">
                            {t.title}
                          </span>
                          <span className="mt-0.5 block text-[11.5px] leading-snug text-ink-faint">
                            {t.blurb}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                <Button className="mt-5 w-full" onClick={() => setStep("credentials")}>
                  Continue as {label}
                </Button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setStep("choose")}
                  className="mt-8 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-ink-soft hover:text-accent"
                >
                  <ArrowLeft className="size-3.5" /> Change account type
                </button>
                <h1 className="mt-3 text-[28px] font-semibold leading-[1.12] tracking-[-0.03em] text-ink">
                  {label} sign-in
                </h1>
                <p className="mt-2 text-[13.5px] leading-relaxed text-ink-soft">
                  Enter your {isLecturer ? "staff ID" : "matric number"} and password.
                </p>

                <Card className="mt-5 p-5">
                  <div>
                    <Label htmlFor="login-id">
                      {isLecturer ? "Staff ID" : "Matric number"}
                    </Label>
                    <Input
                      id="login-id"
                      value={loginId}
                      onChange={(e) => setLoginId(e.target.value)}
                      placeholder={isLecturer ? "STF-CS-001" : "CSC/2023/001"}
                      className="mt-1.5 w-full"
                      autoComplete="username"
                      spellCheck={false}
                    />
                  </div>
                  <div className="mt-4">
                    <Label htmlFor="login-password">Password</Label>
                    <Input
                      id="login-password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="mt-1.5 w-full"
                      autoComplete="current-password"
                    />
                  </div>

                  <Button className="mt-4 w-full" onClick={handleLogin} disabled={busy}>
                    {busy ? "Signing in…" : "Sign in"}
                  </Button>

                  <div className="mt-3 rounded-xl bg-sunken px-3 py-2 text-[11px] leading-relaxed text-ink-faint">
                    Sample accounts · password{" "}
                    <span className="font-mono text-ink-soft">AgoraDemo123!</span>
                    <br />
                    Lecturer <span className="font-mono text-ink-soft">STF-CS-001</span> · Student{" "}
                    <span className="font-mono text-ink-soft">CSC/2023/001</span>
                  </div>
                </Card>

                <p className="mt-3 text-[11px] text-ink-soft">
                  Account type is remembered on this device.
                </p>
              </>
            )}
          </>
        )}
      </div>
    </main>
  );
}
