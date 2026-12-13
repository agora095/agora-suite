// Agora demo data models
// All data is fictional demo data for the University of Maritime Studies.

export type Role = "student" | "lecturer" | "hod";

export interface Institution {
  id: string;
  name: string;
  shortName: string;
  city: string;
}

export interface Department {
  id: string;
  name: string;
  code: string;
  school: string;
}

export interface Person {
  id: string;
  name: string;
  role: Role;
  title?: string; // e.g. "Dr.", "Prof.", "Engr."
  /** students only */
  matric?: string;
  level?: string;
  deptId?: string;
}

/** Details a visitor enters on the first-run onboarding wizard. */
export interface FreshSetup {
  role: "student" | "lecturer";
  name: string;
  /** students only */
  matric?: string;
  level?: string;
  title?: string;
  deptId?: string;
  /** students only — type-specific fields */
  student_type?: "undergraduate" | "postgraduate" | "phd";
  faculty?: string;
  department?: string;
  programme?: string;
  mode?: "full-time" | "part-time";
  current_semester?: number;
  cgpa?: string;
  research_area?: string;
  supervisor_id?: string;
  co_supervisor_id?: string;
  year_of_study?: number;
  courseIds: string[];
}

export interface Course {
  id: string;
  code: string;
  title: string;
  lecturerId: string;
  deptId: string;
  credits: number;
  description: string;
  session: string;
  semester: string;
  enrolledCount: number;
  /** current viewer is the course representative */
  repId?: string;
}

export type MaterialCategory =
  | "Lecture Notes"
  | "Slides"
  | "Past Paper"
  | "Reading List"
  | "Link"
  | "Course Info";

export interface CourseMaterial {
  id: string;
  courseId: string;
  title: string;
  category: MaterialCategory;
  description?: string;
  addedById: string;
  addedAt: string; // ISO date
  /** Seed pages used by the in-app document preview */
  previewPages?: string[];
  isLink?: boolean;
  url?: string;
  /** uploaded in-demo: resolves to a blob preview in the file store */
  fileId?: string;
  fileName?: string;
  mimeType?: string;
}

export interface Announcement {
  id: string;
  scope: "course" | "department";
  courseId?: string; // when scope === "course"
  authorId: string;
  title: string;
  body: string;
  createdAt: string;
  importance: "normal" | "important";
}

export interface DiscussionPost {
  id: string;
  courseId: string;
  authorId: string;
  body: string;
  createdAt: string;
  parentId?: string;
  pinned?: boolean;
}

export interface Assignment {
  id: string;
  courseId: string;
  title: string;
  instructions: string;
  deadline: string;
  createdById: string;
  createdAt: string;
}

export type AssignmentProgress = "not_started" | "in_progress" | "almost_done" | "done";

export const PROGRESS_STEPS: AssignmentProgress[] = [
  "not_started",
  "in_progress",
  "almost_done",
  "done",
];

export interface AssignmentStatus {
  /** key: `${assignmentId}:${studentId}` */
  key: string;
  assignmentId: string;
  studentId: string;
  progress: AssignmentProgress;
  feedback?: string;
  updatedAt: string;
}

export interface TimetableSlot {
  id: string;
  courseId: string;
  day: 1 | 2 | 3 | 4 | 5; // Mon..Fri
  start: string; // "09:00"
  end: string;
  venue: string;
}

export interface AttendanceSession {
  id: string;
  courseId: string;
  date: string;
  status: "open" | "closed";
  presentIds: string[];
  expiryMinutes?: number;
  /** ISO timestamp captured when the lecturer opened check-in (new sessions only). */
  openedAt?: string;
  /**
   * Names captured from live ClassPulse check-ins. Remote students are not in
   * this browser's seed directory, so the register needs this to show them.
   */
  presentMeta?: Record<string, { name: string; matric?: string }>;
}

export interface QuestionVote {
  key: string; // `${questionId}:${voterId}`
  questionId: string;
  voterId: string;
}

export type QuestionStatus = "open" | "answered" | "resolved";

export interface Question {
  id: string;
  courseId: string;
  askedById: string;
  body: string;
  createdAt: string;
  upvotes: number;
  status: QuestionStatus;
  similarGroup?: string; // groups duplicates from seed
  answers: QuestionAnswer[];
}

export interface QuestionAnswer {
  id: string;
  body: string;
  answeredById: string;
  createdAt: string;
  verified: boolean;
  source: "lecturer" | "ai";
}

/** Seeded material-knowledge entries used by the simulated AI answer engine */
export interface KnowledgeEntry {
  id: string;
  courseId: string;
  sourceTitle: string; // e.g. "Lecture Notes 4 — Second-Law Concepts"
  sourceType: MaterialCategory;
  page?: number;
  keywords: string[];
  answer: string;
}

export interface PollOption {
  id: string;
  text: string;
  votes: number;
}

export interface Poll {
  id: string;
  courseId: string;
  topic: string;
  question: string;
  options: PollOption[];
  status: "open" | "closed";
  createdById: string;
  createdAt: string;
  voterIds: string[]; // simulated voter roster for seeded tallies
}

export interface PollVote {
  key: string; // `${pollId}:${voterId}`
  pollId: string;
  optionId: string;
  voterId: string;
}

export interface Project {
  id: string;
  courseId?: string;
  title: string;
  description: string;
  supervisorId: string;
  memberIds: string[];
  status: "planning" | "in_progress" | "review" | "submitted";
  progressNote?: string;
  files: { name: string; kind: string }[];
  comments: ProjectComment[];
}

export interface ProjectComment {
  id: string;
  authorId: string;
  body: string;
  createdAt: string;
}

export interface MeetingRequest {
  id: string;
  studentId: string;
  lecturerId: string;
  courseId?: string;
  reason: string;
  preferredTime: string;
  status: "pending" | "accepted" | "declined";
  createdAt: string;
}

export interface StudentFlag {
  id: string;
  studentId: string;
  courseId: string;
  category: "topic_difficulty" | "missing_materials" | "assignment_clarification" | "activity_issue";
  note?: string;
  status: "open" | "addressed";
  createdAt: string;
  addressedNote?: string;
}


export interface StudyTask {
  id: string;
  studentId: string;
  title: string;
  courseId?: string;
  due: string;
  done: boolean;
}

/** Personal library item — uploaded/attached study files (assignment section) */
export interface LibraryItem {
  id: string;
  title: string;
  fileName: string;
  size: number;
  kind: "pdf" | "note" | "past_paper" | "link";
  courseId?: string;
  /** points to a blob in the IndexedDB file store (upload kind) */
  fileId?: string;
  /** points to a seeded material with in-app text pages */
  materialRef?: string;
  tags: string[];
  addedAt: string;
}

/** Chat message inside a course or department-level group */
export interface ChatMessage {
  id: string;
  groupId: string; // courseId | "dept-mee-200l"
  senderId: string;
  body: string;
  createdAt: string;
}

export type GradeLetter = "A" | "B" | "C" | "D" | "E" | "F";

export const GRADE_POINTS: Record<GradeLetter, number> = {
  A: 5,
  B: 4,
  C: 3,
  D: 2,
  E: 1,
  F: 0,
};

/** Academic record for GPA computation */
export interface GradeRecord {
  id: string;
  studentId: string;
  /** completed past course, e.g. MEE 101 */
  code: string;
  title: string;
  credits: number;
  semester: string; // "2025/2026 · First" etc
  score: number; // 0-100
  grade: GradeLetter;
  /** study level the course was taken at, e.g. "100 Level" */
  level?: string;
  /** passed | failed | carryover (a failed course being retaken) */
  status?: "passed" | "failed" | "carryover";
  /** true when the course is a repeat of an earlier failed attempt */
  isRepeat?: boolean;
}

export interface FeedbackResponse {
  id: string;
  courseId: string;
  studentId: string;
  understanding: 1 | 2 | 3 | 4 | 5;
  pace: "too_slow" | "right" | "too_fast";
  clarify: string;
  createdAt: string;
}

export interface Notification {
  id: string;
  userId: string;
  type: string;
  title: string;
  body: string;
  href?: string;
  courseId?: string;
  read: boolean;
  createdAt: string;
  /** marks entries that came from seed vs demo actions */
  seeded?: boolean;
}

export interface FeatureInterest {
  id: string;
  feature: string;
  clickedAt: string;
}
