// Screen 14: ALS Examinations – native exam engine (frontend demonstration)
// Flow: Exams list -> Instructions -> Exam runner (timer, navigation palette, autosave,
// mark for review, offline/reconnect simulation, resume) -> Submit confirmation ->
// Result with section-wise marks -> Teacher feedback -> Exam history.
// Questions come from ALS_QUESTION_BANK_SERVICE (approved demo questions).

import { ICONS } from '../components/icons';
import { triggerConfetti } from '../components/confetti';
import { ALS_UI } from '../components/alsUi';
import { ALS_EXAM_SERVICE, ALS_QUESTION_BANK_SERVICE, ALS_NOTIFY } from '../services/alsServices';
import type { LMSApp } from '../app';
import type { AppState } from '../types/app';
import type { Dict, Exam, ExamAnswer, ExamAttempt, ExamHistoryEntry, ExamHistorySection, ExamQuestion, QuestionType } from '../types/models';

/** Per-page-load exam session: which attempts were opened in this tab, and the simulated offline flag. */
const alsExamSession: { opened: Dict<boolean>; offline: boolean } = { opened: {}, offline: false };
const ALS_TYPE_LABEL: Record<QuestionType, string> = { mcq: "Multiple choice", true_false: "True / False", multi_select: "Select all that apply", fill_blank: "Fill in the blank", short_answer: "Short answer" };

export function renderExamsScreen(container: HTMLElement, state: AppState, app: LMSApp): void {
  const esc = ALS_UI.esc;
  let view = state.examView || "list";
  let tab = state.examTab || "available";
  let examId: string | null = state.examActiveId || null;
  let timer: ReturnType<typeof setInterval> | null = null;
  let saveDebounce: ReturnType<typeof setTimeout> | null = null;

  const setView = (v: string, id?: string | null): void => {
    view = v; state.examView = v;
    if (id !== undefined) { examId = id; state.examActiveId = id as string; }
    render();
  };

  function stopTimer() { if (timer) { clearInterval(timer); timer = null; } }
  function fmt(ms: number): string {
    const s = Math.max(0, Math.ceil(ms / 1000));
    return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  }

  // Auto-submit any attempt whose time ran out while the student was away
  ALS_EXAM_SERVICE.exams().forEach(ex => {
    const a = ALS_EXAM_SERVICE.getAttempt(ex.id);
    if (a && a.status === "in-progress" && ALS_EXAM_SERVICE.remainingMs(a) <= 0) ALS_EXAM_SERVICE.submit(ex.id, "time-expired");
  });

  function render(): void {
    stopTimer();
    if (view === "instructions") return renderInstructions();
    if (view === "runner") return renderRunner();
    if (view === "result") return renderResult();
    return renderList();
  }

  // ------------------------------------------------------------------ LIST
  function renderList() {
    const exams = ALS_EXAM_SERVICE.exams();
    const history = ALS_EXAM_SERVICE.history();
    const inProgress = exams.filter(e => ALS_EXAM_SERVICE.statusOf(e) === "in-progress");
    container.innerHTML = `
      <div class="screen-container view-enter als-screen">
        <div class="als-page-head">
          <div>
            <h1>Examinations</h1>
            <p>Timed unit and periodic tests set by your teachers. ${ALS_UI.demoBadge("Demo questions")}</p>
          </div>
          <div class="als-head-stats">
            <div><b>${exams.filter(e => ALS_EXAM_SERVICE.statusOf(e) === "open").length}</b><span>Open</span></div>
            <div><b>${exams.filter(e => e.availability === "upcoming").length}</b><span>Upcoming</span></div>
            <div><b>${history.length}</b><span>Results</span></div>
          </div>
        </div>
        ${ALS_UI.notice(`Questions are <b>sample questions labelled as demo data</b>. They are mapped by class, subject, chapter, difficulty and question type so the approved teacher question bank can replace them. ${esc(ALS_QUESTION_BANK_SERVICE.sourceLabel)}.`)}
        ${inProgress.map(e => `
          <div class="als-resume-banner">
            ${ALS_UI.mascot(64)}
            <div><b>You have an exam in progress: ${esc(e.title)}</b><span>${fmt(ALS_EXAM_SERVICE.remainingMs(ALS_EXAM_SERVICE.getAttempt(e.id)!))} left • ${Object.keys(ALS_EXAM_SERVICE.getAttempt(e.id)!.answers).length} answers saved on this device</span></div>
            <button class="btn-primary" data-resume="${e.id}">Resume exam</button>
          </div>`).join("")}
        <div class="tabs-nav-bar">
          <button class="tab-pill-btn ${tab === "available" ? "active" : ""}" data-tab="available">Available & upcoming</button>
          <button class="tab-pill-btn ${tab === "history" ? "active" : ""}" data-tab="history">Results & history (${history.length})</button>
        </div>
        ${tab === "available" ? `
          <div class="als-card-grid">
            ${exams.map(e => {
              const st = ALS_EXAM_SERVICE.statusOf(e);
              const qs = ALS_EXAM_SERVICE.flatQuestions(e);
              const marks = qs.reduce((a, q) => a + q.marks, 0);
              const label = ({ open: "Open", upcoming: "Upcoming", "in-progress": "In progress", submitted: "Submitted", expired: "Time over" } as Dict<string>)[st];
              const btn = st === "open" ? `<button class="btn-primary" data-start="${e.id}">View instructions</button>`
                : st === "in-progress" ? `<button class="btn-primary" data-resume="${e.id}">Resume</button>`
                : st === "submitted" ? `<button class="btn-secondary" data-result="${e.id}">View result</button>`
                : `<button class="btn-secondary" data-remind="${e.id}">${ICONS.bell(16)} Remind me</button>`;
              return `
                <div class="als-exam-card">
                  <div class="als-exam-card-top"><span class="als-chip als-chip-${st}">${label}</span><span class="als-muted">${esc(e.subjectTitle)} • Class ${e.classLevel}</span></div>
                  <h3>${esc(e.title)}</h3>
                  <div class="als-exam-meta">
                    <span>${ICONS.clock(15)} ${e.durationMinutes} min</span>
                    <span>${ICONS.document(15)} ${qs.length} questions</span>
                    <span>${ICONS.star(15)} ${marks} marks</span>
                    <span>${ICONS.rotateCw ? ICONS.rotateCw(15) : ""} ${e.maxAttempts} attempt</span>
                  </div>
                  <div class="als-muted als-small">${esc(e.windowLabel)} • ${esc(e.teacher)}</div>
                  <div class="als-exam-card-foot">${btn}</div>
                </div>`;
            }).join("")}
          </div>` : renderHistory(history)}
      </div>`;
    container.querySelectorAll<HTMLElement>("[data-tab]").forEach(b => b.addEventListener("click", () => { tab = b.getAttribute("data-tab") as string; state.examTab = tab; render(); }));
    container.querySelectorAll<HTMLElement>("[data-start]").forEach(b => b.addEventListener("click", () => setView("instructions", b.getAttribute("data-start"))));
    container.querySelectorAll<HTMLElement>("[data-resume]").forEach(b => b.addEventListener("click", () => setView("runner", b.getAttribute("data-resume"))));
    container.querySelectorAll<HTMLElement>("[data-result]").forEach(b => b.addEventListener("click", () => setView("result", b.getAttribute("data-result"))));
    container.querySelectorAll<HTMLElement>("[data-remind]").forEach(b => b.addEventListener("click", () => {
      const e = ALS_EXAM_SERVICE.get(b.getAttribute("data-remind") as string)!;
      const n = ALS_NOTIFY.push({ category: "exam", title: `Reminder set: ${e.title}`, body: `${e.windowLabel}. We'll remind you in the notification centre.`, target: "14" });
      app.showToast(n ? "Exam reminder added to your notifications" : "Examination reminders are switched off in your notification settings");
      app.refreshNotificationBadge && app.refreshNotificationBadge();
    }));
    container.querySelectorAll<HTMLElement>("[data-history]").forEach(b => b.addEventListener("click", () => openHistoryDetail(history[Number(b.getAttribute("data-history"))])));
  }

  function renderHistory(history: ExamHistoryEntry[]): string {
    if (!history.length) return ALS_UI.emptyState({ title: "No results yet", text: "Your exam results and teacher feedback will appear here." });
    return `
      <div class="als-list">
        ${history.map((h, i) => {
          const pct = h.max ? Math.round(h.scored / h.max * 100) : 0;
          const st = ({ published: ["Published", "completed"], "awaiting-review": ["Awaiting teacher review", "in-progress"], "auto-marked": ["Auto-marked", "completed"] } as Dict<string[]>)[h.status] || [h.status, "not-started"];
          return `
            <div class="als-list-row">
              <div class="als-score-ring" style="--p:${pct}"><span>${pct}%</span></div>
              <div class="als-list-main">
                <b>${esc(h.title)}</b>
                <span class="als-muted">${esc(h.subjectTitle)} • ${new Date(h.submittedAt as string).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })} • ${h.scored} / ${h.max} marks${h.pending ? ` (+${h.pending} pending)` : ""}</span>
                <div class="als-section-mini">${h.sections.map(s => `<span title="${esc(s.title)}">${esc(s.id)}: ${s.scored}/${s.max}</span>`).join("")}</div>
              </div>
              <span class="als-status-chip als-status-${st[1]}">${st[0]}</span>
              <button class="btn-secondary" data-history="${i}">Details</button>
            </div>`;
        }).join("")}
      </div>`;
  }

  function openHistoryDetail(h: ExamHistoryEntry): void {
    app.showModal(`
      <div class="als-viewer">
        <span class="als-kicker">${esc(h.subjectTitle)} • ${h.seeded ? ALS_UI.demoBadge("Sample result") : ALS_UI.demoBadge("Demo scoring")}</span>
        <h3>${esc(h.title)}</h3>
        <div class="als-big-score">${h.scored}<small>/ ${h.max}</small></div>
        ${sectionTable(h.sections)}
        <div class="als-feedback"><b>Teacher feedback${h.teacher ? " – " + esc(h.teacher) : ""}</b><p>${esc(h.teacherFeedback || "No feedback yet.")}</p></div>
        <button class="btn-primary" style="width:100%" onclick="window.closeLmsModal()">Close</button>
      </div>`);
  }

  function sectionTable(sections: ExamHistorySection[]): string {
    return `
      <table class="als-table">
        <thead><tr><th>Section</th><th>Marks</th><th style="width:40%">Performance</th></tr></thead>
        <tbody>${sections.map(s => {
          const pct = s.max ? Math.round(s.scored / s.max * 100) : 0;
          return `<tr><td>${esc(s.title)}</td><td><b>${s.scored}</b> / ${s.max}${s.pending ? ` <span class="als-muted">(${s.pending} pending review)</span>` : ""}</td><td>${ALS_UI.progressBar(pct, pct < 60 ? "is-warn" : "")}</td></tr>`;
        }).join("")}</tbody>
      </table>`;
  }

  // ---------------------------------------------------------- INSTRUCTIONS
  function renderInstructions(): void {
    const found = ALS_EXAM_SERVICE.get(examId as string);
    if (!found) return setView("list", null);
    const e: Exam = found;
    const paper = ALS_EXAM_SERVICE.paper(e);
    const total = paper.reduce((a, s) => a + s.questions.reduce((x, q) => x + q.marks, 0), 0);
    container.innerHTML = `
      <div class="screen-container view-enter als-screen">
        <button class="btn-secondary als-back" id="ex-back">← All exams</button>
        <div class="als-instr-grid">
          <div class="lms-card als-instr-card">
            <span class="als-kicker">${esc(e.subjectTitle)} • Class ${e.classLevel} • ${esc(e.teacher)}</span>
            <h1 class="als-h1">${esc(e.title)}</h1>
            <div class="als-exam-meta als-exam-meta-lg">
              <span>${ICONS.clock(18)} ${e.durationMinutes} minutes</span>
              <span>${ICONS.document(18)} ${paper.reduce((a, s) => a + s.questions.length, 0)} questions</span>
              <span>${ICONS.star(18)} ${total} marks</span>
              <span>1 attempt only</span>
            </div>
            <h3>Instructions</h3>
            <ol class="als-ol">${e.instructions.map(i => `<li>${esc(i)}</li>`).join("")}</ol>
            <h3>Sections</h3>
            <table class="als-table">
              <thead><tr><th>Section</th><th>Questions</th><th>Types</th><th>Marks</th></tr></thead>
              <tbody>${paper.map(s => `<tr><td>${esc(s.title)}</td><td>${s.questions.length}</td><td>${Array.from(new Set(s.questions.map(q => ALS_TYPE_LABEL[q.type]))).join(", ")}</td><td>${s.questions.reduce((a, q) => a + q.marks, 0)}</td></tr>`).join("")}</tbody>
            </table>
            <label class="als-check"><input type="checkbox" id="ex-agree" /> I have read the instructions and I am ready to start.</label>
            <button class="btn-primary als-btn-lg" id="ex-start" disabled>Start exam</button>
          </div>
          <div class="als-side-stack">
            <div class="lms-card als-tip-card">${ALS_UI.mascot(110)}<div><b>Exam tips</b><p>Read each question twice. Answer the ones you know first, then use <b>Mark for review</b> for tricky ones.</p></div></div>
            <div class="lms-card"><b>About this demo</b><p class="als-muted" style="margin-top:6px">${esc(ALS_EXAM_SERVICE.scoringLabel)} Answers autosave to this browser. Try refreshing mid-exam or using <i>Simulate connection loss</i> to see resume and reconnection.</p></div>
          </div>
        </div>
      </div>`;
    container.querySelector<HTMLElement>("#ex-back")!.addEventListener("click", () => setView("list", null));
    const agree = container.querySelector<HTMLInputElement>("#ex-agree")!;
    const start = container.querySelector<HTMLButtonElement>("#ex-start")!;
    agree.addEventListener("change", () => { start.disabled = !agree.checked; });
    start.addEventListener("click", () => {
      ALS_EXAM_SERVICE.start(e.id);
      alsExamSession.opened[e.id] = true;
      setView("runner");
    });
  }

  // ---------------------------------------------------------------- RUNNER
  function renderRunner(): void {
    const found = ALS_EXAM_SERVICE.get(examId as string);
    let a = found && ALS_EXAM_SERVICE.getAttempt(found.id);
    if (!found || !a) return setView("list", null);
    const e: Exam = found;
    if (a.status === "submitted") return setView("result");
    if (ALS_EXAM_SERVICE.remainingMs(a) <= 0) { ALS_EXAM_SERVICE.submit(e.id, "time-expired"); return setView("result"); }
    const qs = ALS_EXAM_SERVICE.flatQuestions(e);
    let resumedBanner = "";
    if (!alsExamSession.opened[e.id]) {
      alsExamSession.opened[e.id] = true;
      a = ALS_EXAM_SERVICE.markResumed(e.id) as ExamAttempt;
      resumedBanner = `Resumed your exam – ${Object.keys(a.answers).length} saved answer(s) restored and the timer continued from where it was (${fmt(ALS_EXAM_SERVICE.remainingMs(a))} left).`;
    }
    let idx = Math.min(a.current || 0, qs.length - 1);
    ALS_EXAM_SERVICE.setNav(e.id, { current: idx });

    container.innerHTML = `
      <div class="screen-container view-enter als-screen als-exam-runner">
        <div class="als-runner-bar">
          <div class="als-runner-title"><span class="als-kicker">${esc(e.subjectTitle)} • ${ALS_UI.demoBadge("Demo exam")}</span><b>${esc(e.title)}</b></div>
          <div class="als-save-state" id="ex-save-state"></div>
          <button class="btn-secondary als-net-btn" id="ex-net" title="Demonstrates what happens if the internet drops during an exam"></button>
          <div class="als-timer" id="ex-timer" role="timer" aria-live="off"></div>
        </div>
        <div id="ex-banner">${resumedBanner ? `<div class="als-notice als-notice-ok">${ICONS.rotateCw ? ICONS.rotateCw(16) : ""}<span>${esc(resumedBanner)}</span></div>` : ""}</div>
        <div class="als-runner-grid">
          <div class="lms-card als-q-card" id="ex-q"></div>
          <aside class="lms-card als-palette" id="ex-palette"></aside>
        </div>
      </div>`;

    const $ = (s: string): HTMLElement | null => container.querySelector<HTMLElement>(s);
    const textField = (): HTMLInputElement | HTMLTextAreaElement | null => container.querySelector<HTMLInputElement | HTMLTextAreaElement>("#ex-text");

    function paintSave(state2?: string): void {
      const at = ALS_EXAM_SERVICE.getAttempt(e.id)!;
      const el = $("#ex-save-state");
      if (!el) return;
      if (alsExamSession.offline) el.innerHTML = `<span class="als-dot-off"></span> Offline – ${at.pendingSync.length} answer(s) saved on this device, waiting to sync`;
      else if (state2 === "saving") el.innerHTML = `<span class="als-dot-saving"></span> Saving…`;
      else el.innerHTML = at.lastSavedAt ? `<span class="als-dot-on"></span> All answers saved • ${new Date(at.lastSavedAt).toLocaleTimeString()}` : `<span class="als-dot-on"></span> Autosave on`;
      $("#ex-net")!.textContent = alsExamSession.offline ? "Reconnect" : "Simulate connection loss";
      $("#ex-net")!.classList.toggle("is-offline", alsExamSession.offline);
    }

    function save(q: ExamQuestion, value: ExamAnswer | null | undefined): void {
      paintSave("saving");
      ALS_EXAM_SERVICE.saveAnswer(e.id, q.id, value, !alsExamSession.offline);
      setTimeout(() => { paintSave(); paintPalette(); }, 250);
    }

    function paintQuestion(): void {
      const at = ALS_EXAM_SERVICE.getAttempt(e.id)!;
      const q = qs[idx];
      const v = at.answers[q.id];
      const marked = !!at.marked[q.id];
      let input = "";
      if (q.type === "mcq") {
        input = q.options.map((o, i) => `<label class="als-answer ${Number(v) === i && v !== undefined ? "is-on" : ""}"><input type="radio" name="exq" value="${i}" ${Number(v) === i && v !== undefined ? "checked" : ""}/><span class="als-answer-key">${String.fromCharCode(65 + i)}</span>${esc(o)}</label>`).join("");
      } else if (q.type === "true_false") {
        input = [true, false].map(b => `<label class="als-answer ${v === b ? "is-on" : ""}"><input type="radio" name="exq" value="${b}" ${v === b ? "checked" : ""}/><span class="als-answer-key">${b ? "T" : "F"}</span>${b ? "True" : "False"}</label>`).join("");
      } else if (q.type === "multi_select") {
        const arr = Array.isArray(v) ? v : [];
        input = q.options.map((o, i) => `<label class="als-answer ${arr.includes(i) ? "is-on" : ""}"><input type="checkbox" name="exq" value="${i}" ${arr.includes(i) ? "checked" : ""}/><span class="als-answer-key">${String.fromCharCode(65 + i)}</span>${esc(o)}</label>`).join("");
      } else if (q.type === "fill_blank") {
        input = `<input type="text" class="als-input" id="ex-text" placeholder="Type your answer" value="${esc(v || "")}" autocomplete="off" />`;
      } else {
        input = `<textarea class="als-input als-textarea" id="ex-text" rows="5" placeholder="Write your answer in 2–3 sentences">${esc(v || "")}</textarea><div class="als-muted" style="margin-top:6px">Marked by your teacher after the exam.</div>`;
      }
      $("#ex-q")!.innerHTML = `
        <div class="als-q-head">
          <span class="als-kicker">Question ${idx + 1} of ${qs.length} • ${esc(q.sectionTitle)}</span>
          <span class="als-q-tags"><span>${ALS_TYPE_LABEL[q.type]}</span><span>${q.marks} mark${q.marks > 1 ? "s" : ""}</span><span>${esc(q.difficulty)}</span></span>
        </div>
        <h2 class="als-q-text">${esc(q.text)}</h2>
        <div class="als-answers">${input}</div>
        <div class="als-q-actions">
          <button class="btn-secondary" id="ex-prev" ${idx === 0 ? "disabled" : ""}>‹ Previous</button>
          <button class="btn-secondary ${marked ? "is-marked" : ""}" id="ex-mark">${marked ? "★ Marked for review" : "☆ Mark for review"}</button>
          <button class="btn-secondary" id="ex-clear">Clear response</button>
          <button class="btn-primary" id="ex-next">${idx === qs.length - 1 ? "Review & submit" : "Save & next ›"}</button>
        </div>`;
      container.querySelectorAll<HTMLInputElement>('input[name="exq"]').forEach(inp => inp.addEventListener("change", () => {
        let val: ExamAnswer;
        if (q.type === "mcq") val = Number(inp.value);
        else if (q.type === "true_false") val = inp.value === "true";
        else val = Array.from(container.querySelectorAll<HTMLInputElement>('input[name="exq"]:checked')).map(x => Number(x.value));
        save(q, val);
        container.querySelectorAll<HTMLElement>(".als-answer").forEach(l => l.classList.toggle("is-on", l.querySelector<HTMLInputElement>("input")!.checked));
      }));
      const txt = textField();
      if (txt) txt.addEventListener("input", () => {
        clearTimeout(saveDebounce as ReturnType<typeof setTimeout>);
        paintSave("saving");
        saveDebounce = setTimeout(() => save(q, txt.value.trim()), 450);
      });
      $("#ex-prev")!.addEventListener("click", () => go(idx - 1));
      $("#ex-next")!.addEventListener("click", () => { if (idx === qs.length - 1) openSubmit(); else go(idx + 1); });
      $("#ex-mark")!.addEventListener("click", () => { ALS_EXAM_SERVICE.setNav(e.id, { markedId: q.id }); paintQuestion(); paintPalette(); });
      $("#ex-clear")!.addEventListener("click", () => { save(q, null); setTimeout(paintQuestion, 260); });
    }

    function go(n: number): void {
      if (n < 0 || n >= qs.length) return;
      const txt = textField();
      if (txt && saveDebounce) { clearTimeout(saveDebounce); saveDebounce = null; ALS_EXAM_SERVICE.saveAnswer(e.id, qs[idx].id, txt.value.trim(), !alsExamSession.offline); }
      idx = n;
      ALS_EXAM_SERVICE.setNav(e.id, { current: idx });
      paintQuestion(); paintPalette(); paintSave();
    }

    function counts() {
      const at = ALS_EXAM_SERVICE.getAttempt(e.id)!;
      const answered = qs.filter(q => at.answers[q.id] !== undefined).length;
      const marked = qs.filter(q => at.marked[q.id]).length;
      return { at, answered, marked, unanswered: qs.length - answered };
    }

    function paintPalette(): void {
      const { at, answered, marked, unanswered } = counts();
      let last = "";
      const cells = qs.map((q, i) => {
        const head = q.sectionId !== last ? `<div class="als-pal-sec">${esc(q.sectionTitle)}</div>` : "";
        last = q.sectionId;
        const cls = [at.answers[q.id] !== undefined ? "is-answered" : at.visited[i] ? "is-skipped" : "", at.marked[q.id] ? "is-marked" : "", i === idx ? "is-current" : ""].join(" ");
        return `${head}<button class="als-pal-btn ${cls}" data-go="${i}" aria-label="Question ${i + 1}">${i + 1}</button>`;
      });
      $("#ex-palette")!.innerHTML = `
        <b>Question navigator</b>
        <div class="als-pal-grid">${cells.join("")}</div>
        <div class="als-pal-legend">
          <span><i class="is-answered"></i>Answered (${answered})</span>
          <span><i class="is-skipped"></i>Not answered (${unanswered})</span>
          <span><i class="is-marked"></i>Marked (${marked})</span>
        </div>
        <button class="btn-primary" id="ex-submit-open" style="width:100%;margin-top:12px">Submit exam</button>`;
      container.querySelectorAll<HTMLElement>("[data-go]").forEach(b => b.addEventListener("click", () => go(Number(b.getAttribute("data-go")))));
      $("#ex-submit-open")!.addEventListener("click", openSubmit);
    }

    function openSubmit(): void {
      const txt = textField();
      if (txt) { clearTimeout(saveDebounce as ReturnType<typeof setTimeout>); ALS_EXAM_SERVICE.saveAnswer(e.id, qs[idx].id, txt.value.trim(), !alsExamSession.offline); }
      const { at, answered, marked, unanswered } = counts();
      const unList = qs.map((q, i) => at.answers[q.id] === undefined ? i : -1).filter(i => i >= 0);
      const mList = qs.map((q, i) => at.marked[q.id] ? i : -1).filter(i => i >= 0);
      app.showModal(`
        <div class="als-viewer als-submit-modal">
          <h3>Submit your exam?</h3>
          <p class="als-muted">You can submit only once. After submitting you cannot change your answers.</p>
          <div class="als-submit-stats">
            <div><b>${answered}</b><span>Answered</span></div>
            <div class="${unanswered ? "is-warn" : ""}"><b>${unanswered}</b><span>Unanswered</span></div>
            <div><b>${marked}</b><span>Marked for review</span></div>
            <div><b>${fmt(ALS_EXAM_SERVICE.remainingMs(at))}</b><span>Time left</span></div>
          </div>
          ${unList.length ? `<div class="als-jump-row"><span>Unanswered:</span>${unList.map(i => `<button class="als-pal-btn is-skipped" data-jump="${i}">${i + 1}</button>`).join("")}</div>` : ""}
          ${mList.length ? `<div class="als-jump-row"><span>Marked:</span>${mList.map(i => `<button class="als-pal-btn is-marked" data-jump="${i}">${i + 1}</button>`).join("")}</div>` : ""}
          ${alsExamSession.offline ? ALS_UI.notice("You are offline. Reconnect before submitting – your answers are safe on this device.", "warn") : ""}
          <div class="als-modal-actions">
            <button class="btn-secondary" onclick="window.closeLmsModal()">Keep working</button>
            <button class="btn-primary" id="ex-final-submit" ${alsExamSession.offline ? "disabled" : ""}>Submit final answers</button>
          </div>
        </div>`);
      const root = document.getElementById("lms-active-modal")!;
      root.querySelectorAll<HTMLElement>("[data-jump]").forEach(b => b.addEventListener("click", () => { app.closeModal(); go(Number(b.getAttribute("data-jump"))); }));
      const btn = root.querySelector<HTMLButtonElement>("#ex-final-submit")!;
      btn.addEventListener("click", () => {
        if (btn.dataset.busy) return; // duplicate-click guard (the service is idempotent as well)
        btn.dataset.busy = "1";
        btn.disabled = true;
        btn.textContent = "Submitting…";
        setTimeout(() => {
          const r = ALS_EXAM_SERVICE.submit(e.id, "student");
          state.examLastSubmitDuplicate = !!r.duplicate;
          app.closeModal();
          app.refreshNotificationBadge && app.refreshNotificationBadge();
          triggerConfetti(1800);
          setView("result");
        }, 500);
      });
    }

    $("#ex-net")!.addEventListener("click", () => {
      alsExamSession.offline = !alsExamSession.offline;
      if (!alsExamSession.offline) {
        const n = ALS_EXAM_SERVICE.syncPending(e.id);
        app.showToast(`Reconnected – ${n} answer(s) synced (simulated)`);
      } else app.showToast("Connection lost (simulated). Keep going – answers are saved on this device.");
      paintSave();
    });

    const tick = () => {
      const el = $("#ex-timer");
      if (!el || !document.body.contains(el)) { stopTimer(); return; }
      const at = ALS_EXAM_SERVICE.getAttempt(e.id)!;
      const ms = ALS_EXAM_SERVICE.remainingMs(at);
      el.innerHTML = `${ICONS.clock(18)}<span>${fmt(ms)}</span>`;
      el.classList.toggle("is-warn", ms < 120000);
      el.classList.toggle("is-danger", ms < 60000);
      if (ms <= 0) {
        stopTimer();
        ALS_EXAM_SERVICE.submit(e.id, "time-expired");
        app.closeModal();
        app.showToast("Time is up – your exam was submitted automatically");
        setView("result");
      }
    };
    paintQuestion(); paintPalette(); paintSave(); tick();
    timer = setInterval(tick, 1000);
  }

  // ---------------------------------------------------------------- RESULT
  function renderResult(): void {
    const found = ALS_EXAM_SERVICE.get(examId as string);
    const foundAttempt = found && ALS_EXAM_SERVICE.getAttempt(found.id);
    if (!found || !foundAttempt || foundAttempt.status !== "submitted") return setView("list", null);
    const e: Exam = found;
    // A submitted attempt always carries its result and feedback (set by ALS_EXAM_SERVICE.submit)
    const a = foundAttempt as ExamAttempt & Required<Pick<ExamAttempt, "result" | "teacherFeedback" | "submittedAt">>;
    const r = a.result;
    const qs = ALS_EXAM_SERVICE.flatQuestions(e);
    const published = a.teacherFeedback.status === "published";
    const denom = published ? r.max : r.autoMax;
    const autoPct = denom ? Math.round(r.scored / denom * 100) : 0;
    const dup = state.examLastSubmitDuplicate;
    state.examLastSubmitDuplicate = false;
    const ansText = (q: ExamQuestion, v: ExamAnswer | undefined): string => {
      if (v === undefined) return `<i class="als-muted">Not answered</i>`;
      if (q.type === "mcq") return esc(q.options[v as number]);
      if (q.type === "true_false") return v ? "True" : "False";
      if (q.type === "multi_select") return (v as number[]).map(i => esc(q.options[i])).join(", ");
      return esc(v);
    };
    const correctText = (q: ExamQuestion): string => q.type === "mcq" ? esc(q.options[q.answer]) : q.type === "true_false" ? (q.answer ? "True" : "False") : q.type === "multi_select" ? q.answer.map(i => esc(q.options[i])).join(", ") : q.type === "fill_blank" ? esc(q.answer[0]) : "Teacher marked";
    container.innerHTML = `
      <div class="screen-container view-enter als-screen">
        <button class="btn-secondary als-back" id="ex-back">← All exams</button>
        ${dup ? ALS_UI.notice("This exam was already submitted. Duplicate submission was blocked – your first submission is kept.", "warn") : ""}
        <div class="als-result-hero">
          ${ALS_UI.mascot(150, "als-mascot-float")}
          <div>
            <span class="als-kicker">${esc(e.subjectTitle)} • Submitted ${new Date(a.submittedAt).toLocaleString()} ${a.submitReason === "time-expired" ? "• auto-submitted when time ended" : ""}</span>
            <h1 class="als-h1">${a.teacherFeedback.status === "published" ? "Result published" : "Exam submitted!"}</h1>
            <p>${esc(e.title)}</p>
            <div class="als-result-stats">
              <div><b>${r.scored}</b><span>/ ${a.teacherFeedback.status === "published" ? r.max : r.autoMax} ${a.teacherFeedback.status === "published" ? "final marks" : "auto-marked"}</span></div>
              <div><b>${autoPct}%</b><span>Score</span></div>
              <div><b>${r.pending}</b><span>Marks awaiting teacher</span></div>
              <div><b>${a.submissionId}</b><span>Submission ID</span></div>
            </div>
          </div>
        </div>
        <div class="als-two-col">
          <div class="lms-card">
            <h3 class="als-h3">Section-wise marks</h3>
            ${sectionTable(r.sections)}
            <p class="als-muted" style="margin-top:10px">${esc(ALS_EXAM_SERVICE.scoringLabel)}</p>
          </div>
          <div class="lms-card">
            <h3 class="als-h3">Teacher feedback</h3>
            <div class="als-feedback ${a.teacherFeedback.status === "pending" ? "is-pending" : ""}"><p>${esc(a.teacherFeedback.text)}</p></div>
            ${a.teacherFeedback.status === "pending" ? `<button class="btn-secondary" id="ex-sim-review" style="margin-top:12px">Simulate teacher review (demo)</button>` : ""}
            <button class="btn-secondary" id="ex-reset" style="margin-top:12px">Reset this demo attempt</button>
          </div>
        </div>
        <div class="lms-card" style="margin-top:20px">
          <h3 class="als-h3">Answer review</h3>
          <div class="als-review-list">
            ${qs.map((q, i) => {
              const v = a.answers[q.id];
              const ok = q.type === "short_answer" ? null : ALS_EXAM_SERVICE.isCorrect(q, v);
              return `<div class="als-review-row ${ok === true ? "is-ok" : ok === false ? "is-bad" : ""}">
                <span class="als-review-num">${i + 1}</span>
                <div><b>${esc(q.text)}</b><div class="als-muted">Your answer: ${ansText(q, v)}${q.type !== "short_answer" ? ` • Correct: ${correctText(q)}` : ""}</div></div>
                <span class="als-review-mark">${ok === null ? "Teacher" : ok ? `+${q.marks}` : "0"}</span>
              </div>`;
            }).join("")}
          </div>
        </div>
      </div>`;
    container.querySelector<HTMLElement>("#ex-back")!.addEventListener("click", () => { tab = "history"; state.examTab = "history"; setView("list", null); });
    container.querySelector<HTMLElement>("#ex-sim-review")?.addEventListener("click", () => {
      ALS_EXAM_SERVICE.simulateTeacherReview(e.id);
      app.refreshNotificationBadge && app.refreshNotificationBadge();
      app.showToast("Result published (simulated teacher review)", "success");
      render();
    });
    container.querySelector<HTMLElement>("#ex-reset")!.addEventListener("click", () => {
      if (!confirm("Reset this demo attempt? This only clears the demo data on this device.")) return;
      ALS_EXAM_SERVICE.resetAttempt(e.id);
      delete alsExamSession.opened[e.id];
      setView("list", null);
    });
  }

  render();
}
