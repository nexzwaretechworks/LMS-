// ALS shared UI helpers: official logo (3D presentation), mascot, demo badges,
// bookmark buttons and the resource viewers that drive resource-level completion.

import { ALS_META, ALS_RESOURCES, ALS_BOOKMARKS, ALS_QUESTION_BANK_SERVICE } from '../services/alsServices';
import { ALS_COURSE_NOTES } from '../data/alsDemoData';
import { ICONS } from './icons';
import type { LMSApp } from '../app';
import type { AppState } from '../types/app';
import type {
  Bookmark, BankQuestion, CourseNote, Dict, LearningResource, ProgressStatus, ResourceRecord, Subject, Chapter, Lesson
} from '../types/models';

/** A self-check statement used to pad practice activities when the bank has too few questions. */
interface SelfCheckQuestion {
  id: string;
  type: "self";
  text: string;
  options: string[];
  marks: number;
  answer?: undefined;
}
type PracticeQuestion = BankQuestion | SelfCheckQuestion;

/** Bookmark entry for a learning resource, including how to re-open it. */
export interface ResourceBookmark extends Bookmark {
  kind: string;
  title: string;
  subjectId: string;
  subjectTitle: string;
  chapterNumber: number;
  chapterTitle: string;
  open: { type: "resource"; subjectId: string; chapterNumber: number; resourceType: string };
}

type ChapterStatusArg = ProgressStatus | string | undefined;
type BoundElement = HTMLElement & { __alsBound?: boolean };

const ALS_ESC_MAP: Dict<string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
function alsEsc(s: unknown): string {
  return String(s == null ? "" : s).replace(/[&<>"']/g, c => ALS_ESC_MAP[c]);
}

const alsBookmarkRegistry: Dict<Bookmark> = {};

const ALS_STATUS_LABEL: Dict<string> = { "completed": "Completed", "in-progress": "In progress", "not-started": "Not started" };

export const ALS_UI = {
  esc: alsEsc,

  // Official ALS logo (exact extracted artwork) with the CSS 3D presentation layer
  logo(height: number = 44, extraClass: string = ""): string {
    // Base layer = exact logo artwork; second layer = same artwork brightened and masked by a gradient (soft top-left light).
    return `<span class="als-logo-3d ${extraClass}" style="--als-logo-h:${height}px"><img src="${ALS_META.logo}" alt="ALS – Athena Learning Solutions" draggable="false" /><img class="als-logo-light" src="${ALS_META.logo}" alt="" aria-hidden="true" draggable="false" /></span>`;
  },

  brandLockup(height: number = 46, sub: string = "Middle School • Classes 6–8"): string {
    return `
      <span class="als-brand-lockup">
        ${this.logo(height)}
        <span class="als-brand-text">
          <span class="als-brand-name">Athena Learning Solutions</span>
          <span class="als-brand-sub">${sub}</span>
        </span>
      </span>`;
  },

  mascot(height: number = 120, extraClass: string = "", alt: string = "ALS hedgehog mascot"): string {
    return `<img class="als-mascot ${extraClass}" src="${ALS_META.mascot}" alt="${alt}" style="height:${height}px" draggable="false" />`;
  },

  demoBadge(text: string = "Demo data"): string {
    return `<span class="als-demo-badge" title="${alsEsc(ALS_META.notice)}">${alsEsc(text)}</span>`;
  },

  notice(text: string, tone: string = "info"): string {
    return `<div class="als-notice als-notice-${tone}">${ICONS.infoCircle ? ICONS.infoCircle(16) : "ℹ"}<span>${text}</span></div>`;
  },

  emptyState({ title, text, actionLabel, actionId }: { title: string; text: string; actionLabel?: string; actionId?: string }): string {
    return `
      <div class="als-empty-state">
        ${this.mascot(130, "als-mascot-float")}
        <h3>${alsEsc(title)}</h3>
        <p>${alsEsc(text)}</p>
        ${actionLabel ? `<button class="btn-primary" id="${actionId}">${alsEsc(actionLabel)}</button>` : ""}
      </div>`;
  },

  statusChip(status: string): string {
    return `<span class="als-status-chip als-status-${status}">${ALS_STATUS_LABEL[status] || status}</span>`;
  },

  progressBar(pct: number, tone: string = ""): string {
    return `<div class="als-bar ${tone}"><span style="width:${Math.max(0, Math.min(100, pct))}%"></span></div>`;
  },

  bookmarkIcon(filled: boolean, size: number = 18): string {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${filled ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>`;
  },

  // item: { id, kind, title, subjectId, subjectTitle, chapterNumber, chapterTitle, open: {...} }
  bookmarkButton(item: Bookmark, compact: boolean = false): string {
    alsBookmarkRegistry[item.id] = item;
    const on = ALS_BOOKMARKS.has(item.id);
    return `<button type="button" class="als-bookmark-btn ${on ? "is-on" : ""} ${compact ? "is-compact" : ""}" data-als-bookmark="${alsEsc(item.id)}" aria-pressed="${on}" title="${on ? "Remove bookmark" : "Bookmark this"}">${this.bookmarkIcon(on, compact ? 16 : 18)}${compact ? "" : `<span>${on ? "Bookmarked" : "Bookmark"}</span>`}</button>`;
  },

  bindBookmarkButtons(root: ParentNode | null | undefined, app?: LMSApp | null): void {
    (root || document).querySelectorAll<BoundElement>("[data-als-bookmark]").forEach(btn => {
      if (btn.__alsBound) return;
      btn.__alsBound = true;
      btn.addEventListener("click", e => {
        e.stopPropagation();
        const id = btn.getAttribute("data-als-bookmark");
        const item = alsBookmarkRegistry[id as string];
        if (!item) return;
        const on = ALS_BOOKMARKS.toggle(item);
        btn.classList.toggle("is-on", on);
        btn.setAttribute("aria-pressed", String(on));
        btn.title = on ? "Remove bookmark" : "Bookmark this";
        btn.innerHTML = this.bookmarkIcon(on, btn.classList.contains("is-compact") ? 16 : 18) + (btn.classList.contains("is-compact") ? "" : `<span>${on ? "Bookmarked" : "Bookmark"}</span>`);
        if (app) app.showToast(on ? "Saved to My Bookmarks" : "Removed from My Bookmarks");
      });
    });
  },

  resourceBookmarkItem(r: LearningResource): ResourceBookmark {
    return {
      id: r.id, kind: r.type, title: r.title, subjectId: r.subjectId, subjectTitle: r.subjectTitle,
      chapterNumber: r.chapterNumber, chapterTitle: r.chapterTitle,
      open: { type: "resource", subjectId: r.subjectId, chapterNumber: r.chapterNumber, resourceType: r.type }
    };
  },

  findChapter(state: Pick<AppState, "subjects">, subjectId: string | undefined, chapterNumber: number | string | undefined): { subject: Subject | undefined; chapter: Chapter | undefined } {
    const subject = state.subjects.find(s => s.id === subjectId);
    const chapter = subject && (subject.chapters || []).find(c => c.number === Number(chapterNumber));
    return { subject, chapter };
  },

  // Same lesson-opening behaviour as the chapter list (Screen 04 -> 05)
  openChapterLesson(app: LMSApp, state: AppState, subjectId: string, chapterNum: number): void {
    const { subject, chapter } = this.findChapter(state, subjectId, chapterNum);
    if (!subject || !chapter) return;
    const isCompleted = chapter.status === "completed";
    state.activeSubjectId = subjectId;
    state.activeChapterNumber = chapterNum;
    const key = `${subjectId}-ch-${chapterNum}`;
    let lesson: Lesson | undefined = state.lessonsCatalog && state.lessonsCatalog[key];
    if (!lesson) {
      lesson = {
        subjectId: subject.id, subjectName: subject.title, chapterNumber: chapterNum,
        chapterTitle: `Chapter ${chapterNum}: ${chapter.title}`, duration: "14:35",
        videoTitle: `${chapter.title} - Core Concepts & Practice`, instructor: "Ms. Revathi • Subject Specialist",
        isCompleted, progress: isCompleted ? 100 : 72, theme: subjectId === "science" && chapterNum === 3 ? "heat" : subjectId,
        description: `Explore the key principles and lesson exercises for ${chapter.title}.`
      } as Lesson;
    }
    lesson.isCompleted = isCompleted;
    state.currentLesson = lesson;
    app.navigateTo("05");
  },

  // Open any tracked resource. Opening never completes it.
  openResource(app: LMSApp, state: AppState, resource: LearningResource, chapterStatus: ChapterStatusArg, onChange?: () => void): void {
    const done = () => { if (typeof onChange === "function") onChange(); };
    if (resource.type === "video") {
      ALS_RESOURCES.open(resource, chapterStatus);
      this.openChapterLesson(app, state, resource.subjectId, resource.chapterNumber);
      return;
    }
    ALS_RESOURCES.open(resource, chapterStatus);
    if (resource.type === "pdf") this._pdfViewer(app, resource, chapterStatus, done);
    else if (resource.type === "lesson") this._lessonViewer(app, resource, chapterStatus, done);
    else if (resource.type === "practice") this._practiceViewer(app, resource, chapterStatus, done);
    else if (resource.type === "worksheet") this._worksheetViewer(app, resource, chapterStatus, done);
    done();
  },

  _notesFor(resource: LearningResource): CourseNote | undefined {
    return ALS_COURSE_NOTES.find(n => n.subjectId === resource.subjectId && n.chapterNumber === resource.chapterNumber);
  },

  _modalRoot(): HTMLElement | null { return document.getElementById("lms-active-modal"); },

  _statusLine(rec: ResourceRecord, rule: string): string {
    return `<div class="als-res-status">${this.statusChip(rec.status)}<span>${rec.status === "completed" ? "Completion recorded." : "Completes when you: " + alsEsc(rule.toLowerCase()) + "."}</span></div>`;
  },

  _pdfViewer(app: LMSApp, resource: LearningResource, chapterStatus: ChapterStatusArg, done: () => void): void {
    const pages = resource.pages || 10;
    const notes = this._notesFor(resource);
    let rec = ALS_RESOURCES.get(resource, chapterStatus);
    let page = Math.min(pages, Math.max(1, rec.page || 1));
    const pageBody = (p: number): string => {
      const sec = notes && notes.sections[(p - 1) % notes.sections.length];
      return sec
        ? `<h4>${alsEsc(sec.heading)}</h4><p>${alsEsc(sec.text)}</p>`
        : `<h4>${alsEsc(resource.chapterTitle)} – page ${p}</h4><p>Sample page content for this demo. The approved PDF will be served from secure ALS content storage.</p>`;
    };
    let celebrated = false;
    const paint = () => {
      rec = ALS_RESOURCES.recordPdfPage(resource, chapterStatus, page);
      const root = this._modalRoot();
      if (!root) return;
      root.querySelector(".als-pdf-page")!.innerHTML = `<div class="als-pdf-sheet"><div class="als-pdf-head">${this.logo(22)}<span>${alsEsc(resource.subjectTitle)} • ${alsEsc(resource.chapterTitle)}</span></div>${pageBody(page)}<div class="als-pdf-lines"><i></i><i></i><i></i></div></div>`;
      root.querySelector(".als-pdf-count")!.textContent = `Page ${page} of ${pages}`;
      root.querySelector(".als-pdf-progress")!.innerHTML = this.progressBar(rec.progress) + this._statusLine(rec, resource.rule);
      root.querySelector<HTMLButtonElement>("#als-pdf-prev")!.disabled = page <= 1;
      root.querySelector<HTMLButtonElement>("#als-pdf-next")!.textContent = page >= pages ? "Finished" : "Next page ›";
      root.querySelector<HTMLButtonElement>("#als-pdf-next")!.disabled = page >= pages;
      done();
      if (rec.status === "completed" && page >= pages && !celebrated) { celebrated = true; app.showToast("PDF completed – you reached the last page", "success"); }
    };
    app.showModal(`
      <div class="als-viewer">
        <div class="als-viewer-head"><div><span class="als-kicker">Chapter notes (PDF) • ${this.demoBadge("Sample pages")}</span><h3>${alsEsc(resource.title)}</h3></div>${this.bookmarkButton(this.resourceBookmarkItem(resource), true)}</div>
        <div class="als-pdf-page"></div>
        <div class="als-viewer-nav"><button class="btn-secondary" id="als-pdf-prev">‹ Previous</button><span class="als-pdf-count"></span><button class="btn-primary" id="als-pdf-next">Next page ›</button></div>
        <div class="als-pdf-progress"></div>
      </div>`);
    const root = this._modalRoot()!;
    this.bindBookmarkButtons(root, app);
    root.querySelector("#als-pdf-prev")!.addEventListener("click", () => { if (page > 1) { page--; paint(); } });
    root.querySelector("#als-pdf-next")!.addEventListener("click", () => { if (page < pages) { page++; paint(); } });
    paint();
  },

  _lessonViewer(app: LMSApp, resource: LearningResource, chapterStatus: ChapterStatusArg, done: () => void): void {
    const notes = this._notesFor(resource);
    const n = resource.concepts || 5;
    const cards: { h: string; t: string }[] = [];
    for (let i = 0; i < n; i++) {
      const sec = notes && notes.sections[i % notes.sections.length];
      cards.push(sec ? { h: sec.heading, t: sec.text } : { h: `Key idea ${i + 1}`, t: `Sample concept card ${i + 1} for ${resource.chapterTitle}. Approved lesson content will load from ALS content storage.` });
    }
    let idx = 0;
    const paint = () => {
      const rec = ALS_RESOURCES.recordConceptViewed(resource, chapterStatus, idx);
      const root = this._modalRoot();
      if (!root) return;
      const viewed = rec.viewed || [];
      root.querySelector(".als-lesson-card")!.innerHTML = `<span class="als-kicker">Concept ${idx + 1} of ${n}</span><h4>${alsEsc(cards[idx].h)}</h4><p>${alsEsc(cards[idx].t)}</p>`;
      root.querySelector(".als-lesson-dots")!.innerHTML = cards.map((_, i) => `<button class="als-dot ${i === idx ? "is-current" : ""} ${viewed.includes(i) ? "is-seen" : ""}" data-i="${i}" aria-label="Concept ${i + 1}"></button>`).join("");
      root.querySelectorAll(".als-dot").forEach(d => d.addEventListener("click", () => { idx = Number(d.getAttribute("data-i")); paint(); }));
      const all = viewed.length >= n;
      const btn = root.querySelector<HTMLButtonElement>("#als-lesson-complete")!;
      btn.disabled = !all || rec.status === "completed";
      btn.textContent = rec.status === "completed" ? "Lesson completed ✓" : all ? "Mark lesson complete" : `View all cards (${viewed.length}/${n})`;
      root.querySelector(".als-lesson-progress")!.innerHTML = this.progressBar(rec.status === "completed" ? 100 : rec.progress) + this._statusLine(rec, resource.rule);
      done();
    };
    app.showModal(`
      <div class="als-viewer">
        <div class="als-viewer-head"><div><span class="als-kicker">Key concepts lesson</span><h3>${alsEsc(resource.title)}</h3></div>${this.bookmarkButton(this.resourceBookmarkItem(resource), true)}</div>
        <div class="als-lesson-card"></div>
        <div class="als-lesson-dots"></div>
        <div class="als-viewer-nav"><button class="btn-secondary" id="als-lesson-prev">‹ Previous</button><button class="btn-secondary" id="als-lesson-next">Next ›</button></div>
        <div class="als-lesson-progress"></div>
        <button class="btn-primary" id="als-lesson-complete" style="width:100%;margin-top:10px">Mark lesson complete</button>
      </div>`);
    const root = this._modalRoot()!;
    this.bindBookmarkButtons(root, app);
    root.querySelector("#als-lesson-prev")!.addEventListener("click", () => { idx = (idx + n - 1) % n; paint(); });
    root.querySelector("#als-lesson-next")!.addEventListener("click", () => { idx = (idx + 1) % n; paint(); });
    root.querySelector("#als-lesson-complete")!.addEventListener("click", () => {
      const r = ALS_RESOURCES.confirmLesson(resource, chapterStatus);
      if (!r.ok) { app.showToast(r.reason as string); return; }
      app.showToast("Key concepts lesson completed", "success");
      paint();
    });
    paint();
  },

  _practiceQuestions(resource: LearningResource): PracticeQuestion[] {
    const q: PracticeQuestion[] = ALS_QUESTION_BANK_SERVICE.query({ subjectId: resource.subjectId, chapterNumbers: [resource.chapterNumber], types: ["mcq", "true_false"] }).slice(0, resource.questions || 3);
    while (q.length < (resource.questions || 3)) {
      const i = q.length + 1;
      q.push({ id: `${resource.id}.self${i}`, type: "self", text: i === 1 ? `I can explain the main idea of "${resource.chapterTitle}" in my own words.` : i === 2 ? "I can give one real-life example from this chapter." : "I know which part of this chapter I need to revise.", options: ["Yes", "Not yet"], marks: 0 });
    }
    return q;
  },

  _practiceViewer(app: LMSApp, resource: LearningResource, chapterStatus: ChapterStatusArg, done: () => void): void {
    const qs = this._practiceQuestions(resource);
    let rec = ALS_RESOURCES.get(resource, chapterStatus);
    const answers = Object.assign({}, rec.answers || {});
    const paint = () => {
      const root = this._modalRoot();
      if (!root) return;
      const submitted = rec.status === "completed";
      root.querySelector(".als-practice-list")!.innerHTML = qs.map((q, qi) => {
        const opts: string[] = q.type === "true_false" ? ["True", "False"] : (q.options || []);
        return `<div class="als-practice-q"><div class="als-practice-text"><b>Q${qi + 1}.</b> ${alsEsc(q.text)} ${q.type === "self" ? `<em>(self-check)</em>` : ""}</div>
          <div class="als-practice-opts">${opts.map((o, oi) => {
            const val = q.type === "true_false" ? (oi === 0) : oi;
            const chosen = answers[q.id] !== undefined && String(answers[q.id]) === String(val);
            let cls = chosen ? "is-chosen" : "";
            if (submitted && q.type !== "self") {
              const correct = q.type === "true_false" ? val === q.answer : val === q.answer;
              if (correct) cls += " is-correct"; else if (chosen) cls += " is-wrong";
            }
            return `<button class="als-opt ${cls}" data-q="${qi}" data-v="${String(val)}" ${submitted ? "disabled" : ""}>${alsEsc(o)}</button>`;
          }).join("")}</div></div>`;
      }).join("");
      root.querySelectorAll(".als-opt").forEach(b => b.addEventListener("click", () => {
        const q = qs[Number(b.getAttribute("data-q"))];
        const raw = b.getAttribute("data-v");
        answers[q.id] = q.type === "true_false" ? raw === "true" : Number(raw);
        rec = ALS_RESOURCES.recordPracticeAnswer(resource, chapterStatus, answers);
        paint();
      }));
      const n = Object.keys(answers).length;
      const btn = root.querySelector<HTMLButtonElement>("#als-practice-submit")!;
      btn.disabled = submitted || n < qs.length;
      btn.textContent = submitted ? `Submitted • score ${rec.score || "–"}` : n < qs.length ? `Answer all questions (${n}/${qs.length})` : "Submit practice";
      root.querySelector(".als-practice-progress")!.innerHTML = this.progressBar(submitted ? 100 : rec.progress || 0) + `<div class="als-res-status">${this.statusChip(rec.status)}<span>${submitted ? "Completion recorded." : n ? "Attempted – submit all answers to complete." : "Not attempted yet."}</span></div>`;
      done();
    };
    app.showModal(`
      <div class="als-viewer">
        <div class="als-viewer-head"><div><span class="als-kicker">Practice activity • ${this.demoBadge("Demo questions")}</span><h3>${alsEsc(resource.title)}</h3></div>${this.bookmarkButton(this.resourceBookmarkItem(resource), true)}</div>
        <div class="als-practice-list"></div>
        <div class="als-practice-progress"></div>
        <button class="btn-primary" id="als-practice-submit" style="width:100%;margin-top:10px">Submit practice</button>
      </div>`);
    const root = this._modalRoot()!;
    this.bindBookmarkButtons(root, app);
    root.querySelector("#als-practice-submit")!.addEventListener("click", () => {
      const scored = qs.filter(q => q.type !== "self");
      const correct = scored.filter(q => String(answers[q.id]) === String(q.answer)).length;
      const r = ALS_RESOURCES.submitPractice(resource, chapterStatus, answers, scored.length ? `${correct} / ${scored.length}` : "self-check");
      if (!r.ok) { app.showToast(r.reason as string); return; }
      rec = r.record as ResourceRecord;
      app.showToast("Practice activity completed", "success");
      paint();
    });
    paint();
  },

  _worksheetViewer(app: LMSApp, resource: LearningResource, chapterStatus: ChapterStatusArg, done: () => void): void {
    let rec = ALS_RESOURCES.get(resource, chapterStatus);
    let fileName: string | null = null;
    app.showModal(`
      <div class="als-viewer">
        <div class="als-viewer-head"><div><span class="als-kicker">Worksheet</span><h3>${alsEsc(resource.title)}</h3></div>${this.bookmarkButton(this.resourceBookmarkItem(resource), true)}</div>
        <p class="als-viewer-text">Complete the worksheet in your notebook, then attach a photo or PDF of your work.</p>
        ${this.notice("Demo: the file stays on this device and is not uploaded. Secure uploads need the ALS content-storage service.")}
        <label class="als-file-drop"><input type="file" id="als-ws-file" accept="image/*,.pdf" /><span id="als-ws-name">${rec.fileName ? "Submitted: " + alsEsc(rec.fileName) : "Choose a file…"}</span></label>
        <div class="als-ws-status"></div>
        <button class="btn-primary" id="als-ws-submit" style="width:100%;margin-top:10px">Submit worksheet</button>
      </div>`);
    const root = this._modalRoot()!;
    this.bindBookmarkButtons(root, app);
    const paint = () => {
      root.querySelector(".als-ws-status")!.innerHTML = this._statusLine(rec, resource.rule);
      const btn = root.querySelector<HTMLButtonElement>("#als-ws-submit")!;
      btn.disabled = rec.status === "completed" || !fileName;
      btn.textContent = rec.status === "completed" ? "Worksheet submitted ✓" : fileName ? "Submit worksheet" : "Attach a file to submit";
    };
    root.querySelector("#als-ws-file")!.addEventListener("change", e => {
      const input = e.target as HTMLInputElement;
      const f = input.files && input.files[0];
      fileName = f ? f.name : null;
      root.querySelector("#als-ws-name")!.textContent = fileName || "Choose a file…";
      paint();
    });
    root.querySelector("#als-ws-submit")!.addEventListener("click", () => {
      const r = ALS_RESOURCES.submitWorksheet(resource, chapterStatus, fileName);
      if (!r.ok) { app.showToast(r.reason as string); return; }
      rec = r.record as ResourceRecord;
      app.showToast("Worksheet submitted", "success");
      paint();
      done();
    });
    paint();
  },

  timeAgo(iso: string): string {
    const t = new Date(iso).getTime();
    if (!t) return "";
    const diff = Date.now() - t;
    if (diff < 0) return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
    const m = Math.floor(diff / 60000);
    if (m < 1) return "Just now";
    if (m < 60) return `${m} min ago`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h} h ago`;
    const d = Math.floor(h / 24);
    if (d < 7) return `${d} day${d > 1 ? "s" : ""} ago`;
    return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  }
};
