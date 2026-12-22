// Progress > Insights tab: resource-level completion, chapter completion, exam & quiz performance,
// assignment completion, weekly activity (recorded on this device), areas to improve, and history.
// All figures are calculated from the demo data and this browser's activity – they are labelled as such.

import { ALS_UI } from '../components/alsUi';
import { ALS_RESOURCES, ALS_EXAM_SERVICE, ALS_STORE } from '../services/alsServices';
import type { LMSApp } from '../app';
import type { AppState } from '../types/app';
import type { Assignment, Dict, ExamHistoryEntry, OverallSummary, ResourceRecord } from '../types/models';

interface ActivityDay { key: string; label: string; count: number; }
interface ImprovementArea { area: string; why: string; action: string; screen: string; }
interface TimelinePoint { label: string; title: string; pct: number; }

export interface InsightsData {
  overall: OverallSummary;
  history: ExamHistoryEntry[];
  assignments: Assignment[];
  asgDone: number;
  examPct: number;
  quizPct: number;
  days: ActivityDay[];
  improve: ImprovementArea[];
  timeline: TimelinePoint[];
}

const ALS_QUIZ_SAMPLE = [
  { subjectId: "science", title: "Science – The Cell", scored: 8, max: 10 },
  { subjectId: "maths", title: "Mathematics – Fractions", scored: 10, max: 12 },
  { subjectId: "english", title: "English – Tenses", scored: 9, max: 10 },
  { subjectId: "social", title: "Social – Our Environment", scored: 5, max: 8 }
];

export const ALS_PROGRESS_INSIGHTS = {
  compute(state: AppState): InsightsData {
    const overall = ALS_RESOURCES.overall(state.subjects);
    const history = ALS_EXAM_SERVICE.history();
    const assignments = state.assignments || [];
    const asgDone = assignments.filter(a => a.status !== "todo").length;
    const examPct = history.length ? Math.round(history.reduce((a, h) => a + h.scored / h.max * 100, 0) / history.length) : 0;
    const quizPct = Math.round(ALS_QUIZ_SAMPLE.reduce((a, q) => a + q.scored / q.max * 100, 0) / ALS_QUIZ_SAMPLE.length);

    // Weekly activity from resource updates recorded on this device
    const map = ALS_STORE.get<Dict<ResourceRecord>>("resources", {});
    const attempts = ALS_EXAM_SERVICE.attempts();
    const days: ActivityDay[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i);
      days.push({ key: d.toISOString().slice(0, 10), label: d.toLocaleDateString(undefined, { weekday: "short" }), count: 0 });
    }
    const bump = (iso: string | undefined): void => { if (!iso) return; const k = new Date(iso); k.setHours(0, 0, 0, 0); const day = days.find(x => x.key === k.toISOString().slice(0, 10)); if (day) day.count++; };
    Object.values(map).forEach(r => bump(r.updatedAt));
    Object.values(attempts).forEach(a => { bump(a.startedAt); bump(a.submittedAt); });

    // Areas that need improvement (rules over the same data)
    const improve: ImprovementArea[] = [];
    history.forEach(h => h.sections.forEach(s => { if (s.max && s.scored / s.max < 0.7) improve.push({ area: `${h.subjectTitle}: ${s.title}`, why: `Scored ${s.scored}/${s.max} in ${h.title}`, action: "Revise this section and try the practice activity", screen: "09" }); }));
    overall.subjects.forEach(s => { if (s.percent < 40) improve.push({ area: `${s.subject.title} resources`, why: `Only ${s.percent}% of learning resources completed`, action: "Open the next resource in My Learning", screen: "03" }); });
    assignments.filter(a => a.status === "todo").forEach(a => improve.push({ area: a.title, why: `Assignment pending (${a.dueFormatted})`, action: "Submit before the due date", screen: "08" }));
    ALS_QUIZ_SAMPLE.forEach(q => { if (q.scored / q.max < 0.7) improve.push({ area: q.title, why: `Quiz score ${q.scored}/${q.max}`, action: "Retake the quiz after revising", screen: "06" }); });

    const timeline = history.slice().reverse().map(h => ({ label: new Date(h.submittedAt as string).toLocaleDateString(undefined, { day: "numeric", month: "short" }), title: h.title, pct: Math.round(h.scored / h.max * 100) }));
    return { overall, history, assignments, asgDone, examPct, quizPct, days, improve, timeline };
  },

  render(state: AppState): string {
    const esc = ALS_UI.esc;
    const d = this.compute(state);
    const sel = state.insightsSubjectId || "science";
    const subj = d.overall.subjects.find(s => s.subject.id === sel) || d.overall.subjects[0];
    const maxDay = Math.max(1, ...d.days.map(x => x.count));
    const ICON = { video: "▶", pdf: "PDF", lesson: "Aa", practice: "✓", worksheet: "✎" };
    return `
      <div class="als-insights">
        ${ALS_UI.notice("Calculated from the demo learning data and the activity recorded in this browser. Not real school analytics.")}
        <div class="als-kpi-row">
          <div class="als-kpi"><span>Resources completed</span><b>${d.overall.completed}<small>/ ${d.overall.total}</small></b>${ALS_UI.progressBar(d.overall.percent)}<small>${d.overall.inProgress} in progress • ${d.overall.notStarted} not started</small></div>
          <div class="als-kpi"><span>Exam average</span><b>${d.examPct}%</b>${ALS_UI.progressBar(d.examPct)}<small>${d.history.length} exam result(s)</small></div>
          <div class="als-kpi"><span>Quiz average</span><b>${d.quizPct}%</b>${ALS_UI.progressBar(d.quizPct)}<small>${ALS_QUIZ_SAMPLE.length} quizzes (sample)</small></div>
          <div class="als-kpi"><span>Assignments submitted</span><b>${d.asgDone}<small>/ ${d.assignments.length}</small></b>${ALS_UI.progressBar(d.assignments.length ? d.asgDone / d.assignments.length * 100 : 0)}<small>${d.assignments.length - d.asgDone} pending</small></div>
        </div>

        <div class="als-two-col">
          <div class="lms-card">
            <h3 class="als-h3">Subject-wise performance</h3>
            <table class="als-table">
              <thead><tr><th>Subject</th><th>Resources</th><th>Chapters done</th><th>Exam</th><th>Quiz</th></tr></thead>
              <tbody>${d.overall.subjects.map(s => {
                const ex = d.history.filter(h => h.subjectId === s.subject.id);
                const exPct = ex.length ? Math.round(ex.reduce((a, h) => a + h.scored / h.max * 100, 0) / ex.length) + "%" : "–";
                const qz = ALS_QUIZ_SAMPLE.find(q => q.subjectId === s.subject.id);
                return `<tr class="${s.subject.id === sel ? "is-selected" : ""}" data-ins-subject="${s.subject.id}" style="cursor:pointer"><td><b>${esc(s.subject.title)}</b></td><td>${ALS_UI.progressBar(s.percent, s.percent < 40 ? "is-warn" : "")}<small>${s.percent}%</small></td><td>${s.chaptersCompleted} / ${s.chapters.length}</td><td>${exPct}</td><td>${qz ? `${qz.scored}/${qz.max}` : "–"}</td></tr>`;
              }).join("")}</tbody>
            </table>
            <small class="als-muted">Select a subject to see chapter and resource detail.</small>
          </div>
          <div class="lms-card">
            <h3 class="als-h3">Learning activity – last 7 days</h3>
            <div class="als-week-bars">${d.days.map(x => `<div class="als-week-bar"><span style="height:${Math.round(x.count / maxDay * 100)}%" title="${x.count} update(s)"></span><small>${esc(x.label)}</small><b>${x.count}</b></div>`).join("")}</div>
            <small class="als-muted">Counts resource and exam activity recorded on this device. ${d.days.every(x => !x.count) ? "Open a resource in My Learning to start recording activity." : ""}</small>
          </div>
        </div>

        <div class="lms-card" style="margin-top:20px">
          <h3 class="als-h3">Chapter & resource completion – ${esc(subj.subject.title)}</h3>
          <div class="als-chapter-res-list">
            ${subj.chapters.map(c => `
              <div class="als-chapter-res">
                <div class="als-chapter-res-head"><b>Ch ${c.chapter.number}: ${esc(c.chapter.title)}</b><span>${c.completed}/${c.total} completed • ${c.percent}%</span></div>
                ${ALS_UI.progressBar(c.percent)}
                <div class="als-res-pills">${c.items.map(i => `<span class="als-res-pill als-status-${i.record.status}" title="${esc(i.resource.typeLabel)}: ${i.record.status}">${ICON[i.resource.type]} ${esc(i.resource.typeLabel.split(" ")[0])}</span>`).join("")}</div>
              </div>`).join("")}
          </div>
        </div>

        <div class="als-two-col" style="margin-top:20px">
          <div class="lms-card">
            <h3 class="als-h3">Areas that need improvement</h3>
            ${d.improve.length ? `<ul class="als-plain-list">${d.improve.slice(0, 7).map(x => `<li><span><b>${esc(x.area)}</b><br><small class="als-muted">${esc(x.why)} – ${esc(x.action)}</small></span><button class="btn-secondary als-btn-sm" data-ins-go="${x.screen}">Go</button></li>`).join("")}</ul>` : `<p class="als-muted">Great work – nothing flagged right now.</p>`}
          </div>
          <div class="lms-card">
            <h3 class="als-h3">Historical exam progress</h3>
            <div class="als-timeline">${d.timeline.map(t => `<div class="als-timeline-item"><div class="als-timeline-bar"><span style="height:${t.pct}%"></span></div><b>${t.pct}%</b><small>${esc(t.label)}</small><i title="${esc(t.title)}">${esc(t.title.split("–")[0])}</i></div>`).join("")}</div>
          </div>
        </div>
      </div>`;
  },

  bind(container: ParentNode, state: AppState, app: LMSApp, rerender: () => void): void {
    container.querySelectorAll<HTMLElement>("[data-ins-subject]").forEach(r => r.addEventListener("click", () => { state.insightsSubjectId = r.getAttribute("data-ins-subject"); rerender(); }));
    container.querySelectorAll<HTMLElement>("[data-ins-go]").forEach(b => b.addEventListener("click", () => app.navigateTo(b.getAttribute("data-ins-go") as string)));
  }
};
