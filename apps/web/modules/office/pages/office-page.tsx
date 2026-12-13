"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, BookOpen, ExternalLink, ShieldAlert } from "lucide-react";
import { useAgora } from "@/lib/store";
import { Badge, Card } from "@/components/ui/core";
import { adapterGateway, type OfficeAdapter } from "@/core/gateway";

/**
 * The Office suite is built from the standalone Vite app and published into
 * `public/office-app` by `npm run office:sync`. Serving it from the portal
 * origin means the link works with one server and documents persist in the
 * same browser storage the portal already uses.
 */
const OFFICE_APP =
  adapterGateway.resolve<OfficeAdapter>("office")?.embedPath ??
  "/office-app/index.html";

/** Optional standalone deployment / dev server used by the "New tab" link. */
const OFFICE_STANDALONE = process.env.NEXT_PUBLIC_OFFICE_URL?.replace(/\/$/, "");

const primaryLink =
  "inline-flex h-9 items-center justify-center gap-2 rounded-xl bg-accent px-4 text-[13px] font-medium text-[color:var(--on-accent)] transition-colors hover:bg-accent-hover";
const secondaryLink =
  "inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-line-strong bg-surface px-4 text-[13px] font-medium text-ink transition-colors hover:bg-sunken";

export default function OfficePage() {
  const { viewer, role, hydrated } = useAgora();
  const isLecturer = role === "lecturer";
  const viewerName = viewer?.name?.trim() || "Lecturer";
  const withName = (base: string) =>
    `${base}${base.includes("?") ? "&" : "?"}name=${encodeURIComponent(viewerName)}`;
  const officeSrc = withName(OFFICE_APP);
  const standaloneSrc = withName(OFFICE_STANDALONE ? `${OFFICE_STANDALONE}/` : OFFICE_APP);

  if (!hydrated) {
    return (
      <main className="flex min-h-dvh items-center justify-center px-4">
        <p className="text-[13px] text-ink-faint">Opening Office Suite…</p>
      </main>
    );
  }

  if (!isLecturer) {
    return (
      <main className="flex min-h-dvh items-center justify-center px-4 py-10">
        <Card className="w-full max-w-md p-6 text-center sm:p-8">
          <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-warn-soft text-warn-ink">
            <ShieldAlert className="size-5" />
          </span>
          <h1 className="mt-4 text-[20px] font-semibold tracking-[-0.01em] text-ink">
            Office Suite is lecturer-only
          </h1>
          <p className="mt-2 text-[13px] leading-relaxed text-ink-soft">
            You are signed in as {viewer?.name ?? "a student"}. Switch to a lecturer account to
            open documents, spreadsheets and presentations.
          </p>
          <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Link href="/dashboard" className={secondaryLink}>
              Back to dashboard
            </Link>
            <Link href="/login" className={primaryLink}>
              Switch account
            </Link>
          </div>
        </Card>
      </main>
    );
  }

  return (
    <main className="flex h-dvh flex-col overflow-hidden">
      <header className="flex h-12 shrink-0 items-center gap-2 border-b border-line bg-surface px-3 sm:h-14 sm:px-5">
        <Link
          href="/dashboard"
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2 text-[12.5px] font-medium text-ink-soft transition-colors hover:bg-sunken hover:text-ink"
        >
          <ArrowLeft className="size-4" />
          <span>Dashboard</span>
        </Link>
        <span className="h-4 w-px shrink-0 bg-line" aria-hidden />
        <div className="flex min-w-0 items-center gap-2">
          <span className="hidden size-7 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent sm:flex">
            <BookOpen className="size-4" />
          </span>
          <p className="truncate text-[13px] font-semibold text-ink">Office Suite</p>
          <Badge variant="accent" className="hidden md:inline-flex">
            Lecturer workspace
          </Badge>
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <span className="hidden max-w-[180px] truncate text-[12px] text-ink-faint lg:block">
            {viewer?.name}
          </span>
          <a
            href={standaloneSrc}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-[12.5px] font-medium text-ink-soft transition-colors hover:bg-sunken hover:text-ink"
          >
            <ExternalLink className="size-4" />
            <span className="hidden sm:inline">New tab</span>
          </a>
        </div>
      </header>

      <iframe
        src={officeSrc}
        title="Agora Office Suite"
        className="min-h-0 w-full flex-1 border-0 bg-surface"
        allow="clipboard-read; clipboard-write"
      />
    </main>
  );
}
