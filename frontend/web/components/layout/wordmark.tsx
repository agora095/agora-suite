"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";

export function Wordmark({ link = true, className }: { link?: boolean; className?: string }) {
  const mark = (
    <span className="flex items-center gap-2.5 select-none">
      <span
        aria-hidden
        className="flex size-8 items-center justify-center rounded-md bg-accent text-[color:var(--on-accent)]"
      >
        {/* stylised "A" — agora pavilion mark */}
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none">
          <path
            d="M4 20 12 4.5 20 20"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M8.5 14.5h7" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      </span>
      <span className="flex flex-col leading-none">
        <span className="font-display text-[17px] font-bold tracking-[-0.03em] text-ink">Agora</span>
        <span className="wordmark-sub mt-1 font-mono text-[9.5px] font-medium text-ink-faint">
          Academic workspace
        </span>
      </span>
    </span>
  );
  if (!link) return <div className={className}>{mark}</div>;
  return (
    <Link href="/dashboard" className={cn("outline-none", className)} aria-label="Agora home">
      {mark}
    </Link>
  );
}
