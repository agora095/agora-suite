"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeft, GraduationCap, Hash, MessagesSquare } from "lucide-react";
import { Ready } from "@/components/ready";
import { useAgora } from "@/lib/store";
import { GroupChat } from "@/modules/messages/components/group-chat";
import { Badge, Card, PageHeading } from "@/components/ui/core";
import { cn, timeAgo } from "@/lib/utils";

export default function Page() {
  return (
    <Ready>
      <MessagesView />
    </Ready>
  );
}

interface GroupInfo {
  id: string;
  name: string;
  subtitle: string;
  isCourse: boolean;
}

function MessagesView() {
  const { state, viewer, role, now, course, person, enrolledCoursesOf, lecturesCoursesOf, setChatRead } =
    useAgora();

  /* ---- groups available to this persona ---- */
  const groups = useMemo<GroupInfo[]>(() => {
    const dept: GroupInfo = {
      id: "dept-mee-200l",
      name: "MEE 200 Level",
      subtitle: "Department channel",
      isCourse: false,
    };
    if (role === "lecturer") {
      return [
        dept,
        ...lecturesCoursesOf(viewer.id).map((c) => ({
          id: c.id,
          name: `${c.code} group`,
          subtitle: "Everyone offering the course",
          isCourse: true,
        })),
      ];
    }
    if (role === "hod") return [dept];
    return [
      dept,
      ...enrolledCoursesOf(viewer.id).map((c) => ({
        id: c.id,
        name: `${c.code} group`,
        subtitle: "Everyone offering the course",
        isCourse: true,
      })),
    ];
  }, [role, viewer.id, enrolledCoursesOf, lecturesCoursesOf]);

  const [selected, setSelected] = useState<string | null>(null);

  /* Deep link /messages?group=mee203 */
  useEffect(() => {
    const timer = setTimeout(() => {
      const requested = new URLSearchParams(window.location.search).get("group");
      if (requested && groups.some((g) => g.id === requested)) {
        setSelected(requested);
        setChatRead(requested);
      } else if (groups.length) {
        setSelected((prev) => prev ?? groups[0].id);
        setChatRead(groups[0].id);
      }
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groups.length]);

  const active = groups.find((g) => g.id === selected) ?? null;

  /* unread per group */
  const unread = useMemo(() => {
    const map: Record<string, number> = {};
    for (const g of groups) {
      const after = state.chatRead[g.id];
      map[g.id] = state.chatMessages.filter(
        (m) =>
          m.groupId === g.id &&
          m.senderId !== viewer.id &&
          (!after || new Date(m.createdAt).getTime() > new Date(after).getTime()),
      ).length;
    }
    return map;
  }, [groups, state.chatMessages, state.chatRead, viewer.id]);

  return (
    <div>
      <PageHeading
        title="Messages"
        description="One group per course, plus the department level channel. Ask questions about a course where the people offering it and your lecturer can answer."
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[290px_1fr]">
        {/* ---- Group list ---- */}
        <Card className={cn("overflow-hidden", active && "hidden lg:block")}>
          <div className="border-b border-line px-4 py-3">
            <p className="text-[11.5px] font-semibold uppercase tracking-wide text-ink-faint">
              Your groups
            </p>
          </div>
          <div className="divide-y divide-line">
            {groups.map((g) => {
              const last = state.chatMessages
                .filter((m) => m.groupId === g.id)
                .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
              const sender = last ? person(last.senderId) : undefined;
              return (
                <button
                  key={g.id}
                  onClick={() => {
                    setSelected(g.id);
                    setChatRead(g.id);
                  }}
                  className={cn(
                    "flex w-full gap-2.5 px-4 py-3 text-left transition-colors hover:bg-sunken/60",
                    selected === g.id && "bg-accent-soft/50",
                  )}
                >
                  <span
                    className={cn(
                      "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg",
                      g.isCourse
                        ? "border border-accent-border bg-accent-soft text-accent"
                        : "border border-line bg-sunken text-ink-soft",
                    )}
                  >
                    {g.isCourse ? <Hash className="size-3.5" /> : <GraduationCap className="size-3.5" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-1.5">
                      <span className="truncate text-[13px] font-semibold text-ink">{g.name}</span>
                      {unread[g.id] ? <Badge variant="danger">{unread[g.id]}</Badge> : null}
                    </span>
                    {last ? (
                      <span className="mt-0.5 block truncate text-[11.5px] text-ink-faint">
                        {sender?.name.split(" ")[0]}: {last.body}
                      </span>
                    ) : (
                      <span className="mt-0.5 block text-[11.5px] text-ink-faint">
                        {g.subtitle}
                      </span>
                    )}
                    {last ? (
                      <span className="text-[10.5px] text-ink-faint/70">
                        {timeAgo(last.createdAt, now)}
                      </span>
                    ) : null}
                  </span>
                </button>
              );
            })}
          </div>
        </Card>

        {/* ---- Chat pane ---- */}
        {active ? (
          <div className={cn("min-h-[64vh] lg:min-h-[70vh]")}>
            <button
              onClick={() => setSelected(null)}
              className="mb-2 inline-flex items-center gap-1 text-[12px] font-medium text-ink-faint hover:text-accent lg:hidden"
            >
              <ArrowLeft className="size-3.5" /> All groups
            </button>
            <GroupChat
              groupId={active.id}
              groupName={active.name}
              courseTitle={active.isCourse ? course(active.id)?.title : undefined}
              timeNow={now}
            />
          </div>
        ) : (
          <div className="flex items-center justify-center rounded-3xl border border-dashed border-line-strong p-10 text-ink-faint">
            <MessagesSquare className="mr-2 size-5" /> Pick a conversation
          </div>
        )}
      </div>
    </div>
  );
}
