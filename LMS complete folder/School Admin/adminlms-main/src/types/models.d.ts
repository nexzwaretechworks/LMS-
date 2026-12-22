/* Domain types for the Admin LMS (ambient: shared by every script in src/app). */

type RecordStatus = 'Active' | 'Inactive';

/* ---------- People ---------- */
interface Student {
  id: string;
  name: string;
  cls: number;
  section: string;
  email: string;
  status: RecordStatus;
}
interface Teacher {
  id: string;
  name: string;
  subject: string;
  classes: string;
  email: string;
  status: RecordStatus;
}
interface AdminUser {
  id: string;
  name: string;
  role: string;
  email: string;
  status: RecordStatus;
}
type UserRecord = Student | Teacher | AdminUser;
type UserTabKey = 'students' | 'teachers' | 'admins';

interface ParentLink {
  id: string;
  name: string;
  email: string;
  relation: string;
  child: string;
  childId: string;
  status: 'Linked' | 'Pending';
  notifications: string;
}

/* ---------- School ---------- */
interface Invoice { id: string; date: string; amount: string; status: string }
interface Subscription {
  plan: string;
  status: string;
  renewal: string;
  students: number;
  studentLimit: number;
  storage: string;
  storageLimit: string;
  invoices: Invoice[];
}
interface AuditRecord {
  user: string;
  role: string;
  action: string;
  record: string;
  date: string;
  previous: string;
  updated: string;
  demo?: boolean;
}

type AnnouncementKind = 'megaphone' | 'calendar' | 'alert' | 'users';
type AnnouncementTone = 'orange' | 'red' | 'rose' | 'blue';
interface Announcement { title: string; body: string; date: string; kind: AnnouncementKind; tone: AnnouncementTone }
interface InboxMessage { from: string; subject: string; snippet: string; date: string; unread: boolean }

interface DashboardStats {
  students: number;
  teachers: number;
  classes: number;
  materials: number;
  assignments: number;
  quizzes: number;
}

/* ---------- Academic catalog ---------- */
interface School { id: string; name: string; organisation: string }
interface Stage { id: string; name: string; from: number; to: number }
interface Stream { id: string; name: string }
interface CatalogClass { id: string; grade: number; name: string; stageId: string; hasStreams: boolean }
interface AcademicYear { id: string | null; label: string }

interface Subject {
  id: string;
  name: string;
  minGrade: number;
  maxGrade: number;
  /** null = offered in every stream */
  streamIds: string[] | null;
}

/** A class–section row as stored before stable IDs were introduced. */
interface LegacyClassRow {
  name: string;
  section: string;
  teacher: string;
  subjects: string[];
  students: number;
  classId?: string | null;
  id?: string;
}
interface ClassRow extends LegacyClassRow {
  classId: string | null;
  id: string;
}

/** Who a material is for. */
interface Audience {
  schoolId: string;
  academicYearId: string | null;
  classId: string | null;
  sectionIds: string[];
  streamId: string | null;
  subjectId: string;
}
type AudienceField = 'school' | 'academicYear' | 'class' | 'sections' | 'stream' | 'subject';
interface AudienceError { field: AudienceField; message: string }
interface AudienceSummary { cls: string; subject: string; detail: string }

interface CatalogContext {
  subjects?: Subject[];
  classRows?: ClassRow[];
  academicYears?: AcademicYear[];
  currentYearId?: string | null;
}
/** The learner the student-facing API evaluates the delivery rule for. */
interface StudentContext {
  schoolId: string;
  academicYearId: string;
  classId: string;
  sectionId: string;
  streamId: string | null;
}

/* ---------- Materials ---------- */
type MaterialType = 'SCORM' | 'PDF' | 'Video' | 'Document';
type MaterialStatus = 'Published' | 'Draft';

interface TrackingPrefs { trackCompletion: boolean; syncScore: boolean }
interface ScormSettings extends TrackingPrefs { allowReattempts: boolean; openInNewWindow: boolean }

type PackageStatus = 'ready' | 'invalid' | 'missing';
/** Metadata of an uploaded SCORM package (the file itself lives in IndexedDB under `id`). */
interface PackageMeta {
  id: string | null;
  fileName: string;
  size: number;
  uploadedAt: string;
  status: PackageStatus;
  version: ScormVersion | null;
  versionLabel: string | null;
  launchPath: string | null;
  scoCount: number;
  fileCount: number;
  title: string | null;
  errors: PackageIssue[];
  warnings: string[];
}

interface Material {
  id: string;
  title: string;
  type: MaterialType;
  status: MaterialStatus;
  audience: Audience;
  /** Original free-text targeting kept from a legacy record. */
  legacy?: { cls?: string; subject?: string };
  package?: PackageMeta;
  tracking?: TrackingPrefs;
  description?: string;
  createdAt?: string;
  publishAt?: string;
}
/** A material as stored before stable-ID targeting (or already migrated). */
type LegacyMaterial = Omit<Material, 'id' | 'audience'> & {
  id?: string;
  audience?: Audience;
  cls?: string;
  subject?: string;
};

/* ---------- Database ---------- */
/** window.DB as data.ts seeds it; app.ts migrates it in place on load. */
interface SeedDatabase {
  students: Student[];
  teachers: Teacher[];
  admins: AdminUser[];
  parents: ParentLink[];
  subscription: Subscription;
  audit: AuditRecord[];
  classes: Array<LegacyClassRow | ClassRow>;
  materials: Array<LegacyMaterial | Material>;
  announcements: Announcement[];
  messages: InboxMessage[];
  subjects: Array<string | Subject>;
  teacherNames: string[];
  sections: string[];
  stats: DashboardStats;
  academicYear: string;
  academicYears?: AcademicYear[];
  scormSettings?: ScormSettings;
}
/** window.DB after migration. */
interface Database extends SeedDatabase {
  classes: ClassRow[];
  materials: Material[];
  subjects: Subject[];
  academicYears: AcademicYear[];
  scormSettings: ScormSettings;
}

/** What Store persists in localStorage. */
interface SavedState {
  version: number;
  classes?: Array<LegacyClassRow | ClassRow>;
  materials?: Array<LegacyMaterial | Material>;
  subjects?: Array<string | Subject>;
  sections?: string[];
  academicYear?: string;
  scormSettings?: Partial<ScormSettings>;
}

/* ---------- Charts ---------- */
interface ChartSeries { name: string; color: string; data: number[]; area?: boolean }
interface LineChartOptions {
  labels: string[];
  series: ChartSeries[];
  max: number;
  ticks?: number;
  format?: (v: number) => string | number;
  label?: string;
}
