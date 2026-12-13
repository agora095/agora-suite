"use client";

import { Hammer } from "lucide-react";
import { Badge } from "@/components/ui/core";
import type { Role } from "@/lib/types";

/** Honest in-progress screen used between build stages. */
export function SectionStub({
  role,
  name,
  note,
  title,
}: {
  role?: Role;
  name?: string;
  note?: string;
  title?: string;
}) {
  return (
    <div className="mx-auto max-w-lg py-16 text-center">
      <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-sunken">
        <Hammer className="size-5 text-ink-faint" />
      </span>
      <h1 className="mt-5 text-lg font-semibold tracking-[-0.01em] text-ink">
        {title ?? "Section under construction"}
      </h1>
      <p className="mx-auto mt-2 max-w-md text-[13.5px] leading-relaxed text-ink-soft">
        {note ??
          `This area arrives in the next build stage of Agora. The shell, navigation and role switching you're using now are live.`}
      </p>
      {name ? (
        <p className="mt-4 text-[12px] text-ink-faint">
          Current role: <Badge variant="neutral">{role ?? "student"}</Badge> — {name}
        </p>
      ) : null}
    </div>
  );
}
