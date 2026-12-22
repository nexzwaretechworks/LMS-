// Screen 17: Parent Connect – separate READ-ONLY parent portal (demo).
// A parent sees only the child linked to their account. There are no editing or
// administration controls. Real isolation requires parent authentication and
// server-side authorisation, which are NOT connected in this demo.

import { ALS_UI } from '../components/alsUi';
import { ALS_PARENT, ALS_ACCOUNTS } from '../services/alsServices';
import type { LMSApp } from '../app';
import type { AppState } from '../types/app';
import type { LearningResource, ResourceRecord } from '../types/models';

interface PendingItem { s: string; c: string; r: LearningResource; rec: ResourceRecord; }

export function renderParentConnectScreen(container: HTMLElement, state: AppState, app: LMSApp): void {
  const esc = ALS_UI.esc;
  const parentId = ALS_PARENT.currentParentId();
  const parent = ALS_PARENT.parent(parentId)!;
  const children = ALS_PARENT.linkedChildren(parentId);
  let childId = state.parentChildId && children.some(c => c.id === state.parentChildId) ? state.parentChildId : (children[0] && children[0].id);
  let accessCheck: string | null = null;

  function render() {
    let data;
    try { data = ALS_PARENT.childSummary(parentId, childId, state); }
    catch (err) { container.innerHTML = `<div class="als-parent-shell"><div class="screen-container">${ALS_UI.notice(esc((err as Error).message), "warn")}</div></div>`; return; }
    const { resources, examResults, quizResults, assignments, announcements, notifications } = data;
    const child = data.child!;
    const pending: PendingItem[] = [];
    resources.subjects.forEach(s => s.chapters.forEach(c => c.items.forEach(i => { if (i.record.status !== "completed") pending.push({ s: s.subject.title, c: c.chapter.title, r: i.resource, rec: i.record }); })));
    const inProg = pending.filter(p => p.rec.status === "in-progress");
    const asgDone = assignments.filter(a => a.status !== "todo").length;
    const examAvg = examResults.length ? Math.round(examResults.reduce((a, e) => a + e.scored / e.max * 100, 0) / examResults.length) : 0;

    container.innerHTML = `
      <div class="als-parent-shell view-enter">
        <header class="als-parent-top">
          ${ALS_UI.brandLockup(44, "Parent Connect")}
          <div class="als-parent-top-right">
            <span class="als-readonly-pill">Read-only</span>
            ${ALS_UI.demoBadge("Demo portal")}
            <div class="als-parent-who"><b>${esc(parent.name)}</b><span>${esc(parent.relation)} of ${esc(children.map(c => c.name).join(", "))}</span></div>
            <button class="btn-secondary" id="pc-exit">Sign out</button>
          </div>
        </header>
        <div class="screen-container">
          ${ALS_UI.notice("This is a demonstration with <b>sample linked-child data</b>. It is not a secure production portal: real parent sign-in and server-side authorisation are required before live use.", "warn")}

          <div class="als-parent-hero">
            <div class="als-parent-child">
              <img src="${ALS_ACCOUNTS.avatarFor(child)}" alt="" />
              <div><span class="als-kicker">Linked child</span><h1>${esc(child.name)}</h1><span>${esc(child.grade)} • ${esc(child.section)} • Roll ${esc(child.rollNo)}</span></div>
              ${children.length > 1 ? `<select class="als-select" id="pc-child">${children.map(c => `<option value="${c.id}" ${c.id === childId ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select>` : ""}
            </div>
            <div class="als-head-stats als-head-stats-light">
              <div><b>${resources.percent}%</b><span>Learning resources done</span></div>
              <div><b>${asgDone}/${assignments.length}</b><span>Assignments submitted</span></div>
              <div><b>${examAvg}%</b><span>Average exam score</span></div>
            </div>
            ${ALS_UI.mascot(120, "als-parent-mascot")}
          </div>

          <div class="als-parent-grid">
            <section class="lms-card">
              <h3 class="als-h3">Subject-wise progress</h3>
              <table class="als-table">
                <thead><tr><th>Subject</th><th>Resources completed</th><th style="width:38%">Progress</th></tr></thead>
                <tbody>${resources.subjects.map(s => `<tr><td><b>${esc(s.subject.title)}</b></td><td>${s.completed} / ${s.total} <span class="als-muted">(${s.inProgress} in progress)</span></td><td>${ALS_UI.progressBar(s.percent, s.percent < 40 ? "is-warn" : "")}<small class="als-muted">${s.percent}%</small></td></tr>`).join("")}</tbody>
              </table>
            </section>

            <section class="lms-card">
              <h3 class="als-h3">Learning resources</h3>
              <div class="als-res-tally">
                <div class="is-done"><b>${resources.completed}</b><span>Completed</span></div>
                <div class="is-prog"><b>${resources.inProgress}</b><span>In progress</span></div>
                <div class="is-todo"><b>${resources.notStarted}</b><span>Not started</span></div>
              </div>
              <h4 class="als-h4">Currently in progress</h4>
              ${inProg.length ? `<ul class="als-plain-list">${inProg.slice(0, 6).map(p => `<li><span>${esc(p.r.typeLabel)} – ${esc(p.c)} <small class="als-muted">(${esc(p.s)})</small></span>${ALS_UI.statusChip("in-progress")}</li>`).join("")}</ul>` : `<p class="als-muted">Nothing in progress right now.</p>`}
            </section>

            <section class="lms-card">
              <h3 class="als-h3">Assignments</h3>
              <ul class="als-plain-list">${assignments.map(a => `<li><span><b>${esc(a.title)}</b><br><small class="als-muted">${esc(a.subject)} • ${esc(a.due)}</small></span>${ALS_UI.statusChip(a.status === "todo" ? "not-started" : a.status === "submitted" ? "in-progress" : "completed").replace(/>[^<]+</, `>${esc(a.status === "todo" ? "Pending" : a.status === "submitted" ? "Submitted" : `Graded ${a.score}/${a.marks}`)}<`)}</li>`).join("")}</ul>
            </section>

            <section class="lms-card">
              <h3 class="als-h3">Quiz & examination results</h3>
              <ul class="als-plain-list">
                ${examResults.map(e => `<li><span><b>${esc(e.title)}</b><br><small class="als-muted">${esc(e.subjectTitle)} • ${new Date(e.date as string).toLocaleDateString(undefined, { day: "numeric", month: "short" })}${e.feedback ? ` • “${esc(e.feedback)}”` : ""}</small></span><b>${e.scored}/${e.max}${e.pending ? "*" : ""}</b></li>`).join("")}
                ${quizResults.map(q => `<li><span>${esc(q.title)} <small class="als-muted">quiz • ${esc(q.date)}</small></span><b>${esc(q.score)}</b></li>`).join("")}
              </ul>
              ${examResults.some(e => e.pending) ? `<small class="als-muted">* Some marks are awaiting teacher review.</small>` : ""}
            </section>

            <section class="lms-card">
              <h3 class="als-h3">Teacher announcements</h3>
              ${announcements.map(a => `<div class="als-ann"><b>${esc(a.title)}</b><span>${esc(a.body)}</span><small>${esc(a.teacher)} • ${ALS_UI.timeAgo(a.date)}</small></div>`).join("")}
            </section>

            <section class="lms-card">
              <h3 class="als-h3">Recent notifications</h3>
              ${notifications.length ? notifications.map(n => `<div class="als-ann"><b>${esc(n.title)}</b><span>${esc(n.body || "")}</span><small>${ALS_UI.timeAgo(n.createdAt)}</small></div>`).join("") : `<p class="als-muted">No notifications.</p>`}
            </section>
          </div>

          <details class="lms-card als-access-panel">
            <summary>How access is limited in this demo</summary>
            <p>The parent portal asks the data service for the linked child only. Requests for any other student are refused. In production this check must run on the ALS server after real parent sign-in.</p>
            <button class="btn-secondary" id="pc-check">Try to open an unlinked student (access check)</button>
            <div id="pc-check-out">${accessCheck || ""}</div>
          </details>
        </div>
      </div>`;

    container.querySelector<HTMLElement>("#pc-exit")!.addEventListener("click", () => app.navigateTo("01"));
    container.querySelector<HTMLElement>("#pc-child")?.addEventListener("change", e => { childId = (e.target as HTMLSelectElement).value; state.parentChildId = childId; render(); });
    container.querySelector<HTMLElement>("#pc-check")!.addEventListener("click", () => {
      const other = ALS_ACCOUNTS.students.find(s => !children.some(c => c.id === s.id))!;
      try { ALS_PARENT.childSummary(parentId, other.id, state); accessCheck = ALS_UI.notice("Unexpected: access was allowed.", "warn"); }
      catch (err) { accessCheck = ALS_UI.notice(`Blocked: ${esc((err as Error).message)}`, "ok"); }
      container.querySelector<HTMLElement>("#pc-check-out")!.innerHTML = accessCheck as string;
    });
  }

  render();
}
