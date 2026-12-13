"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import {
  Bell,
  CalendarDays,
  Check,
  ChevronDown,
  LogOut,
  Menu,
  RotateCcw,
} from "lucide-react";
import { useAgora, isForViewer } from "@/lib/store";
import { PERSONA_META, NAV_CONFIG } from "@/lib/nav";
import type { Persona } from "@/lib/seed";
import { cn, timeAgo } from "@/lib/utils";
import { Avatar, Button } from "@/components/ui/core";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Dropdown,
  DropdownContent,
  DropdownItem,
  DropdownLabel,
  DropdownSeparator,
  DropdownTrigger,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/overlay";

export function Topbar({
  onOpenNav,
}: {
  onOpenNav: () => void;
}) {
  const { persona, setPersona, viewer, state, now, markNotificationRead, markAllNotificationsRead, resetDemo } =
    useAgora();
  const router = useRouter();
  const pathname = usePathname();
  const [resetOpen, setResetOpen] = useState(false);

  /* Current section title for this layout (pathname hook is safe here —
     the layout wraps Topbar in <Suspense>) */
  let title = "Overview";
  let matched = 0;
  for (const personaKey of Object.keys(NAV_CONFIG) as (keyof typeof NAV_CONFIG)[]) {
    for (const item of NAV_CONFIG[personaKey]) {
      if (
        (pathname === item.href || pathname.startsWith(item.href + "/")) &&
        item.href.split("/").length > matched
      ) {
        matched = item.href.split("/").length;
        title = item.label;
      }
    }
  }

  const notifications = state.notifications.filter((n) => isForViewer(state, viewer.id, n));
  const unread = notifications.filter((n) => !n.read).length;

  const handleReset = () => {
    setResetOpen(false);
    resetDemo();
    router.push("/dashboard");
  };

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-line/70 bg-ivory/70 pl-4 pr-3 backdrop-blur-md sm:pl-5">
      {/* Mobile menu */}
      <button
        onClick={onOpenNav}
        className="mr-1 flex size-9 items-center justify-center rounded-xl text-ink-soft transition-colors hover:bg-sunken focus-visible:outline lg:hidden"
        aria-label="Open navigation"
      >
        <Menu className="size-4.5" />
      </button>

      <div className="hidden min-w-0 items-center gap-2 lg:flex">
        <span className="text-[12px] text-ink-faint">Agora</span>
        <span className="text-[12px] text-line-strong">/</span>
        <p className="truncate text-[13px] font-semibold text-ink">{title}</p>
      </div>

      <div className="flex flex-1 items-center justify-end gap-1.5">
        <ThemeToggle />

        {/* Notifications */}
        <Popover>
          <PopoverTrigger asChild>
            <button
              className="relative flex size-9 items-center justify-center rounded-lg text-ink-soft transition-colors hover:bg-sunken focus-visible:outline"
              aria-label={`Notifications${unread ? ` (${unread} unread)` : ""}`}
            >
              <Bell className="size-4.5" />
              {unread > 0 ? (
                <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-danger ring-2 ring-ivory" />
              ) : null}
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-[340px] p-0">
            <div className="flex items-center justify-between border-b border-line px-3.5 py-2.5">
              <p className="text-[13px] font-semibold">Notifications</p>
              {unread > 0 ? (
                <button
                  onClick={markAllNotificationsRead}
                  className="text-[12px] font-medium text-accent hover:underline"
                >
                  Mark all read
                </button>
              ) : null}
            </div>
            <div className="max-h-[380px] overflow-y-auto">
              {notifications.length === 0 ? (
                <p className="px-3.5 py-8 text-center text-[13px] text-ink-faint">
                  You&apos;re all caught up.
                </p>
              ) : (
                <ul>
                  {notifications.slice(0, 12).map((n) => (
                    <li key={n.id} className="border-b border-line last:border-b-0">
                      <Link
                        href={n.href ?? "#"}
                        onClick={() => markNotificationRead(n.id)}
                        className={cn(
                          "flex gap-2.5 px-3.5 py-2.5 transition-colors hover:bg-sunken",
                          !n.read && "bg-accent-soft/50",
                        )}
                      >
                        <span
                          className={cn(
                            "mt-1.5 size-1.5 shrink-0 rounded-full",
                            n.read ? "bg-line-strong" : "bg-accent",
                          )}
                        />
                        <span className="min-w-0">
                          <span className="block truncate text-[13px] font-medium text-ink">
                            {n.title}
                          </span>
                          <span className="mt-0.5 line-clamp-2 block text-[12px] leading-snug text-ink-faint">
                            {n.body}
                          </span>
                          <span className="mt-1 block text-[11px] text-ink-faint">
                            {timeAgo(n.createdAt, now)}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </PopoverContent>
        </Popover>

        {/* Profile */}
        <Dropdown>
          <DropdownTrigger asChild>
            <button
              className="flex items-center gap-2 rounded-lg py-1 pl-1 pr-2 transition-colors hover:bg-sunken focus-visible:outline"
              aria-label="Account menu"
            >
              <Avatar name={viewer.name} id={viewer.id} size={28} />
              <span className="hidden min-w-0 max-w-36 flex-col items-start leading-tight sm:flex">
                <span className="w-full truncate text-[12.5px] font-semibold text-ink">
                  {viewer.name}
                </span>
                <span className="text-[10.5px] text-ink-faint">
                  {PERSONA_META[persona].label}
                </span>
              </span>
              <ChevronDown className="size-3.5 text-ink-faint" />
            </button>
          </DropdownTrigger>
          <DropdownContent className="min-w-64">
            <DropdownLabel>Switch role</DropdownLabel>
            {(Object.keys(PERSONA_META) as Persona[]).map((p) => {
              const meta = PERSONA_META[p];
              const me = state.persona === p;
              return (
                <DropdownItem key={p} onSelect={() => setPersona(p)} data-active={me}>
                  <span className="flex w-full items-center justify-between gap-2">
                    <span className="flex flex-col">
                      <span className="font-medium">{meta.label}</span>
                      <span className="text-[11px] text-ink-faint">{meta.blurb}</span>
                    </span>
                    {me ? <Check className="size-3.5 text-accent" /> : null}
                  </span>
                </DropdownItem>
              );
            })}
            <DropdownSeparator />
            <DropdownItem onSelect={() => setResetOpen(true)}>
              <RotateCcw className="text-danger" />
              <span className="text-danger">Reset workspace data</span>
            </DropdownItem>
            <DropdownItem asChild>
              <Link href="/login">
                <LogOut />
                <span>Save & sign out</span>
              </Link>
            </DropdownItem>
            <DropdownItem asChild>
              <Link href="/">
                <CalendarDays className="size-4" />
                <span>Back to home</span>
              </Link>
            </DropdownItem>
          </DropdownContent>
        </Dropdown>
      </div>

      <Dialog open={resetOpen} onOpenChange={setResetOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Reset workspace data?</DialogTitle>
            <DialogDescription>
              Every change you made — assignments, posts, votes, attendance — will be restored to
              the original data.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setResetOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleReset}>
              Reset workspace data
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </header>
  );
}
