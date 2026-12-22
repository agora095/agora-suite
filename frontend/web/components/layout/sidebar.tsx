"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { useAgora } from "@/lib/store";
import { NAV_CONFIG, PERSONA_META } from "@/lib/nav";
import { Wordmark } from "./wordmark";

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { persona } = useAgora();

  const items = NAV_CONFIG[persona];

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 shrink-0 items-center px-4">
        <Wordmark />
      </div>

      <nav aria-label="Primary" className="flex-1 overflow-y-auto px-2.5 py-2">
        <p className="px-2.5 pb-2 font-mono text-[10px] font-medium text-ink-faint">
          {persona === "myself" ? PERSONA_META[persona].label : `${PERSONA_META[persona].label} space`}
        </p>
        <ul className="flex flex-col gap-1">
          {items.map((item) => {
            const active = pathname === item.href || pathname.startsWith(item.href + "/");
            const Icon = item.icon;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  className={cn(
                    "group relative flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[13px] font-medium transition-colors outline-none",
                    active
                      ? "bg-accent-soft text-accent"
                      : "text-ink-soft hover:bg-sunken hover:text-ink",
                  )}
                >
                  {active ? (
                    <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-sm bg-accent" />
                  ) : null}
                  <Icon
                    className={cn(
                      "size-4 shrink-0 transition-colors",
                      active ? "text-accent" : "text-ink-faint group-hover:text-ink-soft",
                    )}
                  />
                  <span className="flex-1">{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="shrink-0 p-3">
        <div className="rounded-lg border border-line bg-surface px-3 py-3">
          <p className="font-display text-[11.5px] font-semibold text-ink">University of Maritime Studies</p>
          <p className="mt-1 font-mono text-[9.5px] leading-snug text-ink-faint">
            Marine Engineering · 2026/27
          </p>
        </div>
      </div>
    </div>
  );
}
