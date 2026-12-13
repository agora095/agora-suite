"use client";

import React from "react";
import { CalendarCheck, CalendarX2, Check, Hourglass, Users, X } from "lucide-react";
import { toast } from "sonner";
import { Ready } from "@/components/ready";
import { useAgora } from "@/lib/store";
import type { MeetingRequest } from "@/lib/types";
import { Badge, Button, Card, EmptyState, PageHeading } from "@/components/ui/core";
import { timeAgo } from "@/lib/utils";

export default function Page() {
  return (
    <Ready>
      <MeetingsView />
    </Ready>
  );
}

function MeetingsView() {
  const { viewer, state, person, reviewMeeting } = useAgora();

  const mine = React.useMemo(
    () => state.meetingRequests.filter((m) => m.lecturerId === viewer.id),
    [state.meetingRequests, viewer.id],
  );
  const pending = mine
    .filter((m) => m.status === "pending")
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  const decided = mine
    .filter((m) => m.status !== "pending")
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const isStaff = viewer.role === "lecturer" || state.persona === "myself_lecturer";

  if (!isStaff) {
    return (
      <div>
        <PageHeading
          title="Meeting requests"
          description="Students raise one-to-one meeting requests here; lecturers accept the slot or ask them to propose another time."
        />
        <Card className="p-5">
          <EmptyState
            className="border-0 bg-sunken/40"
            icon={Users}
            title="A staff workspace"
            description="Switch to a lecturer role from the profile menu to manage meeting requests as staff do."
          />
        </Card>
      </div>
    );
  }

  return (
    <div>
      <PageHeading
        title="Meeting requests"
        description="(Student → staff) one-to-one requests across your courses. Accept the proposed slot — the student is notified and the meeting lands on your schedule — or decline to ask for another time."
      />

      <section>
        <h2 className="mb-2.5 flex items-center gap-2 text-[13px] font-semibold uppercase tracking-wide text-ink-faint">
          <Hourglass className="size-3.5" /> Awaiting your response
        </h2>
        {pending.length === 0 ? (
          <Card className="p-5">
            <EmptyState
              className="border-0 bg-sunken/40"
              icon={Check}
              title="No pending requests"
              description="When a student asks for a one-to-one, their request queues right here."
            />
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-3">
            {pending.map((m) => (
              <MeetingCard
                key={m.id}
                m={m}
                actions={
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      onClick={() => {
                        reviewMeeting(m.id, "accepted");
                        toast.success("Meeting accepted", {
                          description: `${person(m.studentId)?.name ?? "The student"} has been notified of the slot.`,
                        });
                      }}
                    >
                      <Check className="size-3.5" /> Accept
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        reviewMeeting(m.id, "declined");
                        toast("Meeting declined", {
                          description: "The student is asked to propose another time.",
                        });
                      }}
                    >
                      <X className="size-3.5" /> Decline
                    </Button>
                  </div>
                }
              />
            ))}
          </div>
        )}
      </section>

      {decided.length > 0 ? (
        <section className="mt-6">
          <h2 className="mb-2.5 flex items-center gap-2 text-[13px] font-semibold uppercase tracking-wide text-ink-faint">
            <CalendarCheck className="size-3.5" /> Responded
          </h2>
          <div className="grid grid-cols-1 gap-3">
            {decided.map((m) => (
              <MeetingCard
                key={m.id}
                m={m}
                badge={
                  m.status === "accepted" ? (
                    <Badge variant="success">
                      <CalendarCheck className="size-3" /> accepted
                    </Badge>
                  ) : (
                    <Badge variant="neutral">
                      <CalendarX2 className="size-3" /> declined
                    </Badge>
                  )
                }
              />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

function MeetingCard({
  m,
  actions,
  badge,
}: {
  m: MeetingRequest;
  actions?: React.ReactNode;
  badge?: React.ReactNode;
}) {
  const { course, person, now } = useAgora();
  const c = m.courseId ? course(m.courseId) : undefined;

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[13.5px] font-semibold text-ink">
              {person(m.studentId)?.name ?? "A student"}
            </p>
            {badge ?? (
              <Badge variant="warn">
                <Hourglass className="size-3" /> pending
              </Badge>
            )}
          </div>
          <p className="mt-0.5 text-[11.5px] text-ink-faint">
            {c ? `${c.code} · ` : ""}
            prefers {m.preferredTime} · requested {timeAgo(m.createdAt, now)}
          </p>
        </div>
      </div>
      <p className="mt-2.5 text-[12.5px] leading-relaxed text-ink-soft">“{m.reason}”</p>
      {actions ? <div className="mt-3">{actions}</div> : null}
    </Card>
  );
}
