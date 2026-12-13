"use client";

import * as React from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import { cn } from "@/lib/utils";

export const Tabs = TabsPrimitive.Root;

export function TabsList({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      className={cn(
        "flex w-full items-center gap-1 overflow-x-auto border-b border-line scrollbar-none",
        className,
      )}
      {...props}
    />
  );
}

export function TabsTrigger({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      className={cn(
        "relative whitespace-nowrap px-3 py-2.5 text-[13px] font-medium text-ink-faint transition-colors outline-none hover:text-ink disabled:pointer-events-none disabled:opacity-50 data-[state=active]:text-accent",
        "after:absolute after:inset-x-2 after:-bottom-px after:h-[2px] after:rounded-full after:bg-accent after:content-[''] data-[state=active]:after:opacity-100 data-[state=inactive]:after:opacity-0 after:transition-opacity",
        className,
      )}
      {...props}
    />
  );
}

export function TabsContent({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return <TabsPrimitive.Content className={cn("mt-5 outline-none", className)} {...props} />;
}
