"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  Announcement,
  Assignment,
  AssignmentProgress,
  AssignmentStatus,
  AttendanceSession,
  ChatMessage,
  Course,
  CourseMaterial,
  DiscussionPost,
  FeatureInterest,
  FeedbackResponse,
  FreshSetup,
  LibraryItem,
  MeetingRequest,
  Notification,
  Person,
  Poll,
  PollVote,
  Project,
  ProjectComment,
  Question,
  QuestionVote,
  Role,
  StudentFlag,
  StudyTask,
  TimetableSlot,
} from "./types";
import * as seed from "./seed";
import { resolveSeedDate, todayISO } from "./utils";
import { deleteFile, clearAllFiles } from "./filestore";
import { snapshotKey, upsertProfile } from "./profiles";

/* ------------------------------------------------------------------ */
/* State shape                                                         */
/* ------------------------------------------------------------------ */

interface AgoraState {
  version: number;
  persona: seed.Persona;
  /** first-run wizard completed? Old saves (pre-login) read as false. */
  onboarded: boolean;
  /** the visitor-built student identity for the "myself" persona (id: stu_me). */
  customProfile?: Person;
  /** the visitor-built lecturer identity for the "myself_lecturer" persona (id: lec_me). */
  customLecturer?: Person;
  /** courses the custom lecturer teaches (course ids). */
  teaching: string[];
  /** access code linking this browser state to the login page. */
  accessCode?: string;
  extraEnrollments: { studentId: string; courseId: string }[];
  courseOverrides: Record<string, Partial<Course>>;
  materials: CourseMaterial[];
  announcements: Announcement[];
  assignments: Assignment[];
  assignmentStatuses: AssignmentStatus[];
  attendanceSessions: AttendanceSession[];
  questions: Question[];
  questionVotes: QuestionVote[];
  polls: Poll[];
  pollVotes: PollVote[];
  projects: Project[];
  meetingRequests: MeetingRequest[];
  flags: StudentFlag[];
  chatMessages: ChatMessage[];
  chatRead: Record<string, string>;
  library: LibraryItem[];
  timetable: TimetableSlot[];
  studyTasks: StudyTask[];
  feedback: FeedbackResponse[];
  discussionPosts: DiscussionPost[];
  notifications: Notification[];
  featureInterest: FeatureInterest[];
  aiDisabled: string[];
}

const VERSION = 1;
const STORAGE_KEY = "agora-demo-state-v1";

function seedState(): AgoraState {
  // Deterministic: relative dates stay as "day+N" placeholders here so the
  // prerender never evaluates the current time. The client hydration effect
  // resolves them via resolveStateDates().
  return {
    version: VERSION,
    persona: "student",
    onboarded: false,
    teaching: [],
    extraEnrollments: [],
    courseOverrides: {},
    materials: seed.materials.map((m) => ({ ...m })),
    announcements: seed.announcementsSeed.map((a) => ({ ...a })),
    assignments: seed.assignments.map((a) => ({ ...a })),
    assignmentStatuses: seed.assignmentStatusesSeed.map((s) => ({ ...s })),
    attendanceSessions: seed.attendanceSeed.map((s) => ({
      ...s,
      presentIds: [...s.presentIds],
    })),
    questions: seed.questionsSeed.map((q) => ({
      ...q,
      answers: q.answers.map((a) => ({ ...a })),
    })),
    questionVotes: [],
    polls: seed.pollsSeed.map((p) => ({
      ...p,
      voterIds: [...p.voterIds],
      options: p.options.map((o) => ({ ...o, votes: o.votes })),
    })),
    pollVotes: [],
    projects: seed.projectsSeed.map((p) => ({
      ...p,
      comments: p.comments.map((c) => ({ ...c })),
      memberIds: [...p.memberIds],
      files: [...p.files],
    })),
    meetingRequests: seed.meetingRequestsSeed.map((m) => ({ ...m })),
    flags: seed.flagsSeed.map((f) => ({ ...f })),
    chatMessages: seed.chatMessagesSeed.map((c) => ({ ...c })),
    chatRead: {},
    library: seed.librarySeed.map((l) => ({
      ...l,
      tags: [...l.tags],
      addedAt: "day-3",
    })),
    timetable: seed.timetableSlots.map((t) => ({ ...t })),
    studyTasks: seed.studyTasksSeed.map((t) => ({ ...t })),
    feedback: seed.feedbackSeed.map((f) => ({ ...f })),
    discussionPosts: seed.discussionSeed.map((d) => ({ ...d })),
    notifications: seed.notificationsSeed.map((n) => ({ ...n })),
    featureInterest: [],
    aiDisabled: [],
  };
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

export function groupIsCourse(groupId: string): boolean {
  return seed.courses.some((c: Course) => c.id === groupId);
}

/** Turn any "day+N" seed placeholders into absolute ISO dates. */
function resolveStateDates(s: AgoraState): AgoraState {
  const r = resolveSeedDate;
  return {
    ...s,
    announcements: s.announcements.map((a) => ({ ...a, createdAt: r(a.createdAt) })),
    assignments: s.assignments.map((a) => ({
      ...a,
      deadline: r(a.deadline),
      createdAt: r(a.createdAt),
    })),
    assignmentStatuses: s.assignmentStatuses.map((x) => ({ ...x, updatedAt: r(x.updatedAt) })),
    attendanceSessions: s.attendanceSessions.map((x) => ({ ...x, date: r(x.date) })),
    questions: s.questions.map((q) => ({
      ...q,
      createdAt: r(q.createdAt),
      answers: q.answers.map((a) => ({ ...a, createdAt: r(a.createdAt) })),
    })),
    polls: s.polls.map((p) => ({ ...p, createdAt: r(p.createdAt) })),
    projects: s.projects.map((p) => ({
      ...p,
      comments: p.comments.map((c) => ({ ...c, createdAt: r(c.createdAt) })),
    })),
    meetingRequests: s.meetingRequests.map((m) => ({ ...m, createdAt: r(m.createdAt) })),
    flags: s.flags.map((f) => ({ ...f, createdAt: r(f.createdAt) })),
    library: s.library.map((l) => ({ ...l, addedAt: r(l.addedAt) })),
    chatMessages: s.chatMessages.map((m) => ({ ...m, createdAt: r(m.createdAt) })),
    studyTasks: s.studyTasks.map((t) => ({ ...t, due: r(t.due) })),
    feedback: s.feedback.map((f) => ({ ...f, createdAt: r(f.createdAt) })),
    discussionPosts: s.discussionPosts.map((d) => ({ ...d, createdAt: r(d.createdAt) })),
    notifications: s.notifications.map((n) => ({ ...n, createdAt: r(n.createdAt) })),
  };
}

/* ------------------------------------------------------------------ */
/* Store interface                                                     */
/* ------------------------------------------------------------------ */

interface AgoraStore {
  hydrated: boolean;
  state: AgoraState;
  /** ms since epoch; 0 before client hydration. Use for all relative-time rendering. */
  now: number;

  persona: seed.Persona;
  role: Role;
  viewer: Person;

  courses: Course[];
  people: Person[];
  person(id: string): Person | undefined;
  course(id: string): Course | undefined;

  setPersona(p: seed.Persona): void;
  resetDemo(): void;
  /** First-run wizard: build the visitor's own student identity. */
  completeOnboarding(f: FreshSetup, accessCode: string): void;
  /** Let a visitor skip straight to the sample students. */
  skipOnboarding(): void;
  /** Restore a saved profile by its access code. */
  signInWithCode(code: string): "ok" | "not_found";
  enrolledCoursesOf(studentId: string): Course[];
  lecturesCoursesOf(lecturerId: string): Course[];
  isViewerLinked(courseId: string): boolean;

  addAnnouncement(a: Omit<Announcement, "id" | "createdAt">): void;
  addAssignment(a: Omit<Assignment, "id" | "createdAt">): void;
  setProgress(assignmentId: string, studentId: string, progress: AssignmentProgress): void;
  addFeedback(assignmentId: string, studentId: string, feedback: string): void;
  addMaterial(m: Omit<CourseMaterial, "id" | "addedAt">): void;
  /** Remove a material added in the demo (uploads). Also clears its stored file. */
  removeMaterial(materialId: string): void;
  updateCourse(courseId: string, patch: Partial<Pick<Course, "title" | "description">>): void;

  upvoteQuestion(questionId: string, voterId: string): void;
  askQuestion(courseId: string, body: string): string;
  answerQuestion(questionId: string, body: string, verified: boolean): void;
  resolveQuestion(questionId: string): void;
  toggleAI(courseId: string): void;

  votePoll(pollId: string, optionId: string, voterId: string): void;
  openPoll(pollId: string): void;
  closePoll(pollId: string): void;
  createPoll(p: { courseId: string; topic: string; question: string; options: string[] }): void;

  addProjectComment(projectId: string, authorId: string, body: string): void;
  updateProjectStatus(projectId: string, status: Project["status"]): void;

  addStudyTask(t: Omit<StudyTask, "id">): void;
  toggleStudyTask(id: string): void;

  sendMeeting(r: Omit<MeetingRequest, "id" | "status" | "createdAt">): void;
  reviewMeeting(id: string, decision: "accepted" | "declined"): void;

  addFlag(f: Omit<StudentFlag, "id" | "status" | "createdAt">): void;
  myLastFlag(studentId: string, courseId: string): number | null;
  addressFlag(id: string, note: string): void;

  addLibraryItem(item: Omit<LibraryItem, "id" | "addedAt">): void;
  removeLibraryItem(id: string): void;
  setChatRead(groupId: string): void;
  sendChat(groupId: string, body: string): void;

  addSlot(slot: Omit<TimetableSlot, "id">, replaceId?: string): void;
  updateSlot(id: string, patch: Partial<Omit<TimetableSlot, "id">>): void;
  removeSlot(id: string): void;

  submitFeedback(f: Omit<FeedbackResponse, "id" | "createdAt">): void;
  recordFeatureInterest(feature: string): void;
  joinCourse(code: string): "ok" | "unknown" | "already";

  checkAttendance(
    sessionId: string,
    studentId: string,
    meta?: { name: string; matric?: string },
  ): boolean;
  /** Add many verified students in one state update and one notification. */
  checkAttendanceMany(
    sessionId: string,
    entries: { studentId: string; meta?: { name: string; matric?: string } }[],
  ): number;
  openAttendance(courseId: string, date: string): string;
  closeAttendance(id: string): void;

  postDiscussion(post: Omit<DiscussionPost, "id" | "createdAt">): void;

  notify(n: Omit<Notification, "id" | "createdAt" | "read">): void;
  markNotificationRead(id: string): void;
  markAllNotificationsRead(): void;
}

const Ctx = createContext<AgoraStore | null>(null);

export function useAgora(): AgoraStore {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useAgora must be used within <AgoraProvider>");
  return ctx;
}

/* ------------------------------------------------------------------ */
/* Provider                                                            */
/* ------------------------------------------------------------------ */

export function AgoraProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AgoraState>(seedState);
  const [nowMs, setNowState] = useState(0);
  const [hydrated, setHydrated] = useState(false);
  const hydratedRef = useRef(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      let restored = false;
      if (raw) {
        const parsed = JSON.parse(raw) as AgoraState;
        if (parsed && parsed.version === VERSION && Array.isArray(parsed.assignments)) {
          // Standard localStorage hydration: read-once on mount.
          // This intentional synchronization restores persisted demo state before first paint.
          // eslint-disable-next-line react-hooks/set-state-in-effect
          setState(resolveStateDates({ ...seedState(), ...parsed }));
          restored = true;
        }
      }
      if (!restored) {
        setState(resolveStateDates(seedState()));
      }
    } catch {
      // corrupted storage — fresh seed
      setState(resolveStateDates(seedState()));
    }
    hydratedRef.current = true;
    setHydrated(true);
  }, []);

  // A store-owned clock: relative times read this instead of Date.now()
  // during render, keeping prerenders deterministic.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNowState(Date.now());
    const t = setInterval(() => setNowState(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!hydrated || !hydratedRef.current) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      // Auto-save the signed-in person's snapshot for the login page,
      // keyed by their access code — "your schedule comes back with you".
      if (
        state.onboarded &&
        state.accessCode &&
        (state.persona === "myself" && state.customProfile
          ? true
          : state.persona === "myself_lecturer" && state.customLecturer
            ? true
            : false)
      ) {
        const who = state.customProfile ?? state.customLecturer;
        if (who) {
          window.localStorage.setItem(snapshotKey(state.accessCode), JSON.stringify(state));
          upsertProfile({
            code: state.accessCode,
            name: who.name,
            matric: who.matric ?? "",
            level: who.role === "student" ? (who.level ?? "") : who.title ?? "Lecturer",
            savedAt: new Date().toISOString(),
          });
        }
      }
    } catch {
      // storage unavailable — demo continues in memory
    }
  }, [state, hydrated]);

  const resetDemo = useCallback(() => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    void clearAllFiles();
    setState(seedState());
  }, []);

  const person = useCallback(
    (id: string) =>
      seed.people.find((p) => p.id === id) ??
      (state.customProfile?.id === id
        ? state.customProfile
        : state.customLecturer?.id === id
          ? state.customLecturer
          : undefined),
    [state.customProfile, state.customLecturer],
  );
  const course = useCallback(
    (id: string) => seed.courses.find((c: Course) => c.id === id) as Course | undefined,
    [],
  );

  const people = useMemo<Person[]>(() => {
    const extra: Person[] = [state.customProfile, state.customLecturer].filter(
      (p): p is Person => Boolean(p),
    );
    return extra.length ? [...seed.people, ...extra] : seed.people;
  }, [state.customProfile, state.customLecturer]);

  const courses = useMemo<Course[]>(() => {
    return (seed.courses as unknown as Course[]).map((c) => ({
      ...state.courseOverrides[c.id],
      ...c,
    }));
  }, [state.courseOverrides]);

  const viewerId = seed.PERSONAS[state.persona];
  const viewer = useMemo(() => {
    if (state.persona === "myself" && state.customProfile) return state.customProfile;
    if (state.persona === "myself_lecturer" && state.customLecturer) return state.customLecturer;
    // Demo fallback: a "myself" identity that never finished onboarding should
    // still land on a real student/lecturer record, not whichever person is first.
    if (state.persona === "myself_lecturer") {
      return (
        seed.people.find((p) => p.id === seed.PERSONAS.lecturer) ??
        seed.people.find((p) => p.role === "lecturer") ??
        seed.people[0]
      );
    }
    return seed.people.find((p) => p.id === viewerId) ?? state.customProfile ?? seed.people[0];
  }, [viewerId, state.persona, state.customProfile, state.customLecturer]);

  const store: AgoraStore = useMemo(() => {
    const uid = () => Math.random().toString(36).slice(2, 10);
    const now = () => new Date().toISOString();

    const notify = (n: Omit<Notification, "id" | "createdAt" | "read">) => {
      setState((s) => ({
        ...s,
        notifications: [
          { ...n, id: `nf_${uid()}`, createdAt: now(), read: false },
          ...s.notifications,
        ],
      }));
    };

    const displayName = (id: string) => person(id)?.name ?? "Someone";

    return {
      hydrated,
      state,
      now: nowMs,
      persona: state.persona,
      viewer,
      role: viewer.role,
      courses,
      people,
      person,
      course,
      setPersona: (p) => setState((s) => ({ ...s, persona: p })),
      resetDemo,
      completeOnboarding: (f, code) =>
        setState((s) => {
          if (f.role === "lecturer") {
            const me: Person = {
              id: seed.PERSONAS.myself_lecturer,
              name: f.name,
              role: "lecturer",
              title: f.title || "Lecturer",
              deptId: f.deptId,
            };
            return {
              ...s,
              onboarded: true,
              persona: "myself_lecturer" as const,
              customLecturer: me,
              accessCode: code,
              teaching: f.courseIds,
              // their class schedule keeps only slotted courses they teach
              timetable: s.timetable.filter((t) => f.courseIds.includes(t.courseId)),
            };
          }
          const me: Person = {
            id: seed.PERSONAS.myself,
            name: f.name,
            role: "student",
            matric: f.matric?.trim() || undefined,
            level: f.level,
            deptId: f.deptId,
          };
          const myId = me.id;
          return {
            ...s,
            onboarded: true,
            persona: "myself" as const,
            customProfile: me,
            accessCode: code,
            extraEnrollments: [
              ...s.extraEnrollments.filter((e) => e.studentId !== myId),
              ...f.courseIds.map((courseId) => ({ studentId: myId, courseId })),
            ],
            // keep only the class schedule for courses they actually take
            timetable: s.timetable.filter((t) => f.courseIds.includes(t.courseId)),
            // a fresh identity starts with a clean personal library
            library: [],
          };
        }),
      skipOnboarding: () => setState((s) => ({ ...s, onboarded: true })),

      signInWithCode: (code) => {
        try {
          const raw = window.localStorage.getItem(snapshotKey(code));
          if (!raw) return "not_found";
          const parsed = JSON.parse(raw) as AgoraState;
          const valid =
            parsed &&
            parsed.version === VERSION &&
            Array.isArray(parsed.assignments) &&
            Boolean(parsed.customProfile || parsed.customLecturer);
          if (!valid) return "not_found";
          setState(resolveStateDates({ ...seedState(), ...parsed }));
          return "ok";
        } catch {
          return "not_found";
        }
      },

      enrolledCoursesOf: (studentId) =>
        courses.filter(
          (c) =>
            seed.enrollments.some((e) => e.studentId === studentId && e.courseId === c.id) ||
            state.extraEnrollments.some((e) => e.studentId === studentId && e.courseId === c.id),
        ),

      lecturesCoursesOf: (lecturerId) =>
        lecturerId === seed.PERSONAS.myself_lecturer
          ? courses.filter((c) => state.teaching.includes(c.id))
          : courses.filter((c) => c.lecturerId === lecturerId),

      isViewerLinked: (courseId) => {
        if (state.persona === "student" || state.persona === "rep" || state.persona === "myself") {
          return (
            seed.enrollments.some(
              (e) => e.studentId === viewerId && e.courseId === courseId,
            ) ||
            state.extraEnrollments.some(
              (e) => e.studentId === viewerId && e.courseId === courseId,
            )
          );
        }
        if (state.persona === "lecturer") {
          return seed.courses.some(
            (c: Course) => c.id === courseId && c.lecturerId === viewerId,
          );
        }
        if (state.persona === "myself_lecturer") {
          if (state.teaching.length) return state.teaching.includes(courseId);
          return seed.courses.some(
            (c: Course) => c.id === courseId && c.lecturerId === seed.PERSONAS.lecturer,
          );
        }
        // HOD sees everything in the department
        return seed.courses.some((c: Course) => c.id === courseId);
      },

      addAnnouncement: (a) => {
        setState((s) => ({
          ...s,
          announcements: [{ ...a, id: `ann_${uid()}`, createdAt: now() }, ...s.announcements],
        }));
        if (a.scope === "course" && a.courseId) {
          const c = seed.courses.find((x) => x.id === a.courseId);
          notify({
            userId: "*students*",
            courseId: a.courseId,
            type: "announcement",
            title: `New announcement in ${c?.code ?? a.courseId}`,
            body: a.title,
            href: `/courses/${a.courseId}`,
          });
        } else if (a.scope === "department") {
          notify({
            userId: "*everyone*",
            type: "department",
            title: "Department announcement",
            body: a.title,
            href: "/announcements",
          });
        }
      },

      addAssignment: (a) => {
        setState((s) => ({
          ...s,
          assignments: [{ ...a, id: `asg_${uid()}`, createdAt: now() }, ...s.assignments],
        }));
        const c = seed.courses.find((x) => x.id === a.courseId);
        notify({
          userId: "*students*",
          courseId: a.courseId,
          type: "assignment",
          title: `New assignment in ${c?.code ?? a.courseId}`,
          body: a.title,
          href: "/assignments",
        });
      },

      setProgress: (assignmentId, studentId, progress) => {
        setState((s) => {
          const key = `${assignmentId}:${studentId}`;
          const existing = s.assignmentStatuses.find((x) => x.key === key);
          const statuses = existing
            ? s.assignmentStatuses.map((x) =>
                x.key === key ? { ...x, progress, updatedAt: now() } : x,
              )
            : [
                { key, assignmentId, studentId, progress, updatedAt: now() } as AssignmentStatus,
                ...s.assignmentStatuses,
              ];
          return { ...s, assignmentStatuses: statuses };
        });
      },

      addFeedback: (assignmentId, studentId, feedback) => {
        setState((s) => ({
          ...s,
          assignmentStatuses: s.assignmentStatuses.map((x) =>
            x.assignmentId === assignmentId && x.studentId === studentId
              ? { ...x, feedback }
              : x,
          ),
        }));
        notify({
          userId: studentId,
          type: "feedback",
          title: "Lecturer feedback on your work",
          body: feedback,
          href: "/assignments",
        });
      },

      addMaterial: (m) => {
        setState((s) => ({
          ...s,
          materials: [{ ...m, id: `mat_${uid()}`, addedAt: todayISO() }, ...s.materials],
        }));
        const c = seed.courses.find((x) => x.id === m.courseId);
        notify({
          userId: "*students*",
          courseId: m.courseId,
          type: "material",
          title: `New material in ${c?.code ?? m.courseId}`,
          body: m.title,
          href: `/courses/${m.courseId}`,
        });
      },

      removeMaterial: (materialId) => {
        const target = state.materials.find((m) => m.id === materialId);
        if (target?.fileId) void deleteFile(target.fileId);
        setState((s) => ({
          ...s,
          library: s.library.filter((l) => l.fileId !== target?.fileId),
          materials: s.materials.filter((m) => m.id !== materialId),
        }));
      },

      updateCourse: (courseId, patch) => {
        setState((s) => ({
          ...s,
          courseOverrides: {
            ...s.courseOverrides,
            [courseId]: { ...s.courseOverrides[courseId], ...patch },
          },
        }));
      },

      upvoteQuestion: (questionId, voterId) => {
        setState((s) => {
          const key = `${questionId}:${voterId}`;
          const already = s.questionVotes.some((v) => v.key === key);
          if (already) {
            return {
              ...s,
              questionVotes: s.questionVotes.filter((v) => v.key !== key),
              questions: s.questions.map((q) =>
                q.id === questionId ? { ...q, upvotes: Math.max(0, q.upvotes - 1) } : q,
              ),
            };
          }
          return {
            ...s,
            questionVotes: [
              ...s.questionVotes,
              { key, questionId, voterId } as QuestionVote,
            ],
            questions: s.questions.map((q) =>
              q.id === questionId ? { ...q, upvotes: q.upvotes + 1 } : q,
            ),
          };
        });
      },

      askQuestion: (courseId, body) => {
        const id = `q_${uid()}`;
        setState((s) => ({
          ...s,
          questions: [
            {
              id,
              courseId,
              askedById: viewerId,
              body,
              createdAt: now(),
              upvotes: 0,
              status: "open",
              answers: [],
            },
            ...s.questions,
          ],
        }));
        const c = seed.courses.find((x) => x.id === courseId);
        notify({
          userId: "*lecturers*",
          courseId,
          type: "question",
          title: `New question in ${c?.code ?? courseId}`,
          body,
          href: "/questions",
        });
        return id;
      },

      answerQuestion: (questionId, body, verified) => {
        const q = state.questions.find((x) => x.id === questionId);
        setState((s) => ({
          ...s,
          questions: s.questions.map((x) =>
            x.id === questionId
              ? {
                  ...x,
                  status: "answered" as const,
                  answers: [
                    ...x.answers,
                    {
                      id: `qa_${uid()}`,
                      body,
                      answeredById: viewerId,
                      createdAt: now(),
                      verified,
                      source: "lecturer" as const,
                    },
                  ],
                }
              : x,
          ),
        }));
        if (q) {
          notify({
            userId: q.askedById,
            courseId: q.courseId,
            type: "question_answered",
            title: "Your question was answered",
            body: body.slice(0, 120),
            href: `/courses/${q.courseId}?tab=questions`,
          });
        }
      },

      resolveQuestion: (questionId) => {
        setState((s) => ({
          ...s,
          questions: s.questions.map((q) =>
            q.id === questionId ? { ...q, status: "resolved" as const } : q,
          ),
        }));
      },

      toggleAI: (courseId) => {
        setState((s) => ({
          ...s,
          aiDisabled: s.aiDisabled.includes(courseId)
            ? s.aiDisabled.filter((c) => c !== courseId)
            : [...s.aiDisabled, courseId],
        }));
      },

      votePoll: (pollId, optionId, voterId) => {
        setState((s) => {
          const key = `${pollId}:${voterId}`;
          if (s.pollVotes.some((v) => v.key === key)) return s;
          return {
            ...s,
            pollVotes: [...s.pollVotes, { key, pollId, optionId, voterId } as PollVote],
            polls: s.polls.map((p) =>
              p.id === pollId
                ? {
                    ...p,
                    options: p.options.map((o) =>
                      o.id === optionId ? { ...o, votes: o.votes + 1 } : o,
                    ),
                    voterIds: [...p.voterIds, voterId],
                  }
                : p,
            ),
          };
        });
      },

      openPoll: (pollId) =>
        setState((s) => ({
          ...s,
          polls: s.polls.map((p) => (p.id === pollId ? { ...p, status: "open" as const } : p)),
        })),

      closePoll: (pollId) =>
        setState((s) => ({
          ...s,
          polls: s.polls.map((p) => (p.id === pollId ? { ...p, status: "closed" as const } : p)),
        })),

      createPoll: ({ courseId, topic, question, options }) => {
        setState((s) => ({
          ...s,
          polls: [
            {
              id: `poll_${uid()}`,
              courseId,
              topic,
              question,
              options: options.map((t, i) => ({ id: `opt${i}`, text: t, votes: 0 })),
              status: "open" as const,
              createdById: viewerId,
              createdAt: now(),
              voterIds: [],
            },
            ...s.polls,
          ],
        }));
        const c = seed.courses.find((x) => x.id === courseId);
        notify({
          userId: "*students*",
          courseId,
          type: "poll",
          title: `Poll open in ${c?.code ?? courseId}`,
          body: question,
          href: `/courses/${courseId}`,
        });
      },

      addProjectComment: (projectId, authorId, body) => {
        const p = state.projects.find((x) => x.id === projectId);
        setState((s) => ({
          ...s,
          projects: s.projects.map((x) =>
            x.id === projectId
              ? {
                  ...x,
                  comments: [
                    ...x.comments,
                    { id: `pc_${uid()}`, authorId, body, createdAt: now() } as ProjectComment,
                  ],
                }
              : x,
          ),
        }));
        if (p) {
          const supervisorNotified = authorId !== p.supervisorId;
          if (supervisorNotified) {
            notify({
              userId: p.supervisorId,
              type: "project_comment",
              title: "New project note",
              body: body.slice(0, 120),
              href: "/projects",
            });
          } else {
            // supervisor commented — notify members
            p.memberIds
              .filter((m) => m !== "seed-others")
              .forEach((m) => {
                notify({
                  userId: m,
                  type: "project_comment",
                  title: "Supervisor commented on your project",
                  body: body.slice(0, 120),
                  href: "/projects",
                });
              });
          }
        }
      },

      updateProjectStatus: (projectId, status) =>
        setState((s) => ({
          ...s,
          projects: s.projects.map((p) => (p.id === projectId ? { ...p, status } : p)),
        })),

      addStudyTask: (t) =>
        setState((s) => ({ ...s, studyTasks: [{ ...t, id: `task_${uid()}` }, ...s.studyTasks] })),

      toggleStudyTask: (id) =>
        setState((s) => ({
          ...s,
          studyTasks: s.studyTasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
        })),

      sendMeeting: (r) => {
        setState((s) => ({
          ...s,
          meetingRequests: [
            { ...r, id: `mtg_${uid()}`, status: "pending" as const, createdAt: now() },
            ...s.meetingRequests,
          ],
        }));
        notify({
          userId: r.lecturerId,
          type: "meeting",
          title: "New meeting request",
          body: `${displayName(r.studentId)} requested ${r.preferredTime}.`,
          href: "/meetings",
        });
      },

      reviewMeeting: (id, decision) => {
        const m = state.meetingRequests.find((x) => x.id === id);
        setState((s) => ({
          ...s,
          meetingRequests: s.meetingRequests.map((x) =>
            x.id === id ? { ...x, status: decision } : x,
          ),
        }));
        if (m) {
          notify({
            userId: m.studentId,
            type: decision === "accepted" ? "meeting_accepted" : "meeting_declined",
            title:
              decision === "accepted" ? "Meeting request accepted" : "Meeting request declined",
            body: `${displayName(viewerId)} · ${m.preferredTime}`,
            href: "/messages",
          });
        }
      },

      addFlag: (f) =>
        setState((s) => ({
          ...s,
          flags: [
            { ...f, id: `flag_${uid()}`, status: "open" as const, createdAt: now() },
            ...s.flags,
          ],
        })),

      myLastFlag: (studentId, courseId) => {
        const mine = state.flags
          .filter((f) => f.studentId === studentId && f.courseId === courseId)
          .map((f) => new Date(f.createdAt).getTime());
        return mine.length ? Math.max(...mine) : null;
      },

      addressFlag: (id, note) => {
        const f0 = state.flags.find((x) => x.id === id);
        setState((s) => ({
          ...s,
          flags: s.flags.map((f) =>
            f.id === id ? { ...f, status: "addressed" as const, addressedNote: note } : f,
          ),
        }));
        if (f0) {
          notify({
            userId: f0.studentId,
            type: "flag_addressed",
            title: "Your flag was addressed",
            body: note || "Your lecturer marked your report as addressed.",
            href: `/courses/${f0.courseId}`,
          });
        }
      },

      addLibraryItem: (item) => {
        setState((s) => ({
          ...s,
          library: [{ ...item, id: `lib_${uid()}`, addedAt: now() }, ...s.library],
        }));
      },

      removeLibraryItem: (id) =>
        setState((s) => ({ ...s, library: s.library.filter((l) => l.id !== id) })),

      setChatRead: (groupId) =>
        setState((s) => ({ ...s, chatRead: { ...s.chatRead, [groupId]: now() } })),

      sendChat: (groupId, body) => {
        setState((s) => ({
          ...s,
          chatMessages: [
            ...s.chatMessages,
            { id: `cm_${uid()}`, groupId, senderId: viewerId, body, createdAt: now() },
          ],
        }));
        if (groupIsCourse(groupId)) {
          const isStaff =
            state.persona === "lecturer" ||
            state.persona === "hod" ||
            state.persona === "myself_lecturer";
          if (isStaff) {
            notify({
              userId: "*students*",
              courseId: groupId,
              type: "chat",
              title: "New message in your course group",
              body: body.slice(0, 110),
              href: `/messages?group=${groupId}`,
            });
          } else {
            const c = seed.courses.find((x) => x.id === groupId);
            if (c)
              notify({
                userId: c.lecturerId,
                courseId: groupId,
                type: "chat",
                title: "New question in course group",
                body: body.slice(0, 110),
                href: `/messages?group=${groupId}`,
              });
          }
        } else {
          // department channel — everyone gets it
          notify({
            userId: "*everyone-in-dept*",
            type: "chat",
            title: "New message in the 200-Level channel",
            body: body.slice(0, 110),
            href: "/messages?group=dept-mee-200l",
          });
        }
      },

      addSlot: (slot, replaceId) =>
        setState((s) => ({
          ...s,
          timetable: [
            ...(replaceId ? s.timetable.filter((t) => t.id !== replaceId) : s.timetable),
            { ...slot, id: `tt_${uid()}` },
          ],
        })),

      updateSlot: (id, patch) =>
        setState((s) => ({
          ...s,
          timetable: s.timetable.map((t) => (t.id === id ? { ...t, ...patch } : t)),
        })),

      removeSlot: (id) =>
        setState((s) => ({ ...s, timetable: s.timetable.filter((t) => t.id !== id) })),

      submitFeedback: (f) =>
        setState((s) => ({
          ...s,
          feedback: [{ ...f, id: `fb_${uid()}`, createdAt: now() }, ...s.feedback],
        })),

      recordFeatureInterest: (feature) =>
        setState((s) => ({
          ...s,
          featureInterest: [
            ...s.featureInterest,
            { id: `fi_${uid()}`, feature, clickedAt: now() },
          ],
        })),

      joinCourse: (code) => {
        const target = seed.classJoinCodes[code.trim().toUpperCase()];
        if (!target) return "unknown";
        const already =
          seed.enrollments.some((e) => e.studentId === viewerId && e.courseId === target) ||
          state.extraEnrollments.some(
            (e) => e.studentId === viewerId && e.courseId === target,
          );
        if (already) return "already";
        setState((s) => ({
          ...s,
          extraEnrollments: [...s.extraEnrollments, { studentId: viewerId, courseId: target }],
        }));
        return "ok";
      },

      checkAttendance: (sessionId, studentId, meta) => {
        const session = state.attendanceSessions.find((s) => s.id === sessionId);
        if (!session || session.status !== "open" || session.presentIds.includes(studentId)) {
          return false;
        }
        setState((s) => ({
          ...s,
          attendanceSessions: s.attendanceSessions.map((x) =>
            x.id === sessionId
              ? {
                  ...x,
                  presentIds: x.presentIds.includes(studentId)
                    ? x.presentIds
                    : [...x.presentIds, studentId],
                  presentMeta: meta
                    ? { ...x.presentMeta, [studentId]: meta }
                    : x.presentMeta,
                }
              : x,
          ),
        }));
        const c = seed.courses.find((x) => x.id === session.courseId);
        notify({
          userId: "*lecturers*",
          courseId: session.courseId,
          type: "checkin",
          title: `${meta?.name ?? person(studentId)?.name ?? "A student"} checked in - ${c?.code ?? session.courseId}`,
          body: `Live session: ${session.presentIds.length + 1} present so far.`,
          href: "/attendance",
        });
        return true;
      },

      checkAttendanceMany: (sessionId, entries) => {
        const session = state.attendanceSessions.find((s) => s.id === sessionId);
        if (!session || session.status !== "open") return 0;
        const present = new Set(session.presentIds);
        const meta = { ...session.presentMeta };
        let added = 0;
        for (const entry of entries) {
          if (present.has(entry.studentId)) continue;
          present.add(entry.studentId);
          added += 1;
          if (entry.meta) meta[entry.studentId] = entry.meta;
        }
        if (added === 0) return 0;
        setState((s) => ({
          ...s,
          attendanceSessions: s.attendanceSessions.map((x) =>
            x.id === sessionId
              ? {
                  ...x,
                  presentIds: [...present],
                  presentMeta: meta,
                }
              : x,
          ),
        }));
        const c = seed.courses.find((x) => x.id === session.courseId);
        notify({
          userId: "*lecturers*",
          courseId: session.courseId,
          type: "checkin",
          title: `${added} student${added === 1 ? "" : "s"} checked in - ${c?.code ?? session.courseId}`,
          body: `Live session: ${present.size} present so far.`,
          href: "/attendance",
        });
        return added;
      },

      openAttendance: (courseId, date) => {
        const id = `att_${uid()}`;
        setState((s) => ({
          ...s,
          attendanceSessions: [
            {
              id,
              courseId,
              date,
              status: "open" as const,
              presentIds: [],
              expiryMinutes: 10,
              openedAt: now(),
            },
            ...s.attendanceSessions,
          ],
        }));
        const c = seed.courses.find((x) => x.id === courseId);
        notify({
          userId: "*students*",
          courseId,
          type: "attendance",
          title: `Check-in open for ${c?.code ?? courseId}`,
          body: "Join the live session with the room code and the fixed 6-digit code.",
          href: "/locator",
        });
        return id;
      },

      closeAttendance: (id) =>
        setState((s) => ({
          ...s,
          attendanceSessions: s.attendanceSessions.map((x) =>
            x.id === id ? { ...x, status: "closed" as const } : x,
          ),
        })),

      postDiscussion: (post) =>
        setState((s) => ({
          ...s,
          discussionPosts: [
            { ...post, id: `dp_${uid()}`, createdAt: now() },
            ...s.discussionPosts,
          ],
        })),

      notify,
      markNotificationRead: (id) =>
        setState((s) => ({
          ...s,
          notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
        })),

      markAllNotificationsRead: () =>
        setState((s) => ({
          ...s,
          notifications: s.notifications.map((n) =>
            isForViewer(s, viewerId, n) ? { ...n, read: true } : n,
          ),
        })),
    } satisfies AgoraStore;
  }, [state, hydrated, viewer, viewerId, courses, people, person, course, resetDemo, nowMs]);

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

/* ------------------------------------------------------------------ */
/* Notification targeting                                              */
/* ------------------------------------------------------------------ */

export function isForViewer(s: AgoraState, viewerId: string, n: Notification): boolean {
  if (n.userId === viewerId) return true;
  if (n.userId === "*everyone*" || n.userId === "*everyone-in-dept*") return true;
  if (n.userId === "*students*") {
    if (s.persona !== "student" && s.persona !== "rep" && s.persona !== "myself") return false;
    if (!n.courseId) return true;
    return (
      seed.enrollments.some((e) => e.studentId === viewerId && e.courseId === n.courseId) ||
      s.extraEnrollments.some((e) => e.studentId === viewerId && e.courseId === n.courseId)
    );
  }
  if (n.userId === "*lecturers*") {
    if (s.persona !== "lecturer" && s.persona !== "hod" && s.persona !== "myself_lecturer") {
      return false;
    }
    if (!n.courseId) return true;
    if (s.persona === "hod") return true;
    const c = seed.courses.find((x) => x.id === n.courseId);
    return c?.lecturerId === viewerId || s.teaching.includes(n.courseId);
  }
  return false;
}
