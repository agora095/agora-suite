"use client";

import React, { Suspense, useState } from "react";
import { useRouter } from "next/navigation";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { Dialog, DialogContent, TooltipProvider } from "@/components/ui/overlay";
import { useAgora } from "@/lib/store";

/**
 * First-run gate: a fresh browser goes through the setup wizard once
 * (their own details + course pick) before entering the demo spaces.
 * Prerender-safe: nothing happens until the client store hydrates.
 */
function FreshGate({ children }: { children: React.ReactNode }) {
  const { hydrated, state } = useAgora();
  const router = useRouter();
  const needsSetup = hydrated && !state.onboarded;

  React.useEffect(() => {
    if (!needsSetup) return;
    // Preserve the page the student was trying to open (for example a scanned
    // /locator?room=... link) so finishing setup returns them to the class.
    const next = `${window.location.pathname}${window.location.search}`;
    router.replace(
      next && next !== "/"
        ? `/onboarding?next=${encodeURIComponent(next)}`
        : "/onboarding",
    );
  }, [needsSetup, router]);

  if (needsSetup) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3 px-4 text-center">
        <p className="text-[13.5px] font-medium text-ink">Setting up your space…</p>
        <p className="text-[12px] text-ink-faint">Taking you to the one-time setup wizard.</p>
      </div>
    );
  }
  return <>{children}</>;
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const [navOpen, setNavOpen] = useState(false);

  return (
    <TooltipProvider delayDuration={150}>
      <FreshGate>
        <div className="flex min-h-dvh">
          {/* Desktop sidebar (pathname-aware pieces stream after prerender) */}
          <aside className="portal-sidebar fixed inset-y-0 left-0 z-30 hidden w-[236px] border-r border-line lg:block">
            <Suspense fallback={<div className="p-5 text-[12px] text-ink-faint">Menu…</div>}>
              <Sidebar />
            </Suspense>
          </aside>

          {/* Mobile drawer */}
          <Dialog open={navOpen} onOpenChange={setNavOpen}>
            <DialogContent className="portal-sidebar left-0 top-0 h-dvh max-h-dvh max-w-[288px] translate-x-0 translate-y-0 animate-none overflow-y-auto rounded-none border-y-0 border-l-0 p-0">
              <div className="sr-only">Navigation menu</div>
              <Suspense fallback={null}>
                <Sidebar onNavigate={() => setNavOpen(false)} />
              </Suspense>
            </DialogContent>
          </Dialog>

          {/* Main column */}
          <div className="flex min-w-0 flex-1 flex-col lg:pl-[236px]">
            <Suspense fallback={<div className="h-14 border-b border-line bg-surface" />}>
              <Topbar onOpenNav={() => setNavOpen(true)} />
            </Suspense>
            <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 pb-10 sm:px-6 lg:px-8 xl:px-10">
              {children}
            </main>
          </div>
        </div>
      </FreshGate>
    </TooltipProvider>
  );
}
