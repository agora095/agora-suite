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
        <p className="px-2.5 pb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-faint">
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
                    "group flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors outline-none",
                    active
                      ? "bg-surface text-ink shadow-[0_1px_2px_rgb(32_30_26/0.06)]"
                      : "text-ink-soft hover:bg-surface/60 hover:text-ink",
                  )}
                >
                  <Icon
                    className={cn(
                      "size-4 shrink-0 transition-colors",
                      active ? "text-ink" : "text-ink-faint group-hover:text-ink-soft",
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
        <div className="rounded-2xl border border-line/80 bg-surface/60 px-3 py-3">
          <p className="text-[11px] font-semibold text-ink">University of Maritime Studies</p>
          <p className="mt-0.5 text-[10.5px] leading-snug text-ink-faint">
            Marine Engineering · 2026/27
          </p>
        </div>
      </div>
    </div>
  );
}
