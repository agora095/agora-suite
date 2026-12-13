import type {
  Announcement,
  Assignment,
  AssignmentStatus,
  AttendanceSession,
  CourseMaterial,
  Department,
  DiscussionPost,
  FeedbackResponse,
  Institution,
  KnowledgeEntry,
  MeetingRequest,
  Notification,
  Person,
  Poll,
  Project,
  Question,
  StudentFlag,
  StudyTask,
  TimetableSlot,
} from "./types";

/* ------------------------------------------------------------------ */
/* Personas                                                            */
/* ------------------------------------------------------------------ */

export const PERSONAS = {
  student: "stu_cr7",
  rep: "stu_dp58",
  lecturer: "lec_amy",
  hod: "hod_prof",
  myself: "stu_me",
  myself_lecturer: "lec_me",
} as const;

export type Persona = keyof typeof PERSONAS;

export const institutions: Record<string, Institution> = {
  ums: {
    id: "ums",
    name: "University of Maritime Studies",
    shortName: "UMS",
    city: "Port Harcourt, Nigeria",
  },
};

export const departments: Record<string, Department> = {
  mee: {
    id: "mee",
    name: "Marine Engineering",
    code: "MEE",
    school: "School of Engineering",
  },
};

export const people: Person[] = [
  {
    id: "stu_cr7",
    name: "Chidera Okafor",
    role: "student",
    matric: "UMS/MEE/2024/0217",
    level: "200 Level",
    deptId: "mee",
  },
  {
    id: "stu_dp58",
    name: "David Peters",
    role: "student",
    matric: "UMS/MEE/2024/0324",
    level: "200 Level",
    deptId: "mee",
  },
  {
    id: "stu_amaka",
    name: "Amaka Nwosu",
    role: "student",
    matric: "UMS/MEE/2024/0201",
    level: "200 Level",
    deptId: "mee",
  },
  {
    id: "stu_bola",
    name: "Bola Adeyemi",
    role: "student",
    matric: "UMS/MEE/2024/0202",
    level: "200 Level",
    deptId: "mee",
  },
  {
    id: "stu_chidi",
    name: "Chidi Nnamdi",
    role: "student",
    matric: "UMS/MEE/2024/0203",
    level: "200 Level",
    deptId: "mee",
  },
  {
    id: "stu_dorcas",
    name: "Dorcas Adeleke",
    role: "student",
    matric: "UMS/MEE/2024/0204",
    level: "200 Level",
    deptId: "mee",
  },
  {
    id: "stu_emeka",
    name: "Emeka Obi",
    role: "student",
    matric: "UMS/MEE/2024/0205",
    level: "200 Level",
    deptId: "mee",
  },
  {
    id: "stu_fatima",
    name: "Fatima Bello",
    role: "student",
    matric: "UMS/MEE/2024/0206",
    level: "200 Level",
    deptId: "mee",
  },
  {
    id: "stu_gabriel",
    name: "Gabriel Etim",
    role: "student",
    matric: "UMS/MEE/2024/0207",
    level: "200 Level",
    deptId: "mee",
  },
  {
    id: "stu_hauwa",
    name: "Hauwa Sani",
    role: "student",
    matric: "UMS/MEE/2024/0208",
    level: "200 Level",
    deptId: "mee",
  },
  {
    id: "stu_ibrahim",
    name: "Ibrahim Musa",
    role: "student",
    matric: "UMS/MEE/2024/0209",
    level: "200 Level",
    deptId: "mee",
  },
  {
    id: "stu_jide",
    name: "Jide Olatunji",
    role: "student",
    matric: "UMS/MEE/2024/0210",
    level: "200 Level",
    deptId: "mee",
  },
  {
    id: "stu_kemi",
    name: "Kemi Adesanya",
    role: "student",
    matric: "UMS/MEE/2024/0211",
    level: "200 Level",
    deptId: "mee",
  },
  {
    id: "stu_lanre",
    name: "Lanre Ajayi",
    role: "student",
    matric: "UMS/MEE/2024/0212",
    level: "200 Level",
    deptId: "mee",
  },
  {
    id: "stu_moses",
    name: "Moses Akpan",
    role: "student",
    matric: "UMS/MEE/2024/0213",
    level: "200 Level",
    deptId: "mee",
  },
  {
    id: "stu_nkechi",
    name: "Nkechi Eze",
    role: "student",
    matric: "UMS/MEE/2024/0214",
    level: "200 Level",
    deptId: "mee",
  },
  {
    id: "stu_obinna",
    name: "Obinna Uche",
    role: "student",
    matric: "UMS/MEE/2024/0215",
    level: "200 Level",
    deptId: "mee",
  },
  {
    id: "stu_peace",
    name: "Peace Igbinedion",
    role: "student",
    matric: "UMS/MEE/2024/0216",
    level: "200 Level",
    deptId: "mee",
  },
  {
    id: "stu_qudus",
    name: "Qudus Lawal",
    role: "student",
    matric: "UMS/MEE/2024/0218",
    level: "200 Level",
    deptId: "mee",
  },
  {
    id: "stu_rukayat",
    name: "Rukayat Ogunleye",
    role: "student",
    matric: "UMS/MEE/2024/0219",
    level: "200 Level",
    deptId: "mee",
  },
  {
    id: "stu_seyi",
    name: "Seyi Ojo",
    role: "student",
    matric: "UMS/MEE/2024/0220",
    level: "200 Level",
    deptId: "mee",
  },
  {
    id: "stu_tari",
    name: "Tari Briggs",
    role: "student",
    matric: "UMS/MEE/2024/0221",
    level: "200 Level",
    deptId: "mee",
  },
  {
    id: "lec_amy",
    name: "Dr. Amina Yusuf",
    role: "lecturer",
    title: "Senior Lecturer",
    deptId: "mee",
  },
  {
    id: "lec_tunde",
    name: "Engr. Tunde Bakare",
    role: "lecturer",
    title: "Lecturer I",
    deptId: "mee",
  },
  {
    id: "hod_prof",
    name: "Prof. Ngozi Eze",
    role: "hod",
    title: "Head of Department",
    deptId: "mee",
  },
];

/* ------------------------------------------------------------------ */
/* Courses                                                             */
/* ------------------------------------------------------------------ */

export const courses = [
  {
    id: "mee201",
    code: "MEE 201",
    title: "Engineering Mathematics II",
    lecturerId: "lec_amy",
    deptId: "mee",
    credits: 3,
    description:
      "Further calculus, linear algebra, ordinary differential equations and their applications to engineering problems. Emphasis on problem-solving technique and physical interpretation.",
    session: "2026/2027",
    semester: "First Semester",
    enrolledCount: 128,
  },
  {
    id: "mee203",
    code: "MEE 203",
    title: "Thermodynamics",
    lecturerId: "lec_amy",
    deptId: "mee",
    credits: 3,
    description:
      "Fundamental concepts of thermodynamics: systems, properties, processes, the first and second laws, entropy and energy analysis of simple engineering systems.",
    session: "2026/2027",
    semester: "First Semester",
    enrolledCount: 122,
  },
  {
    id: "mee205",
    code: "MEE 205",
    title: "Fluid Mechanics",
    lecturerId: "lec_tunde",
    deptId: "mee",
    credits: 3,
    description:
      "Fluid properties, hydrostatics, kinematics, Bernoulli analysis, momentum equations and an introduction to pipe flow and pumps used aboard vessels.",
    session: "2026/2027",
    semester: "First Semester",
    enrolledCount: 118,
  },
  {
    id: "mee207",
    code: "MEE 207",
    title: "Electrical Engineering Fundamentals",
    lecturerId: "lec_tunde",
    deptId: "mee",
    credits: 2,
    description:
      "Basic electrical circuit theory, AC and DC machines, safety practice and marine electrical distribution systems.",
    session: "2026/2027",
    semester: "First Semester",
    enrolledCount: 112,
  },
  {
    id: "mee209",
    code: "MEE 209",
    title: "Marine Engineering Practice",
    lecturerId: "hod_prof",
    deptId: "mee",
    credits: 2,
    description:
      "Practical marine engineering: watchkeeping, fuel and lubrication systems, auxiliary machinery and standard operating routines in the engine room.",
    session: "2026/2027",
    semester: "First Semester",
    enrolledCount: 114,
  },
] as const;

export const enrollments = [
  { studentId: "stu_cr7", courseId: "mee201" },
  { studentId: "stu_cr7", courseId: "mee203" },
  { studentId: "stu_cr7", courseId: "mee205" },
  { studentId: "stu_cr7", courseId: "mee207" },
  { studentId: "stu_cr7", courseId: "mee209" },
  { studentId: "stu_dp58", courseId: "mee201" },
  { studentId: "stu_dp58", courseId: "mee203" },
  { studentId: "stu_dp58", courseId: "mee205" },
  { studentId: "stu_dp58", courseId: "mee209" },
];

/** The student perspective is shown for these seeded cohort ids */
export const cohortRoster = [
  "stu_amaka", "stu_bola", "stu_chidi", "stu_dorcas", "stu_emeka",
  "stu_fatima", "stu_gabriel", "stu_hauwa", "stu_ibrahim", "stu_jide",
  "stu_kemi", "stu_lanre", "stu_moses", "stu_nkechi", "stu_obinna",
  "stu_peace", "stu_qudus", "stu_rukayat", "stu_seyi", "stu_tari",
] as const;

/* ------------------------------------------------------------------ */
/* Timetable (weekly, Mon–Fri slots for 200-level MEE)                 */
/* ------------------------------------------------------------------ */

export const timetableSlots: TimetableSlot[] = [
  { id: "tt1", courseId: "mee201", day: 1, start: "08:00", end: "10:00", venue: "Eng Hall B" },
  { id: "tt2", courseId: "mee203", day: 1, start: "11:00", end: "13:00", venue: "Thermo Lab 2" },
  { id: "tt3", courseId: "mee205", day: 2, start: "09:00", end: "11:00", venue: "Fluids Lab 1" },
  { id: "tt4", courseId: "mee207", day: 3, start: "10:00", end: "12:00", venue: "EE Lab" },
  { id: "tt5", courseId: "mee209", day: 3, start: "14:00", end: "16:00", venue: "Engine Room Sim" },
  { id: "tt6", courseId: "mee201", day: 4, start: "08:00", end: "09:00", venue: "Eng Hall B" },
  { id: "tt7", courseId: "mee203", day: 4, start: "13:00", end: "15:00", venue: "Thermo Lab 2" },
  { id: "tt8", courseId: "mee205", day: 5, start: "09:00", end: "11:00", venue: "Fluids Lab 1" },
];

/* ------------------------------------------------------------------ */
/* Materials                                                           */
/* ------------------------------------------------------------------ */

export const materials: CourseMaterial[] = [
  {
    id: "mat_mee201_n1",
    courseId: "mee201",
    title: "Lecture Notes 1 — Matrices & Systems",
    category: "Lecture Notes",
    description: "Matrix operations, determinants, Cramer's rule with naval examples.",
    addedById: "lec_amy",
    addedAt: "2026-09-28T09:00:00Z",
    previewPages: [
      "MEE 201 · Lecture Notes 1 · Page 1\n\nMATRICES AND LINEAR SYSTEMS\n\n1.1 A matrix is a rectangular array of numbers. For engineering systems we arrange equations so coefficients form matrix A, unknowns form x, and constants form b.\n\n1.2 The system Ax = b has a unique solution when det(A) ≠ 0.",
      "MEE 201 · Lecture Notes 1 · Page 2\n\n2.1 Cramer's rule: x_i = det(A_i)/det(A) where A_i replaces column i with b.\n\nWorked example — trim and list: two tanks flooded with unknown masses 3000x + 1200y = 5400 and 1500x + 2400y = 4350.\n\ndet(A) = 3000(2400) − 1200(1500) = 5,400,000\ndet(A₁) = 5400(2400) − 1200(4350) = 7,668,000\nx = 7,668,000 / 5,400,000 = 1.42 tonnes",
      "MEE 201 · Lecture Notes 1 · Page 3\n\n2.3 Gaussian elimination is preferred for larger systems: forward-eliminate, then back-substitute.\n\n2.4 Exercise 1: Solve the ballast distribution problem with three tanks. Due in the next tutorial.",
    ],
  },
  {
    id: "mat_mee201_n2",
    courseId: "mee201",
    title: "Lecture Notes 2 — Eigenvalues & Vibration",
    category: "Lecture Notes",
    description: "Eigenvalues, eigenvectors and natural frequencies of marine structures.",
    addedById: "lec_amy",
    addedAt: "2026-10-05T09:00:00Z",
    previewPages: [
      "MEE 201 · Lecture Notes 2 · Page 1\n\nEIGENVALUES AND EIGENVECTORS\n\n1.1 For a square matrix A, x is an eigenvector if Ax = λx for a scalar λ (the eigenvalue).\n\n1.2 Characteristic equation: det(A − λI) = 0.",
      "MEE 201 · Lecture Notes 2 · Page 2\n\n2.1 Applications: the natural frequency of a hull section in roll satisfies Mθ̈ + Kθ = 0; assuming θ = e^(iωt) gives ω² = K/M.\n\n2.2 Resonance occurs when excitation frequency matches a natural frequency — this is why shaft-speed surveys matter.",
    ],
  },
  {
    id: "mat_mee203_n1",
    courseId: "mee203",
    title: "Lecture Notes 4 — Second-Law Concepts",
    category: "Lecture Notes",
    description: "Entropy, the Kelvin–Planck statement and thermal efficiency.",
    addedById: "lec_amy",
    addedAt: "2026-10-12T10:30:00Z",
    previewPages: [
      "MEE 203 · Lecture Notes 4 · Page 1\n\nSECOND LAW OF THERMODYNAMICS\n\n1.1 Kelvin–Planck statement: no cyclic device can take heat from a single reservoir and convert it entirely into work.\n\n1.2 Thermal efficiency of a heat engine η = W_net / Q_in.",
      "MEE 203 · Lecture Notes 4 · Page 2\n\n2.1 Carnot efficiency: η_max = 1 − T_L/T_K with absolute temperatures.\n\nWorked example: ocean water at 300 K, boiler at 500 K → η_max = 1 − 300/500 = 0.40. A plant claiming η = 0.55 between these temperatures violates the second law.",
      "MEE 203 · Lecture Notes 4 · Page 3\n\n3.1 Entropy generation S_gen is a measure of irreversibility. For the rankine cycle analysis see Tutorial Sheet 3, Q4.",
    ],
  },
  {
    id: "mat_mee203_sl",
    courseId: "mee203",
    title: "Slides — Vapour Power Cycles",
    category: "Slides",
    description: "Rankine cycle analysis with marine boiler worked examples.",
    addedById: "lec_amy",
    addedAt: "2026-10-14T11:00:00Z",
    previewPages: [
      "MEE 203 · Slides · Page 1\n\nVAPOUR POWER CYCLES — RANKINE\n\n• Ideal Rankine cycle: 1→2 pump, 2→3 boiler at constant pressure, 3→4 turbine expansion, 4→1 condenser.\n\n• Efficiency improves with higher boiler pressure and lower condenser pressure.",
      "MEE 203 · Slides · Page 2\n\n• Marine practice: superheaters raise mean temperature of heat addition.\n• Reheat regenerative cycles recover expansion energy — see MEE 203 Tutorial Sheet 3 (uploaded last week).",
    ],
  },
  {
    id: "mat_mee205_n1",
    courseId: "mee205",
    title: "Lecture Notes 1 — Fluid Properties",
    category: "Lecture Notes",
    description: "Density, viscosity, surface tension and pressure measurement.",
    addedById: "lec_tunde",
    addedAt: "2026-09-30T09:00:00Z",
    previewPages: [
      "MEE 205 · Lecture Notes 1 · Page 1\n\nFLUID PROPERTIES\n\n1.1 Density ρ = m/V. Specific weight γ = ρg. Specific gravity is relative to water at 4 °C.\n\n1.2 Viscosity μ relates shear stress to velocity gradient: τ = μ du/dy.",
      "MEE 205 · Lecture Notes 1 · Page 2\n\n2.1 Manometer equation: Δp = ρgΔh for a U-tube.\n\n2.2 Exercise: a U-tube with mercury (SG 13.6) reads 240 mm — find the water column equivalent.",
    ],
  },
  {
    id: "mat_mee205_pp",
    courseId: "mee205",
    title: "Past Paper — MEE 205 2023/2024",
    category: "Past Paper",
    description: "End-of-semester examination, session 2023/2024.",
    addedById: "lec_tunde",
    addedAt: "2026-09-22T09:00:00Z",
    previewPages: [
      "MEE 205 · Past Paper 2023/2024 · Page 1\n\nSECTION A (30 MARKS)\n\n1. Define and distinguish laminar and turbulent flow. (6)\n2. State Bernoulli's equation and give two marine applications. (8)",
      "MEE 205 · Past Paper 2023/2024 · Page 2\n\nSECTION B (40 MARKS)\n\n3. A ship's bilge pump delivers 20 L/s through 100 mm pipe... (18)\n4. Determine the hydraulic gradient for the cargo line. (12)",
    ],
  },
  {
    id: "mat_mee207_n1",
    courseId: "mee207",
    title: "Lecture Notes 1 — DC Circuits",
    category: "Lecture Notes",
    description: "Ohm's law, series/parallel networks, kirchhoff's laws.",
    addedById: "lec_tunde",
    addedAt: "2026-10-01T09:00:00Z",
    previewPages: [
      "MEE 207 · Lecture Notes 1 · Page 1\n\nDC CIRCUITS\n\n1.1 Ohm's law: V = IR.\n1.2 Kirchhoff: Σ current in = Σ current out (node); Σ voltage rises = Σ drops (loop).",
      "MEE 207 · Lecture Notes 1 · Page 2\n\n2.1 Series resistances add; parallel reciprocal formula.\n2.2 Worked example: emergency lighting circuit — two 12 Ω lamps in parallel across a 24 V battery, total current 4 A.",
    ],
  },
  {
    id: "mat_mee209_n1",
    courseId: "mee209",
    title: "Course Outline — MEE 209",
    category: "Course Info",
    description: "Weekly syllabus, assessment breakdown and watchkeeping rota.",
    addedById: "hod_prof",
    addedAt: "2026-09-21T09:00:00Z",
    previewPages: [
      "MEE 209 · Course Outline · Page 1\n\nMARINE ENGINEERING PRACTICE\n\nWEEK 1–3: Engine room layout and watchkeeping\nWEEK 4–6: Fuel and lubrication systems\nWEEK 7–9: Auxiliary machinery\nWEEK 10–12: Standard operating routines + simulation assessment",
      "MEE 209 · Course Outline · Page 2\n\nASSESSMENT: Continuous 30% (simulation logs), Practical exam 20%, End-of-semester 50%.\n\nWatch rota is posted on the departmental board and in Agora announcements.",
    ],
  },
  {
    id: "mat_mee201_rl",
    courseId: "mee201",
    title: "Reading List — Recommended Texts",
    category: "Reading List",
    description: "Stroud, KA; Bird J. — Engineering Mathematics, 8th ed. (Ch. 12–20).",
    addedById: "lec_amy",
    addedAt: "2026-09-21T09:00:00Z",
    isLink: true,
    url: "https://library.ums.edu.ng/mee201-reading-list",
  },
];

/* ------------------------------------------------------------------ */
/* Assignments                                                         */
/* ------------------------------------------------------------------ */

export const assignments: Assignment[] = [
  {
    id: "asg_mee201_eig",
    courseId: "mee201",
    title: "Problem Set 2 — Eigenvalues",
    instructions:
      "Solve problems 12–16 of Exercise Set B (Eigenvalues and eigenvectors). Show all working. Submit your scanned solutions via the course app before the deadline.",
    deadline: "day+2",
    createdById: "lec_amy",
    createdAt: "day-5",
  },
  {
    id: "asg_mee203_rank",
    courseId: "mee203",
    title: "Rankine Cycle Analysis",
    instructions:
      "For the marine boiler data on Tutorial Sheet 3, compute (a) net work, (b) thermal efficiency, (c) specific steam consumption. Sketch the cycle on T-s coordinates.",
    deadline: "day+6",
    createdById: "lec_amy",
    createdAt: "day-9",
  },
  {
    id: "asg_mee205_man",
    courseId: "mee205",
    title: "Manometry Lab Report",
    instructions:
      "Write up the manometer experiment from Fluids Lab 1: apparatus, procedure, results table, error analysis. Maximum 4 pages.",
    deadline: "day+11",
    createdById: "lec_tunde",
    createdAt: "day-6",
  },
  {
    id: "asg_mee207_circ",
    courseId: "mee207",
    title: "Circuit Analysis Worksheet",
    instructions:
      "Complete the DC network worksheet distributed in class. State all assumptions.",
    deadline: "day-3",
    createdById: "lec_tunde",
    createdAt: "day-12",
  },
];

export const assignmentStatusesSeed: AssignmentStatus[] = [
  { key: "asg_mee201_eig:stu_cr7", assignmentId: "asg_mee201_eig", studentId: "stu_cr7", progress: "in_progress", updatedAt: "day-1" },
  { key: "asg_mee203_rank:stu_cr7", assignmentId: "asg_mee203_rank", studentId: "stu_cr7", progress: "not_started", updatedAt: "day-9" },
  { key: "asg_mee205_man:stu_cr7", assignmentId: "asg_mee205_man", studentId: "stu_cr7", progress: "in_progress", updatedAt: "day-2" },
  { key: "asg_mee207_circ:stu_cr7", assignmentId: "asg_mee207_circ", studentId: "stu_cr7", progress: "done", feedback: "Well presented. Watch your units in Q3.", updatedAt: "day-8" },
];

/* ------------------------------------------------------------------ */
/* Announcements & discussion                                          */
/* ------------------------------------------------------------------ */

export const announcementsSeed: Announcement[] = [
  {
    id: "ann_mee201_algebra",
    scope: "course",
    courseId: "mee201",
    authorId: "lec_amy",
    title: "PS2 deadline moved to Friday",
    body: "Problem Set 2 (Eigenvalues) is now due Friday 5:00 pm, not Wednesday. Use the extra time to check your characteristic equations. Tutorial holds at the usual slot.",
    createdAt: "day-2",
    importance: "important",
  },
  {
    id: "ann_mee203_tutorial",
    scope: "course",
    courseId: "mee203",
    authorId: "lec_amy",
    title: "Thermo tutorial — bring Tutorial Sheet 3",
    body: "We will work through Rankine cycle problems from Tutorial Sheet 3. Attempt Q1–Q3 before class so we can discuss the sticky parts.",
    createdAt: "day-1",
    importance: "normal",
  },
  {
    id: "ann_mee205_lab",
    scope: "course",
    courseId: "mee205",
    authorId: "lec_tunde",
    title: "Fluids Lab 1 report format",
    body: "Lab reports must follow the standard format: apparatus, procedure, results, error analysis. Reports longer than 4 pages will be returned.",
    createdAt: "day-4",
    importance: "normal",
  },
  {
    id: "ann_dept_watch",
    scope: "department",
    authorId: "hod_prof",
    title: "Watchkeeping rota — Week 7",
    body: "The Week 7 watchkeeping rota for MEE 209 simulation sessions is now on the departmental board. Groups B and C swap Thursday slots. Report to the Engine Room Simulator 10 minutes before your slot.",
    createdAt: "day-3",
    importance: "important",
  },
  {
    id: "ann_dept_quiz",
    scope: "department",
    authorId: "hod_prof",
    title: "200-Level mid-semester quiz schedule",
    body: "Mid-semester quizzes for all 200-level MEE courses hold in Week 8. Your course lecturers will confirm exact dates in class. Attendance is compulsory.",
    createdAt: "day-6",
    importance: "normal",
  },
];

export const discussionSeed: DiscussionPost[] = [
  {
    id: "dp_1",
    courseId: "mee203",
    authorId: "stu_amaka",
    body: "In the Rankine worked example, why do we use h4 from the superheat tables instead of the saturated vapour line?",
    createdAt: "day-1",
    parentId: undefined,
    pinned: true,
  },
  {
    id: "dp_2",
    courseId: "mee203",
    authorId: "lec_amy",
    body: "Because the turbine inlet state is superheated at that boiler pressure — the saturated line only applies when x = 1 exactly.",
    createdAt: "day-1",
    parentId: "dp_1",
  },
  {
    id: "dp_3",
    courseId: "mee205",
    authorId: "stu_bola",
    body: "Anyone else getting 0.86 efficiency for the bilge pump question? I think I missed a minor loss term.",
    createdAt: "day-2",
  },
];

/* ------------------------------------------------------------------ */
/* Attendance                                                          */
/* ------------------------------------------------------------------ */

export const attendanceSeed: AttendanceSession[] = [
  {
    id: "att_mee203_1014",
    courseId: "mee203",
    date: "day-3",
    status: "closed",
    presentIds: ["stu_cr7", "stu_amaka", "stu_bola", "stu_chidi", "stu_emeka"],
  },
  {
    id: "att_mee201_1017",
    courseId: "mee201",
    date: "day-2",
    status: "closed",
    presentIds: ["stu_cr7", "stu_bola", "stu_dorcas", "stu_fatima", "stu_gabriel", "stu_nkechi"],
  },
  {
    id: "att_mee205_1017",
    courseId: "mee205",
    date: "day-1",
    status: "open",
    presentIds: ["stu_amaka", "stu_chidi", "stu_emeka"],
    expiryMinutes: 10,
  },
];

/*
 * Demo semester register — 24 finished classes per course, with the same
 * attendance spread as the reference portal (some students AT RISK < 75%).
 * Generated deterministically so every demo login sees a populated register.
 */
export const ATTENDANCE_CLASSES = 24;

// Per-student reliability (probability of attending), aligned to the reference.
const _attendReliability = [
  0.958, 0.833, 0.75, 0.625, 0.917, 1.0, 0.792, 0.5, 0.875, 0.708, 0.583,
  0.667, 0.833, 0.75, 0.917, 0.708, 0.625, 0.875, 0.792, 0.667, 0.958, 0.542,
];
const _attendRoster = [...cohortRoster, "stu_cr7", "stu_dp58"];

for (const cid of ["mee201", "mee203", "mee205", "mee207", "mee209"]) {
  for (let k = 1; k <= ATTENDANCE_CLASSES; k++) {
    const presentIds = _attendRoster.filter(
      (_, i) => k <= Math.round(_attendReliability[i] * ATTENDANCE_CLASSES),
    );
    attendanceSeed.push({
      id: `att_${cid}_reg_${k}`,
      courseId: cid,
      date: `day-${k}`,
      status: "closed",
      presentIds,
    });
  }
}

/* ------------------------------------------------------------------ */
/* Questions & knowledge base                                          */
/* ------------------------------------------------------------------ */

export const questionsSeed: Question[] = [
  {
    id: "q_mee203_1",
    courseId: "mee203",
    askedById: "stu_bola",
    body: "Why can't a heat engine be 100% efficient?",
    createdAt: "day-4",
    upvotes: 14,
    status: "answered",
    answers: [
      {
        id: "qa_1",
        body: "The Kelvin–Planck statement of the second law forbids converting heat entirely into work in a cycle — some heat must be rejected to a sink. See Lecture Notes 4 page 1.",
        answeredById: "lec_amy",
        createdAt: "day-3",
        verified: true,
        source: "lecturer",
      },
    ],
  },
  {
    id: "q_mee203_2",
    courseId: "mee203",
    askedById: "stu_chidi",
    body: "How do I read h values from the superheated steam tables?",
    createdAt: "day-3",
    upvotes: 9,
    status: "answered",
    answers: [
      {
        id: "qa_2",
        body: "For superheated regions use the tables labelled by temperature and pressure; interpolate linearly between the bracketing temperatures at fixed pressure.",
        answeredById: "lec_amy",
        createdAt: "day-3",
        verified: true,
        source: "lecturer",
      },
    ],
  },
  {
    id: "q_mee203_3",
    courseId: "mee203",
    askedById: "stu_emeka",
    body: "Is entropy generation always positive?",
    createdAt: "day-1",
    upvotes: 6,
    status: "open",
    answers: [],
  },
  {
    id: "q_mee201_1",
    courseId: "mee201",
    askedById: "stu_dorcas",
    body: "When do I use Cramer's rule instead of Gaussian elimination?",
    createdAt: "day-5",
    upvotes: 11,
    status: "answered",
    answers: [
      {
        id: "qa_3",
        body: "Cramer's rule is neat for 2×2 and 3×3 systems with a numeric matrix; Gaussian elimination scales far better and is what we standardise on for larger systems. Lecture Notes 1, page 3.",
        answeredById: "lec_amy",
        createdAt: "day-5",
        verified: true,
        source: "lecturer",
      },
    ],
  },
  {
    id: "q_mee201_2",
    courseId: "mee201",
    askedById: "stu_fatima",
    body: "Cramer's rule vs Gaussian — which one for the test?",
    createdAt: "day-4",
    upvotes: 3,
    status: "answered",
    similarGroup: "cramer_vs_gauss",
    answers: [
      {
        id: "qa_4",
        body: "Either is accepted in tests; both give identical answers. Practice Gaussian elimination — it generalises.",
        answeredById: "lec_amy",
        createdAt: "day-4",
        verified: true,
        source: "lecturer",
      },
    ],
  },
  {
    id: "q_mee205_1",
    courseId: "mee205",
    askedById: "stu_gabriel",
    body: "What is the difference between a Piezometer and a u-tube manometer?",
    createdAt: "day-2",
    upvotes: 8,
    status: "open",
    answers: [],
  },
  {
    id: "q_mee207_1",
    courseId: "mee207",
    askedById: "stu_hauwa",
    body: "Why does the emergency lighting example give 4 A total current?",
    createdAt: "day-2",
    upvotes: 2,
    status: "open",
    answers: [],
  },
];

/** Knowledge entries powering the simulated on-device answer engine */
export const knowledgeSeed: KnowledgeEntry[] = [
  {
    id: "kb_1",
    courseId: "mee203",
    sourceTitle: "Lecture Notes 4 — Second-Law Concepts",
    sourceType: "Lecture Notes",
    page: 1,
    keywords: ["efficiency", "100%", "heat engine", "second law", "kelvin", "planck", "reject", "sink"],
    answer:
      "No heat engine can be 100% efficient. The second law (Kelvin–Planck statement) requires any cyclic device to reject part of the heat it absorbs: some heat must flow to a lower-temperature sink. Thermal efficiency is therefore W_net divided by Q_in, and it is always less than 1 for real cycles.",
  },
  {
    id: "kb_2",
    courseId: "mee203",
    sourceTitle: "Lecture Notes 4 — Second-Law Concepts",
    sourceType: "Lecture Notes",
    page: 2,
    keywords: ["carnot", "efficiency", "maximum", "cycle", "absolute temperature"],
    answer:
      "The Carnot efficiency η_max = 1 − T_L/T_H using absolute (Kelvin) temperatures for the hot and cold reservoirs. It is the maximum any engine can achieve between those two temperatures.",
  },
  {
    id: "kb_3",
    courseId: "mee203",
    sourceTitle: "Lecture Notes 4 — Second-Law Concepts",
    sourceType: "Lecture Notes",
    page: 3,
    keywords: ["entropy", "generation", "positive", "irreversibility"],
    answer:
      "Entropy generation is a measure of irreversibility: it is always positive for real processes and exactly zero for fully reversible ones. It cannot be negative.",
  },
  {
    id: "kb_4",
    courseId: "mee201",
    sourceTitle: "Lecture Notes 1 — Matrices & Systems",
    sourceType: "Lecture Notes",
    page: 2,
    keywords: ["cramer", "rule", "when", "use", "solve", "system", "determinant"],
    answer:
      "Use Cramer's rule when the system is small (2×2 or 3×3), the coefficient matrix is numeric, and det(A) ≠ 0. For larger systems prefer Gaussian elimination, which is numerically more practical.",
  },
  {
    id: "kb_5",
    courseId: "mee201",
    sourceTitle: "Lecture Notes 2 — Eigenvalues & Vibration",
    sourceType: "Lecture Notes",
    page: 1,
    keywords: ["eigenvalue", "eigenvector", "characteristic", "equation", "find"],
    answer:
      "An eigenvector x of matrix A satisfies Ax = λx. Eigenvalues are the roots of the characteristic equation det(A − λI) = 0. For each eigenvalue, solve (A − λI)x = 0 for a non-trivial x.",
  },
  {
    id: "kb_6",
    courseId: "mee205",
    sourceTitle: "Lecture Notes 1 — Fluid Properties",
    sourceType: "Lecture Notes",
    page: 2,
    keywords: ["manometer", "piezometer", "difference", "u-tube", "pressure", "measure"],
    answer:
      "A piezometer is a simple open tube that measures gauge pressure of a liquid at a point; it only works for liquids above atmospheric pressure. A U-tube manometer contains a heavier manometric fluid (e.g. mercury) so it can also measure gas pressures and pressure differences between two points.",
  },
  {
    id: "kb_7",
    courseId: "mee205",
    sourceTitle: "Lecture Notes 1 — Fluid Properties",
    sourceType: "Lecture Notes",
    page: 1,
    keywords: ["viscosity", "newton", "shear", "stress", "gradient", "define"],
    answer:
      "Dynamic viscosity μ is the constant relating shear stress to the transverse velocity gradient: τ = μ (du/dy). It expresses a fluid's resistance to shear deformation.",
  },
  {
    id: "kb_8",
    courseId: "mee207",
    sourceTitle: "Lecture Notes 1 — DC Circuits",
    sourceType: "Lecture Notes",
    page: 2,
    keywords: ["lamp", "current", "total", "parallel", "emergency", "lighting", "example"],
    answer:
      "In the emergency lighting example, two 12 Ω lamps are connected in parallel across a 24 V battery. Each lamp draws 24/12 = 2 A, so the total current from the battery is 2 A + 2 A = 4 A.",
  },
];

/* ------------------------------------------------------------------ */
/* Polls                                                               */
/* ------------------------------------------------------------------ */

export const pollsSeed: Poll[] = [
  {
    id: "poll_mee203_entropy",
    courseId: "mee203",
    topic: "Second-Law Concepts",
    question: "Which statement about entropy generation in a real process is correct?",
    options: [
      { id: "opt1", text: "It is always positive", votes: 34 },
      { id: "opt2", text: "It is always zero", votes: 5 },
      { id: "opt3", text: "It can be negative", votes: 7 },
      { id: "opt4", text: "It depends on the fluid", votes: 2 },
    ],
    status: "open",
    createdById: "lec_amy",
    createdAt: "day-1",
    voterIds: [],
  },
];

/* ------------------------------------------------------------------ */
/* Projects                                                            */
/* ------------------------------------------------------------------ */

export const projectsSeed: Project[] = [
  {
    id: "prj_pump",
    courseId: "mee205",
    title: "Bilge Pump Performance Study",
    description:
      "Measure and model the performance curve of the Fluids Lab 1 bilge pump; compare against manufacturer data and explain the deviations using system-head analysis.",
    supervisorId: "lec_tunde",
    memberIds: ["stu_cr7", "stu_dp58", "stu_amaka"],
    status: "in_progress",
    progressNote:
      "Flow measurements for four valve settings are complete. Currently writing the friction-loss calculations for the 100 mm line.",
    files: [
      { name: "pump-curve-data.xlsx", kind: "Experimental data" },
      { name: "apparatus-photos.pdf", kind: "Lab evidence" },
      { name: "draft-outline.md", kind: "Report outline" },
    ],
    comments: [
      {
        id: "pc_1",
        authorId: "lec_tunde",
        body: "Good data quality. For the friction term remember to include the elbow at the suction line — it is not negligible at 20 L/s.",
        createdAt: "day-2",
      },
    ],
  },
];

/* ------------------------------------------------------------------ */
/* Meetings, flags, messages, planner                                  */
/* ------------------------------------------------------------------ */

export const meetingRequestsSeed: MeetingRequest[] = [
  {
    id: "mtg_1",
    studentId: "stu_bola",
    lecturerId: "lec_amy",
    courseId: "mee203",
    reason: "I want to go through my Rankine calculations before the assignment deadline.",
    preferredTime: "Wednesday, 3:00 pm",
    status: "pending",
    createdAt: "day-1",
  },
  {
    id: "mtg_2",
    studentId: "stu_dorcas",
    lecturerId: "lec_amy",
    courseId: "mee201",
    reason: "Requesting a short session on Gaussian elimination for 3×3 systems.",
    preferredTime: "Thursday, 1:00 pm",
    status: "accepted",
    createdAt: "day-3",
  },
];

export const flagsSeed: StudentFlag[] = [
  {
    id: "flag_1",
    studentId: "stu_emeka",
    courseId: "mee203",
    category: "topic_difficulty",
    note: "Still confused about reading the superheated steam tables after the tutorial.",
    status: "open",
    createdAt: "day-1",
  },
  {
    id: "flag_2",
    studentId: "stu_gabriel",
    courseId: "mee205",
    category: "assignment_clarification",
    note: "Should the manometry report include the calibration procedure or do we assume it standard?",
    status: "open",
    createdAt: "day-2",
  },
];


export const studyTasksSeed: StudyTask[] = [
  { id: "task_1", studentId: "stu_cr7", title: "Read Lecture Notes 4 (Second Law)", courseId: "mee203", due: "day+0", done: false },
  { id: "task_2", studentId: "stu_cr7", title: "Finish eigenvalue problem 14", courseId: "mee201", due: "day+1", done: false },
  { id: "task_3", studentId: "stu_cr7", title: "Prepare manometry lab write-up outline", courseId: "mee205", due: "day+3", done: true },
  { id: "task_4", studentId: "stu_cr7", title: "Watch rankine cycle recap video", courseId: "mee203", due: "day-2", done: true },
];

/* ------------------------------------------------------------------ */
/* Academic record (completed 100-level year → GPA / CGPA)             */
/* ------------------------------------------------------------------ */

export const gradesSeed = [
  /* ---- 2023/2024 · First — 100 Level ---- */
  { id: "gr_01", studentId: "stu_cr7", code: "MEE 101", title: "Introduction to Marine Engineering", credits: 3, semester: "2023/2024 · First", level: "100 Level", score: 74, grade: "A" as const, status: "passed" as const },
  { id: "gr_02", studentId: "stu_cr7", code: "MEE 102", title: "Engineering Drawing", credits: 2, semester: "2023/2024 · First", level: "100 Level", score: 65, grade: "B" as const, status: "passed" as const },
  { id: "gr_03", studentId: "stu_cr7", code: "MTH 101", title: "Mathematics I", credits: 3, semester: "2023/2024 · First", level: "100 Level", score: 58, grade: "C" as const, status: "passed" as const },
  { id: "gr_04", studentId: "stu_cr7", code: "PHY 101", title: "Applied Physics", credits: 3, semester: "2023/2024 · First", level: "100 Level", score: 67, grade: "B" as const, status: "passed" as const },
  { id: "gr_05", studentId: "stu_cr7", code: "CHM 101", title: "Engineering Chemistry", credits: 2, semester: "2023/2024 · First", level: "100 Level", score: 71, grade: "A" as const, status: "passed" as const },
  { id: "gr_06", studentId: "stu_cr7", code: "GST 101", title: "Communication in English", credits: 2, semester: "2023/2024 · First", level: "100 Level", score: 62, grade: "B" as const, status: "passed" as const },

  /* ---- 2023/2024 · Second — 100 Level (one failed course) ---- */
  { id: "gr_07", studentId: "stu_cr7", code: "MEE 103", title: "Workshop Practice", credits: 2, semester: "2023/2024 · Second", level: "100 Level", score: 64, grade: "B" as const, status: "passed" as const },
  { id: "gr_08", studentId: "stu_cr7", code: "MTH 102", title: "Mathematics II", credits: 3, semester: "2023/2024 · Second", level: "100 Level", score: 38, grade: "F" as const, status: "failed" as const },
  { id: "gr_09", studentId: "stu_cr7", code: "PHY 102", title: "Physics II", credits: 2, semester: "2023/2024 · Second", level: "100 Level", score: 55, grade: "C" as const, status: "passed" as const },
  { id: "gr_10", studentId: "stu_cr7", code: "CHM 102", title: "Chemistry II", credits: 2, semester: "2023/2024 · Second", level: "100 Level", score: 53, grade: "C" as const, status: "passed" as const },
  { id: "gr_11", studentId: "stu_cr7", code: "GST 102", title: "Engineering in Society", credits: 2, semester: "2023/2024 · Second", level: "100 Level", score: 58, grade: "C" as const, status: "passed" as const },
  { id: "gr_12", studentId: "stu_cr7", code: "MEE 104", title: "Engineering Materials", credits: 3, semester: "2023/2024 · Second", level: "100 Level", score: 72, grade: "A" as const, status: "passed" as const },

  /* ---- 2024/2025 · First — 200 Level (MTH 102 retake) ---- */
  { id: "gr_13", studentId: "stu_cr7", code: "MTH 102", title: "Mathematics II (Repeat)", credits: 3, semester: "2024/2025 · First", level: "200 Level", score: 51, grade: "C" as const, status: "carryover" as const, isRepeat: true },
  { id: "gr_14", studentId: "stu_cr7", code: "MEE 201", title: "Thermodynamics I", credits: 3, semester: "2024/2025 · First", level: "200 Level", score: 68, grade: "B" as const, status: "passed" as const },
  { id: "gr_15", studentId: "stu_cr7", code: "MEE 202", title: "Fluid Mechanics I", credits: 3, semester: "2024/2025 · First", level: "200 Level", score: 63, grade: "B" as const, status: "passed" as const },
  { id: "gr_16", studentId: "stu_cr7", code: "MTH 201", title: "Engineering Mathematics III", credits: 3, semester: "2024/2025 · First", level: "200 Level", score: 57, grade: "C" as const, status: "passed" as const },
  { id: "gr_17", studentId: "stu_cr7", code: "EEE 201", title: "Basic Electrical Engineering", credits: 2, semester: "2024/2025 · First", level: "200 Level", score: 66, grade: "B" as const, status: "passed" as const },

  /* ---- 2024/2025 · Second — 200 Level ---- */
  { id: "gr_18", studentId: "stu_cr7", code: "MEE 203", title: "Thermodynamics II", credits: 3, semester: "2024/2025 · Second", level: "200 Level", score: 75, grade: "A" as const, status: "passed" as const },
  { id: "gr_19", studentId: "stu_cr7", code: "MEE 204", title: "Fluid Mechanics II", credits: 3, semester: "2024/2025 · Second", level: "200 Level", score: 61, grade: "B" as const, status: "passed" as const },
  { id: "gr_20", studentId: "stu_cr7", code: "MTH 202", title: "Engineering Mathematics IV", credits: 3, semester: "2024/2025 · Second", level: "200 Level", score: 54, grade: "C" as const, status: "passed" as const },
  { id: "gr_21", studentId: "stu_cr7", code: "GST 202", title: "Entrepreneurship Studies", credits: 2, semester: "2024/2025 · Second", level: "200 Level", score: 69, grade: "B" as const, status: "passed" as const },

  /* ---- 2025/2026 · First — 200 Level (current session, in progress) ---- */
  { id: "gr_22", studentId: "stu_cr7", code: "MEE 301", title: "Marine Systems Design", credits: 3, semester: "2025/2026 · First", level: "200 Level", score: 71, grade: "A" as const, status: "passed" as const },
  { id: "gr_23", studentId: "stu_cr7", code: "MEE 302", title: "Ship Construction", credits: 3, semester: "2025/2026 · First", level: "200 Level", score: 64, grade: "B" as const, status: "passed" as const },
  { id: "gr_24", studentId: "stu_cr7", code: "MTH 301", title: "Numerical Methods", credits: 3, semester: "2025/2026 · First", level: "200 Level", score: 59, grade: "C" as const, status: "passed" as const },
] as const;

/* ------------------------------------------------------------------ */
/* Group chats (course groups + department level channel)              */
/* ------------------------------------------------------------------ */

export const chatMessagesSeed = [
  // MEE 203 group
  {
    id: "cm_1",
    groupId: "mee203",
    senderId: "stu_amaka",
    body: "Good afternoon ma. From the Rankine example, do we apply the pump work as v(P2 - P1) directly?",
    createdAt: "day-1",
  },
  {
    id: "cm_2",
    groupId: "mee203",
    senderId: "lec_amy",
    body: "Yes — assuming incompressible liquid, wp = v(P2 − P1) with v = v_f at the condenser pressure. Bring your numbers to class so we can check them together.",
    createdAt: "day-1",
  },
  {
    id: "cm_3",
    groupId: "mee203",
    senderId: "stu_bola",
    body: "Thank you ma. Please can the tutorial focus on T-s diagrams this week?",
    createdAt: "day-0",
  },
  // MEE 205 group
  {
    id: "cm_4",
    groupId: "mee205",
    senderId: "stu_bola",
    body: "Sir, for the manometer report do we state mercury density as 13,600 kg/m³?",
    createdAt: "day-2",
  },
  {
    id: "cm_5",
    groupId: "mee205",
    senderId: "lec_tunde",
    body: "Use 13,600 at 4 °C as covered in Lecture Notes 1 page 1, and cite the value in your error analysis.",
    createdAt: "day-2",
  },
  // Department 200-level channel
  {
    id: "cm_6",
    groupId: "dept-mee-200l",
    senderId: "hod_prof",
    body: "Welcome to the 200-Level channel. Watchkeeping rota and quiz information will be posted here — keep questions course-specific in the course groups.",
    createdAt: "day-3",
  },
  {
    id: "cm_7",
    groupId: "dept-mee-200l",
    senderId: "stu_amaka",
    body: "Noted ma. Please who fixes the lab coats issue before the Fluids practicals?",
    createdAt: "day-2",
  },
  {
    id: "cm_8",
    groupId: "dept-mee-200l",
    senderId: "hod_prof",
    body: "Mr. Okwuosa (Chief Technologist) has 40 cleaned coats ready; collect from the Fluids Lab 1 store today.",
    createdAt: "day-1",
  },
] as const;

/* ------------------------------------------------------------------ */
/* Personal library (student files)                                    */
/* ------------------------------------------------------------------ */

export const librarySeed = [
  {
    id: "lib_1",
    title: "Eigenvalues worked examples — my summary",
    fileName: "eigen-summary.pdf",
    size: 184320,
    kind: "note" as const,
    courseId: "mee201",
    materialRef: "mat_mee201_n2",
    tags: ["summary", "mee201"],
  },
  {
    id: "lib_2",
    title: "MEE 203 Tutorial Sheet 3 (scanned)",
    fileName: "tsheet3-scan.pdf",
    size: 245760,
    kind: "past_paper" as const,
    courseId: "mee203",
    materialRef: "mat_mee203_n1",
    tags: ["tutorial", "mee203"],
  },
] as const;

export const feedbackSeed: FeedbackResponse[] = [
  { id: "fb_1", courseId: "mee203", studentId: "stu_amaka", understanding: 4, pace: "right", clarify: "Maybe one more superheated table example.", createdAt: "day-2" },
  { id: "fb_2", courseId: "mee203", studentId: "stu_bola", understanding: 3, pace: "right", clarify: "The entropy part went a bit fast for me.", createdAt: "day-2" },
  { id: "fb_3", courseId: "mee203", studentId: "stu_chidi", understanding: 5, pace: "right", clarify: "", createdAt: "day-3" },
];

/* ------------------------------------------------------------------ */
/* Notifications                                                       */
/* ------------------------------------------------------------------ */

export const notificationsSeed: Notification[] = [
  {
    id: "nf_1",
    userId: "stu_cr7",
    type: "announcement",
    title: "New announcement in MEE 201",
    body: "PS2 deadline moved to Friday 5:00 pm.",
    href: "/courses/mee201",
    read: false,
    createdAt: "day-2",
    seeded: true,
  },
  {
    id: "nf_2",
    userId: "stu_cr7",
    type: "assignment",
    title: "Deadline approaching",
    body: "Problem Set 2 — Eigenvalues (MEE 201) is due in 2 days. You are still in progress.",
    href: "/assignments",
    read: false,
    createdAt: "day-1",
    seeded: true,
  },
  {
    id: "nf_3",
    userId: "stu_cr7",
    type: "material",
    title: "New material in MEE 203",
    body: "Slides — Vapour Power Cycles was uploaded by Dr. Amina Yusuf.",
    href: "/courses/mee203",
    read: true,
    createdAt: "day-1",
    seeded: true,
  },
  {
    id: "nf_4",
    userId: "lec_amy",
    type: "question",
    title: "New question in MEE 203",
    body: "Is entropy generation always positive? (6 upvotes)",
    href: "/questions",
    read: false,
    createdAt: "day-1",
    seeded: true,
  },
  {
    id: "nf_5",
    userId: "lec_amy",
    type: "meeting",
    title: "Meeting request pending",
    body: "Bola Adesina requested Wednesday 3:00 pm to discuss Rankine calculations.",
    href: "/meetings",
    read: false,
    createdAt: "day-1",
    seeded: true,
  },
  {
    id: "nf_6",
    userId: "hod_prof",
    type: "department",
    title: "Watchkeeping rota published",
    body: "Week 7 rota is live on the department board.",
    href: "/department",
    read: true,
    createdAt: "day-3",
    seeded: true,
  },
];

export const matricRoster: Record<string, string> = {
  "UMS/MEE/2024/0217": "Chidera Okafor",
  "UMS/MEE/2024/0324": "David Peters",
  "UMS/MEE/2024/0419": "Amaka Obi",
  "UMS/MEE/2024/0387": "Bola Adesina",
  "UMS/MEE/2024/0552": "Chidi Nwosu",
};

export const classJoinCodes: Record<string, string> = {
  "MEE201-A25": "mee201",
  "MEE203-A25": "mee203",
  "MEE205-A25": "mee205",
  "MEE207-A25": "mee207",
  "MEE209-A25": "mee209",
};
