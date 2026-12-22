// Screen 15: My Bookmarks – saved lessons, PDFs, videos, practice and recordings (per student, localStorage)

import { ALS_UI } from '../components/alsUi';
import { ALS_BOOKMARKS, ALS_RESOURCES, ALS_ACCOUNTS } from '../services/alsServices';
import type { LMSApp } from '../app';
import type { AppState } from '../types/app';
import type { Bookmark, Dict, ResourceRecord } from '../types/models';

const ALS_BM_KINDS = [
  { id: "all", label: "All" }, { id: "video", label: "Videos" }, { id: "pdf", label: "PDF notes" },
  { id: "lesson", label: "Lessons" }, { id: "practice", label: "Practice" }, { id: "worksheet", label: "Worksheets" }, { id: "recording", label: "Recordings" }
];
const ALS_BM_ICON: Dict<string> = { video: "▶", pdf: "PDF", lesson: "Aa", practice: "✓", worksheet: "✎", recording: "●" };

export function renderBookmarksScreen(container: HTMLElement, state: AppState, app: LMSApp): void {
  const esc = ALS_UI.esc;
  let kind = state.bookmarksKind || "all";
  let subject = state.bookmarksSubject || "all";

  function statusFor(b: Bookmark): ResourceRecord | null {
    if (b.open && b.open.type === "resource") {
      const { subject: s, chapter } = ALS_UI.findChapter(state, b.subjectId, b.chapterNumber);
      if (s && chapter) {
        const r = ALS_RESOURCES.listForChapter(s, chapter).find(x => x.type === b.open!.resourceType);
        if (r) return ALS_RESOURCES.get(r, chapter.status);
      }
    }
    return null;
  }

  function render() {
    const all = ALS_BOOKMARKS.list();
    const list = all.filter(b => (kind === "all" || b.kind === kind) && (subject === "all" || b.subjectId === subject));
    const acc = ALS_ACCOUNTS.current();
    const subjects = Array.from(new Set(all.map(b => b.subjectId))).map(id => ({ id, title: (all.find(b => b.subjectId === id) || ({} as Partial<Bookmark>)).subjectTitle || id }));
    container.innerHTML = `
      <div class="screen-container view-enter als-screen">
        <div class="als-page-head">
          <div>
            <h1>My Bookmarks</h1>
            <p>Lessons, notes and videos you saved to come back to. Saved on this device for <b>${esc(acc ? acc.name : "this student")}</b>. ${ALS_UI.demoBadge("Stored in this browser")}</p>
          </div>
          <div class="als-head-stats"><div><b>${all.length}</b><span>Saved</span></div></div>
        </div>
        <div class="als-filter-row">
          <div class="als-chips">${ALS_BM_KINDS.map(k => `<button class="als-filter-chip ${kind === k.id ? "is-on" : ""}" data-kind="${k.id}">${k.label}${k.id !== "all" ? ` <small>${all.filter(b => b.kind === k.id).length}</small>` : ""}</button>`).join("")}</div>
          ${subjects.length > 1 ? `<select class="als-select" id="bm-subject"><option value="all">All subjects</option>${subjects.map(s => `<option value="${esc(s.id)}" ${subject === s.id ? "selected" : ""}>${esc(s.title)}</option>`).join("")}</select>` : ""}
        </div>
        ${!all.length ? ALS_UI.emptyState({ title: "No bookmarks yet", text: "Tap the bookmark icon on any video, PDF, lesson or recording to save it here.", actionLabel: "Browse My Learning", actionId: "bm-browse" })
          : !list.length ? `<div class="lms-card als-muted" style="text-align:center;padding:28px">No bookmarks match this filter.</div>`
          : `<div class="als-card-grid">${list.map(b => {
              const rec = statusFor(b);
              return `
                <div class="als-bm-card">
                  <div class="als-bm-top"><span class="als-bm-icon als-kind-${esc(b.kind)}">${ALS_BM_ICON[b.kind as string] || "★"}</span><span class="als-muted">${esc(b.subjectTitle || "")}${b.chapterNumber ? ` • Chapter ${b.chapterNumber}` : ""}</span></div>
                  <h3>${esc(b.title)}</h3>
                  <div class="als-bm-meta">${rec ? ALS_UI.statusChip(rec.status) : ""}<span class="als-muted">Saved ${ALS_UI.timeAgo(b.savedAt as string)}</span></div>
                  ${rec ? ALS_UI.progressBar(rec.status === "completed" ? 100 : rec.progress || 0) : ""}
                  <div class="als-bm-actions"><button class="btn-primary" data-open="${esc(b.id)}">Open</button><button class="btn-secondary" data-remove="${esc(b.id)}">Remove</button></div>
                </div>`;
            }).join("")}</div>`}
      </div>`;
    container.querySelectorAll<HTMLElement>("[data-kind]").forEach(btn => btn.addEventListener("click", () => { kind = btn.getAttribute("data-kind") as string; state.bookmarksKind = kind; render(); }));
    container.querySelector<HTMLElement>("#bm-subject")?.addEventListener("change", e => { subject = (e.target as HTMLSelectElement).value; state.bookmarksSubject = subject; render(); });
    container.querySelector<HTMLElement>("#bm-browse")?.addEventListener("click", () => app.navigateTo("03"));
    container.querySelectorAll<HTMLElement>("[data-remove]").forEach(btn => btn.addEventListener("click", () => {
      ALS_BOOKMARKS.remove(btn.getAttribute("data-remove") as string);
      app.showToast("Bookmark removed");
      render();
    }));
    container.querySelectorAll<HTMLElement>("[data-open]").forEach(btn => btn.addEventListener("click", () => open(ALS_BOOKMARKS.list().find(b => b.id === btn.getAttribute("data-open")))));
  }

  function open(b: Bookmark | undefined): void {
    if (!b) return;
    if (b.open && b.open.type === "resource") {
      const { subject: s, chapter } = ALS_UI.findChapter(state, b.subjectId, b.chapterNumber);
      if (!s || !chapter) { app.showToast("This item is no longer available"); return; }
      const r = ALS_RESOURCES.listForChapter(s, chapter).find(x => x.type === b.open!.resourceType);
      ALS_UI.openResource(app, state, r!, chapter.status, render);
    } else if (b.open && b.open.type === "recording") {
      state.liveActiveTab = "recording";
      app.navigateTo("12");
    }
  }

  render();
}
