/* SCORM types (ambient): package inspection, runtime APIs, tracking and player messages. */

type ScormVersion = '1.2' | '2004';

type ScormErrorCode =
  | 'invalid_archive'
  | 'missing_manifest'
  | 'manifest_unreadable'
  | 'unsupported_version'
  | 'no_launch_resource'
  | 'missing_launch_file';

interface PackageIssue { code: ScormErrorCode; message: string }

/* ---------- ZIP ---------- */
interface ZipEntry {
  path: string;
  method: number;
  flags: number;
  csize: number;
  usize: number;
  /** Offset of the local file header. */
  lho: number;
  encrypted: boolean;
}
interface ZipDirectory {
  bytes: Uint8Array;
  dv: DataView;
  entries: Map<string, ZipEntry>;
}
type ZipInput = ArrayBuffer | Uint8Array;

/* ---------- XML ---------- */
interface XmlNode {
  name: string;
  attrs: Record<string, string>;
  children: XmlNode[];
  text: string;
}

/* ---------- Package report ---------- */
interface PackageReport {
  ok: boolean;
  status: 'ready' | 'invalid';
  version: ScormVersion | null;
  versionLabel: string | null;
  title: string | null;
  launchPath: string | null;
  launchQuery: string;
  resourceId: string | null;
  scoCount: number;
  fileCount: number;
  masteryScore: string | null;
  errors: PackageIssue[];
  warnings: string[];
}

/* ---------- Tracking ---------- */
type Completion = 'completed' | 'incomplete' | 'not attempted' | 'unknown';
type Success = 'passed' | 'failed' | 'unknown';
interface ScoreInfo {
  /** 0–100, or null when no usable score was reported (never treated as 0). */
  percent: number | null;
  source: 'raw' | 'scaled' | null;
  note: string;
}
interface Tracking {
  completion: Completion;
  success: Success;
  score: ScoreInfo;
  source: Record<string, string | null>;
}
interface GradebookUpdate {
  completion: Completion | null;
  success: Success | null;
  scorePercent: number | null;
}

/* ---------- Runtime ---------- */
type RuntimeCall = 'Initialize' | 'SetValue' | 'Commit' | 'Terminate';
type RuntimePhase = 'new' | 'running' | 'done';
type CmiData = Record<string, string>;

interface RuntimeEvent {
  call: RuntimeCall;
  element?: string;
  value?: string;
  version: ScormVersion;
  snapshot: CmiData;
  tracking: Tracking;
}
interface RuntimeOptions {
  learnerId?: string;
  learnerName?: string;
  masteryScore?: string | null;
  onEvent?: (event: RuntimeEvent) => void;
}

/** Values the SCO may pass; the runtime coerces them to strings like an LMS would. */
type ScormArg = string | number | null | undefined;

/** SCORM 1.2 run-time API (window.API). */
interface Scorm12Api {
  LMSInitialize(param?: ScormArg): 'true' | 'false';
  LMSFinish(param?: ScormArg): 'true' | 'false';
  LMSGetValue(element: ScormArg): string;
  LMSSetValue(element: ScormArg, value: ScormArg): 'true' | 'false';
  LMSCommit(param?: ScormArg): 'true' | 'false';
  LMSGetLastError(): string;
  LMSGetErrorString(code: ScormArg): string;
  LMSGetDiagnostic(code?: ScormArg): string;
}
/** SCORM 2004 run-time API (window.API_1484_11). */
interface Scorm2004Api {
  Initialize(param?: ScormArg): 'true' | 'false';
  Terminate(param?: ScormArg): 'true' | 'false';
  GetValue(element: ScormArg): string;
  SetValue(element: ScormArg, value: ScormArg): 'true' | 'false';
  Commit(param?: ScormArg): 'true' | 'false';
  GetLastError(): string;
  GetErrorString(code: ScormArg): string;
  GetDiagnostic(code?: ScormArg): string;
}

interface ScormRuntimeBase {
  data(): CmiData;
  phase(): RuntimePhase;
  tracking(): Tracking;
}
type ScormRuntime =
  | (ScormRuntimeBase & { version: '1.2'; api: Scorm12Api })
  | (ScormRuntimeBase & { version: '2004'; api: Scorm2004Api });

/* ---------- Admin ⇄ player postMessage protocol ---------- */
type AdminToPlayerMessage =
  | { type: 'lu-preview-load'; attemptId: string; zip: ArrayBuffer }
  | { type: 'lu-preview-end'; attemptId?: undefined };

type PlayerToAdminMessage =
  | { type: 'lu-player-ready'; attemptId?: undefined }
  | { type: 'lu-preview-started'; attemptId: string; version: ScormVersion; launch: string | null }
  | { type: 'lu-preview-error'; attemptId: string | undefined; message: string }
  | { type: 'lu-runtime'; attemptId: string; call: RuntimeCall; element?: string; value?: string; tracking: Tracking };
