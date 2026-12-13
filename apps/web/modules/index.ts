import { moduleGateway } from "@/core/gateway";
import { aiModule } from "./ai/module";
import { announcementsModule } from "./announcements/module";
import { assignmentsModule } from "./assignments/module";
import { attendanceModule } from "./attendance/module";
import { authModule } from "./auth/module";
import { coursesModule } from "./courses/module";
import { dashboardModule } from "./dashboard/module";
import { departmentModule } from "./department/module";
import { exploreModule } from "./explore/module";
import { lecturersModule } from "./lecturers/module";
import { libraryModule } from "./library/module";
import { marketingModule } from "./marketing/module";
import { meetingsModule } from "./meetings/module";
import { messagesModule } from "./messages/module";
import { officeModule } from "./office/module";
import { plannerModule } from "./planner/module";
import { profileModule } from "./profile/module";
import { projectsModule } from "./projects/module";
import { questionsModule } from "./questions/module";
import { timetableModule } from "./timetable/module";

/**
 * Registration is the only place the shell knows about feature modules. A new
 * product area is added by creating its folder, exporting a manifest and adding
 * one line here. `NEXT_PUBLIC_AGORA_MODULES` can whitelist active modules per
 * deployment without changing code.
 */
moduleGateway.register(
  dashboardModule,
  departmentModule,
  coursesModule,
  lecturersModule,
  attendanceModule,
  officeModule,
  timetableModule,
  libraryModule,
  assignmentsModule,
  questionsModule,
  projectsModule,
  plannerModule,
  meetingsModule,
  messagesModule,
  announcementsModule,
  profileModule,
  exploreModule,
  aiModule,
  authModule,
  marketingModule,
);
