"use client";

import { useAgora } from "@/lib/store";
import { LoaderCircle } from "lucide-react";

/** Delays rendering until localStorage state has been read,
 * preventing hydration flicker on persisted demo data. */
export function Ready({ children }: { children: React.ReactNode }) {
  const { hydrated } = useAgora();
  if (!hydrated) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <div className="flex items-center gap-2 text-ink-faint">
          <LoaderCircle className="size-4 animate-spin" />
          <span className="text-[13px]">Loading your workspace…</span>
        </div>
      </div>
    );
  }
  return <>{children}</>;
}
