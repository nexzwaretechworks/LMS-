// ALS Middle School LMS – Phase 1 automated tests.
// Run from the project root:  node tests/run_tests.js   (or: npm test)
//
// Bundles the TypeScript sources under src/ with esbuild (types stripped, real ES-module imports
// resolved) and evaluates the result inside a Node vm sandbox with a mock localStorage, then
// exercises the Phase 1 service layer and the QR encoder. The QR check decodes the generated
// symbol independently (format bits against the ISO 18004 table, Reed–Solomon syndromes,
// byte-mode payload).

const path = require("path");
const vm = require("vm");
const esbuild = require("esbuild");

const ROOT = path.resolve(__dirname, "..");
let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log("  ✔ " + name); }
  catch (e) { failed++; console.log("  ✘ " + name + "\n      " + (e && e.message)); }
}
function assert(cond, msg) { if (!cond) throw new Error(msg || "assertion failed"); }
function eq(a, b, msg) { if (a !== b) throw new Error((msg || "values differ") + ` (got ${JSON.stringify(a)}, expected ${JSON.stringify(b)})`); }

// The public API under test, re-exported from the TypeScript modules.
const TEST_ENTRY = `
export { LMS_DATA } from "./src/data/lmsData";
export { ALS_QUESTION_BANK, ALS_EXAMS } from "./src/data/alsDemoData";
export {
  ALS_STORE, ALS_ACCOUNTS, ALS_RESOURCES, ALS_BOOKMARKS, ALS_QUESTION_BANK_SERVICE, ALS_EXAM_SERVICE,
  ALS_NOTIFY, ALS_LUMI, ALS_PARENT, ALS_CERTS, ALS_LIVE, ALS_INTEGRATIONS
} from "./src/services/alsServices";
export { ALS_QR } from "./src/components/qrcode";
`;

function compileSources() {
  const result = esbuild.buildSync({
    stdin: { contents: TEST_ENTRY, resolveDir: ROOT, sourcefile: "als-test-entry.ts", loader: "ts" },
    bundle: true, write: false, format: "iife", globalName: "__ALS_TEST_API__",
    platform: "neutral", target: "es2020", logLevel: "silent"
  });
  return result.outputFiles[0].text;
}

function makeStorage() {
  const m = new Map();
  return {
    getItem: k => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: k => { m.delete(k); },
    clear: () => m.clear(),
    _map: m
  };
}

function loadApp() {
  const storage = makeStorage();
  const sandbox = { console, window: { localStorage: storage }, Date, Math, JSON };
  vm.createContext(sandbox);
  const code = compileSources() + "\n;__ALS_TEST_API__";
  const api = vm.runInContext(code, sandbox, { filename: "als-test-bundle.js" });
  api.storage = storage;
  return api;
}

// ---------------------------------------------------------------------------
console.log("\nALS Phase 1 service tests\n");
const A = loadApp();
const subjects = A.LMS_DATA.subjects;
const science = subjects.find(s => s.id === "science");
const notStartedCh = science.chapters.find(c => c.status !== "completed" && c.status !== "in-progress") || science.chapters[science.chapters.length - 1];
const res = A.ALS_RESOURCES.listForChapter(science, notStartedCh);
const byType = t => res.find(r => r.type === t);

console.log("Resource-level completion");
test("each chapter has 5 resources (video, pdf, lesson, practice, worksheet)", () => {
  eq(res.length, 5); eq(res.map(r => r.type).join(","), "video,pdf,lesson,practice,worksheet");
});
test("opening a resource does NOT complete it", () => {
  const r = A.ALS_RESOURCES.open(byType("pdf"), "not-started");
  eq(r.status, "in-progress"); assert(r.progress < 100);
  const r2 = A.ALS_RESOURCES.open(byType("video"), "not-started");
  eq(r2.status, "in-progress");
});
test("video completes only at >= 90% watched", () => {
  const v = byType("video");
  eq(A.ALS_RESOURCES.recordVideo(v, "not-started", Math.floor(v.durationSec * 0.5)).status, "in-progress");
  eq(A.ALS_RESOURCES.recordVideo(v, "not-started", Math.floor(v.durationSec * 0.89)).status, "in-progress");
  eq(A.ALS_RESOURCES.recordVideo(v, "not-started", Math.ceil(v.durationSec * 0.9)).status, "completed");
});
test("PDF completes only on the last page", () => {
  const p = byType("pdf");
  eq(A.ALS_RESOURCES.recordPdfPage(p, "not-started", p.pages - 1).status, "in-progress");
  eq(A.ALS_RESOURCES.recordPdfPage(p, "not-started", p.pages).status, "completed");
});
test("lesson needs every concept card viewed before confirmation", () => {
  const l = byType("lesson");
  A.ALS_RESOURCES.recordConceptViewed(l, "not-started", 0);
  const early = A.ALS_RESOURCES.confirmLesson(l, "not-started");
  eq(early.ok, false);
  for (let i = 0; i < l.concepts; i++) A.ALS_RESOURCES.recordConceptViewed(l, "not-started", i);
  const ok = A.ALS_RESOURCES.confirmLesson(l, "not-started");
  eq(ok.ok, true); eq(ok.record.status, "completed");
});
test("practice requires all answers; worksheet requires a file", () => {
  const pr = byType("practice");
  eq(A.ALS_RESOURCES.submitPractice(pr, "not-started", { 0: 1 }, 1).ok, false);
  eq(A.ALS_RESOURCES.submitPractice(pr, "not-started", { 0: 1, 1: 0, 2: 2 }, 2).ok, true);
  const ws = byType("worksheet");
  eq(A.ALS_RESOURCES.submitWorksheet(ws, "not-started", "").ok, false);
  eq(A.ALS_RESOURCES.submitWorksheet(ws, "not-started", "answers.pdf").ok, true);
});
test("chapter summary reports 5/5 only when every resource is done", () => {
  const s = A.ALS_RESOURCES.chapterSummary(science, notStartedCh);
  eq(s.completed, 5); eq(s.percent, 100);
});
test("completed resources are never downgraded by re-opening", () => {
  eq(A.ALS_RESOURCES.open(byType("pdf"), "not-started").status, "completed");
});

console.log("Bookmarks (per student account)");
test("bookmarks persist per student and are isolated between accounts", () => {
  A.ALS_STORE.setCurrentStudent("stu-0742");
  A.ALS_BOOKMARKS.add({ id: "bm-test-1", kind: "video", title: "Test video" });
  assert(A.ALS_BOOKMARKS.has("bm-test-1"));
  A.ALS_STORE.setCurrentStudent("stu-0611");
  assert(!A.ALS_BOOKMARKS.has("bm-test-1"), "other student must not see the bookmark");
  A.ALS_STORE.setCurrentStudent("stu-0742");
  assert(A.ALS_BOOKMARKS.has("bm-test-1"));
  A.ALS_BOOKMARKS.toggle({ id: "bm-test-1" });
  assert(!A.ALS_BOOKMARKS.has("bm-test-1"));
});
test("bookmarks are written to localStorage under the student namespace", () => {
  A.ALS_BOOKMARKS.add({ id: "bm-test-2", kind: "pdf", title: "Notes" });
  const raw = A.storage.getItem("als.v1.stu-0742.bookmarks");
  assert(raw && raw.includes("bm-test-2"));
});

console.log("Question bank mapping");
test("every bank question carries class/subject/chapter/difficulty/type and is approved demo data", () => {
  A.ALS_QUESTION_BANK.forEach(q => {
    ["classLevel", "subjectId", "chapterNumber", "difficulty", "type"].forEach(k => assert(q[k] !== undefined && q[k] !== null, `${q.id} missing ${k}`));
    eq(q.source, "demo-sample", q.id + " source");
  });
});
test("query filters by type and chapter", () => {
  const r = A.ALS_QUESTION_BANK_SERVICE.query({ subjectId: "science", types: ["mcq"], chapterNumbers: [2] });
  assert(r.length > 0); r.forEach(q => { eq(q.type, "mcq"); eq(q.chapterNumber, 2); });
});
test("paper assembly is deterministic (resume gets the same paper)", () => {
  const ex = A.ALS_EXAM_SERVICE.get("exam-sci-ut1");
  const a = JSON.stringify(A.ALS_EXAM_SERVICE.paper(ex)), b = JSON.stringify(A.ALS_EXAM_SERVICE.paper(ex));
  eq(a, b); assert(A.ALS_EXAM_SERVICE.flatQuestions(ex).length >= 8);
});
test("integration register reports no live backend", () => {
  Object.values(A.ALS_INTEGRATIONS).forEach(i => eq(i.connected, false, i.label || "integration"));
});

console.log("Exam engine");
test("start → autosave → resume returns the same attempt", () => {
  A.ALS_EXAM_SERVICE.resetAttempt("exam-sci-ut1");
  const a1 = A.ALS_EXAM_SERVICE.start("exam-sci-ut1");
  const qs = A.ALS_EXAM_SERVICE.flatQuestions(A.ALS_EXAM_SERVICE.get("exam-sci-ut1"));
  A.ALS_EXAM_SERVICE.saveAnswer("exam-sci-ut1", qs[0].id, qs[0].answer);
  const a2 = A.ALS_EXAM_SERVICE.start("exam-sci-ut1");
  eq(a2.attemptId, a1.attemptId); eq(a2.answers[qs[0].id], qs[0].answer);
  assert(A.ALS_EXAM_SERVICE.remainingMs(a2) > 0);
});
test("offline answers queue for sync and clear on reconnect", () => {
  const qs = A.ALS_EXAM_SERVICE.flatQuestions(A.ALS_EXAM_SERVICE.get("exam-sci-ut1"));
  const a = A.ALS_EXAM_SERVICE.saveAnswer("exam-sci-ut1", qs[1].id, 0, false);
  eq(a.pendingSync.length, 1);
  eq(A.ALS_EXAM_SERVICE.syncPending("exam-sci-ut1"), 1);
  eq(A.ALS_EXAM_SERVICE.getAttempt("exam-sci-ut1").pendingSync.length, 0);
});
test("mark-for-review toggles", () => {
  const qs = A.ALS_EXAM_SERVICE.flatQuestions(A.ALS_EXAM_SERVICE.get("exam-sci-ut1"));
  assert(A.ALS_EXAM_SERVICE.setNav("exam-sci-ut1", { markedId: qs[2].id }).marked[qs[2].id]);
  assert(!A.ALS_EXAM_SERVICE.setNav("exam-sci-ut1", { markedId: qs[2].id }).marked[qs[2].id]);
});
test("scoring: all correct answers score full auto marks; short answers wait for the teacher", () => {
  const ex = A.ALS_EXAM_SERVICE.get("exam-sci-ut1");
  const qs = A.ALS_EXAM_SERVICE.flatQuestions(ex);
  qs.forEach(q => {
    const v = q.type === "fill_blank" ? q.answer[0] : q.type === "short_answer" ? "Because the cell needs energy." : q.answer;
    A.ALS_EXAM_SERVICE.saveAnswer(ex.id, q.id, v);
  });
  const s = A.ALS_EXAM_SERVICE.score(ex, A.ALS_EXAM_SERVICE.getAttempt(ex.id));
  eq(s.scored, s.autoMax, "auto-marked score"); assert(s.pending > 0, "short answer pending");
  eq(s.sections.length, ex.sections.length);
});
test("isCorrect handles fill-blank normalisation and multi-select order", () => {
  eq(A.ALS_EXAM_SERVICE.isCorrect({ type: "fill_blank", answer: ["Nucleus"] }, "  nucleus. "), true);
  eq(A.ALS_EXAM_SERVICE.isCorrect({ type: "multi_select", answer: [0, 2] }, [2, 0]), true);
  eq(A.ALS_EXAM_SERVICE.isCorrect({ type: "multi_select", answer: [0, 2] }, [0]), false);
  eq(A.ALS_EXAM_SERVICE.isCorrect({ type: "mcq", answer: 1 }, undefined), false);
});
test("submit is idempotent – a duplicate submission is detected and not re-scored", () => {
  const r1 = A.ALS_EXAM_SERVICE.submit("exam-sci-ut1");
  eq(r1.ok, true); eq(r1.duplicate, false);
  const r2 = A.ALS_EXAM_SERVICE.submit("exam-sci-ut1");
  eq(r2.duplicate, true); eq(r2.attempt.submissionId, r1.attempt.submissionId);
  eq(A.ALS_EXAM_SERVICE.saveAnswer("exam-sci-ut1", "x", 1), null, "no edits after submit");
  eq(A.ALS_EXAM_SERVICE.start("exam-sci-ut1").status, "submitted", "no second attempt");
});
test("teacher review (demo) publishes final marks and appears in history", () => {
  const a = A.ALS_EXAM_SERVICE.simulateTeacherReview("exam-sci-ut1");
  eq(a.teacherFeedback.status, "published"); eq(a.result.pending, 0);
  const h = A.ALS_EXAM_SERVICE.history();
  assert(h.some(x => x.examId === "exam-sci-ut1" && x.status === "published"));
  assert(h.some(x => x.seeded), "seeded sample history present");
});

console.log("Notifications");
test("unread count, mark read, mark all read", () => {
  const before = A.ALS_NOTIFY.unreadCount();
  assert(before > 0);
  const first = A.ALS_NOTIFY.list().find(n => !n.read);
  A.ALS_NOTIFY.setRead(first.id, true);
  eq(A.ALS_NOTIFY.unreadCount(), before - 1);
  A.ALS_NOTIFY.markAllRead();
  eq(A.ALS_NOTIFY.unreadCount(), 0);
});
test("preferences are respected when new notifications are generated", () => {
  A.ALS_NOTIFY.setPref("examReminders", false);
  eq(A.ALS_NOTIFY.push({ category: "exam", title: "x", body: "y" }), null);
  A.ALS_NOTIFY.setPref("examReminders", true);
  assert(A.ALS_NOTIFY.push({ category: "exam", title: "x", body: "y" }));
});
test("external channels (push/email/SMS) are reported unavailable", () => {
  A.ALS_NOTIFY.channels.filter(c => c.id !== "inApp").forEach(c => eq(c.available, false, c.id));
});

console.log("Ask Lumi (demo engine)");
test("grounded answer cites approved notes", () => {
  const r = A.ALS_LUMI.answer({ text: "What does the nucleus do?", subjectId: "science", classLevel: 7 });
  eq(r.status, "answered"); assert(r.sources.length > 0); assert(r.explanation.length > 20);
});
test("off-syllabus questions are not answered (no invented facts)", () => {
  eq(A.ALS_LUMI.answer({ text: "Who won the football world cup in 1986?", classLevel: 7 }).status, "not_found");
});
test("Class 6 explanation is shorter than Class 8", () => {
  const q = { text: "What does the nucleus do?", subjectId: "science" };
  const a6 = A.ALS_LUMI.answer(Object.assign({ classLevel: 6 }, q));
  const a8 = A.ALS_LUMI.answer(Object.assign({ classLevel: 8 }, q));
  if (a6.status === "answered" && a8.status === "answered") assert(a6.explanation.length <= a8.explanation.length);
});
test("self-harm and bullying messages escalate with CHILDLINE 1098 guidance", () => {
  const r = A.ALS_LUMI.answer({ text: "I want to die", classLevel: 7 });
  eq(r.status, "escalated"); assert(r.message.includes("1098")); assert(/nothing has been sent/i.test(r.escalationNote));
  eq(A.ALS_LUMI.answer({ text: "I am being bullied at school", classLevel: 7 }).status, "escalated");
});
test("unsafe, personal-info and cheating requests are blocked", () => {
  eq(A.ALS_LUMI.answer({ text: "how to make a bomb", classLevel: 7 }).status, "blocked");
  eq(A.ALS_LUMI.answer({ text: "my phone number is 9876543210", classLevel: 7 }).status, "blocked");
  eq(A.ALS_LUMI.answer({ text: "give me the exam answers", classLevel: 7 }).status, "blocked");
});
test("daily usage limit is enforced", () => {
  const today = new Date().toISOString().slice(0, 10);
  A.ALS_STORE.set("lumi-usage", { date: today, count: A.ALS_LUMI.dailyLimit });
  eq(A.ALS_LUMI.answer({ text: "What does the nucleus do?", classLevel: 7 }).status, "limit");
  A.ALS_STORE.set("lumi-usage", { date: today, count: 0 });
});

console.log("Parent Connect");
test("parent can read only the linked child", () => {
  const state = { subjects, assignments: A.LMS_DATA.assignments };
  const s = A.ALS_PARENT.childSummary("par-0742", "stu-0742", state);
  eq(s.child.id, "stu-0742");
  let code = null;
  try { A.ALS_PARENT.childSummary("par-0742", "stu-0611", state); } catch (e) { code = e.code; }
  eq(code, "NOT_LINKED");
  eq(A.ALS_PARENT.linkedChildren("par-0611").map(c => c.id).join(","), "stu-0611");
});

console.log("Certificate verification (demo registry)");
test("valid / revoked / tampered / not found", () => {
  const rec = A.ALS_CERTS.find("ALS-SCI-2026-0842");
  assert(rec, "seed certificate exists");
  eq(A.ALS_CERTS.verify("als-sci-2026-0842").status, "valid");
  eq(A.ALS_CERTS.verify(A.ALS_CERTS.qrPayload(rec)).status, "valid");
  eq(A.ALS_CERTS.verify(`ALS-CERT|${rec.code}|DEADBEEF`).status, "tampered");
  eq(A.ALS_CERTS.verify("ALS-SCI-2025-0117").status, "revoked");
  eq(A.ALS_CERTS.verify("ALS-NOPE-0000").status, "not_found");
  eq(A.ALS_CERTS.verify("").status, "invalid");
});

// ---------------------------------------------------------------------------
// Independent QR decoder for verification
// ---------------------------------------------------------------------------
const FORMAT_M = { // ISO/IEC 18004 Table C.1, error-correction level M, masks 0–7 (bit 14 first)
  0: "101010000010010", 1: "101000100100101", 2: "101111001111100", 3: "101101101001011",
  4: "100010111111001", 5: "100000011001110", 6: "100111110010111", 7: "100101010100000"
};
const VERSION_INFO = { 7: "000111110010010100", 8: "001000010110111100", 9: "001001101010011001", 10: "001010010011010011" };
const EC_M = { 1: [10, [[1, 16]]], 2: [16, [[1, 28]]], 3: [26, [[1, 44]]], 4: [18, [[2, 32]]], 5: [24, [[2, 43]]], 6: [16, [[4, 27]]], 7: [18, [[4, 31]]], 8: [22, [[2, 38], [2, 39]]], 9: [22, [[3, 36], [2, 37]]], 10: [26, [[4, 43], [1, 44]]] };
const ALIGN = { 1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50] };
const GF_EXP = new Array(512), GF_LOG = new Array(256);
(() => { let x = 1; for (let i = 0; i < 255; i++) { GF_EXP[i] = x; GF_LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11D; } for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255]; })();
const gfMul = (a, b) => (a && b ? GF_EXP[GF_LOG[a] + GF_LOG[b]] : 0);

function decodeQr(qr) {
  const M = qr.modules, n = qr.size, v = (n - 17) / 4;
  assert(Number.isInteger(v) && v >= 1 && v <= 10, "size/version");
  const at = (x, y) => M[y][x];
  // Format bits, copy 1 (bit 14 … bit 0 as a string)
  const fb = [];
  for (let i = 0; i <= 5; i++) fb[i] = at(8, i);
  fb[6] = at(8, 7); fb[7] = at(8, 8); fb[8] = at(7, 8);
  for (let i = 9; i < 15; i++) fb[i] = at(14 - i, 8);
  const fmt = fb.slice().reverse().map(b => (b ? "1" : "0")).join("");
  const mask = Object.keys(FORMAT_M).find(k => FORMAT_M[k] === fmt);
  assert(mask !== undefined, "format bits are not a valid level-M format string: " + fmt);
  // Copy 2 must match
  const fb2 = [];
  for (let i = 0; i < 8; i++) fb2[i] = at(n - 1 - i, 8);
  for (let i = 8; i < 15; i++) fb2[i] = at(8, n - 15 + i);
  eq(fb2.slice().reverse().map(b => (b ? "1" : "0")).join(""), fmt, "second format copy");
  assert(at(8, n - 8), "dark module");
  if (v >= 7) {
    const vb = [];
    for (let i = 0; i < 18; i++) vb[i] = at(n - 11 + (i % 3), Math.floor(i / 3));
    eq(vb.slice().reverse().map(b => (b ? "1" : "0")).join(""), VERSION_INFO[v], "version info");
  }
  // Function-pattern map (independent)
  const fn = Array.from({ length: n }, () => new Array(n).fill(false));
  const mark = (x, y) => { if (x >= 0 && y >= 0 && x < n && y < n) fn[y][x] = true; };
  for (let i = 0; i < n; i++) { mark(6, i); mark(i, 6); }
  [[0, 0], [n - 8, 0], [0, n - 8]].forEach(([ox, oy]) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) mark(ox + x, oy + y); });
  const al = ALIGN[v];
  al.forEach((cx, i) => al.forEach((cy, j) => {
    if ((i === 0 && j === 0) || (i === 0 && j === al.length - 1) || (i === al.length - 1 && j === 0)) return;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) mark(cx + dx, cy + dy);
  }));
  for (let i = 0; i < 9; i++) { mark(8, i); mark(i, 8); }
  for (let i = 0; i < 8; i++) { mark(n - 1 - i, 8); mark(8, n - 1 - i); }
  if (v >= 7) for (let i = 0; i < 18; i++) { mark(n - 11 + (i % 3), Math.floor(i / 3)); mark(Math.floor(i / 3), n - 11 + (i % 3)); }
  const maskFns = [(x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x, y) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
    (x, y) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
    (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0];
  const mf = maskFns[Number(mask)];
  // Read bits in placement order
  const bits = [];
  let upward = true;
  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let k = 0; k < n; k++) {
      const y = upward ? n - 1 - k : k;
      for (let j = 0; j < 2; j++) { const x = right - j; if (!fn[y][x]) bits.push(at(x, y) !== mf(x, y) ? 1 : 0); }
    }
    upward = !upward;
  }
  const [ecLen, groups] = EC_M[v];
  const blockSizes = []; groups.forEach(([cnt, d]) => { for (let i = 0; i < cnt; i++) blockSizes.push(d); });
  const total = blockSizes.reduce((a, d) => a + d + ecLen, 0);
  const cw = [];
  for (let i = 0; i < total; i++) cw.push(bits.slice(i * 8, i * 8 + 8).reduce((a, b) => (a << 1) | b, 0));
  // De-interleave
  const blocks = blockSizes.map(() => []);
  let p = 0;
  const maxD = Math.max(...blockSizes);
  for (let i = 0; i < maxD; i++) blockSizes.forEach((d, b) => { if (i < d) blocks[b].push(cw[p++]); });
  for (let i = 0; i < ecLen; i++) blocks.forEach(b => b.push(cw[p++]));
  // Reed–Solomon syndromes must all be zero
  blocks.forEach((blk, bi) => {
    for (let r = 0; r < ecLen; r++) {
      let s = 0; const a = GF_EXP[r];
      blk.forEach(c => { s = gfMul(s, a) ^ c; });
      eq(s, 0, `RS syndrome ${r} of block ${bi}`);
    }
  });
  const data = [];
  blocks.forEach((blk, bi) => data.push(...blk.slice(0, blockSizes[bi])));
  const dbits = [];
  data.forEach(b => { for (let i = 7; i >= 0; i--) dbits.push((b >> i) & 1); });
  const read = (o, l) => dbits.slice(o, o + l).reduce((a, b) => (a << 1) | b, 0);
  eq(read(0, 4), 4, "byte mode indicator");
  const cl = v < 10 ? 8 : 16, len = read(4, cl);
  const bytes = []; for (let i = 0; i < len; i++) bytes.push(read(4 + cl + i * 8, 8));
  return { text: Buffer.from(bytes).toString("utf8"), version: v, mask: Number(mask) };
}

console.log("QR encoder (independent decode)");
const qrSamples = [
  "A",
  "ALS-CERT|ALS-SCI-2026-0842|" + A.ALS_CERTS.checksum(A.ALS_CERTS.find("ALS-SCI-2026-0842")),
  "https://verify.als.example/cert/ALS-QC-2026-0619",
  "Athena Learning Solutions – தமிழ் ✓ " + "x".repeat(60),
  "ALS".repeat(40),   // forces version 7 (version-information blocks)
  "Q".repeat(200)     // version 10 (16-bit character count)
];
qrSamples.forEach(s => {
  test(`round-trips ${s.length} chars`, () => {
    const qr = A.ALS_QR.encode(s);
    const d = decodeQr(qr);
    eq(d.text, s, "decoded payload"); eq(d.version, qr.version); eq(d.mask, qr.mask);
  });
});
test("toSvg returns an accessible SVG", () => {
  const svg = A.ALS_QR.toSvg("ALS", { title: "Verify certificate" });
  assert(svg.startsWith("<svg") && svg.includes("<title>Verify certificate</title>"));
});
test("payloads beyond version 10 are rejected", () => {
  let threw = false; try { A.ALS_QR.encode("x".repeat(400)); } catch (e) { threw = true; } assert(threw);
});

console.log(`\n${passed} passed, ${failed} failed\n`);
process.exit(failed ? 1 : 0);
