// Screen 16: Notification Centre – read/unread, unread count, categories, preferences, history.
// In-app only. Push / email / SMS delivery needs the ALS notification backend (not connected).

import { ICONS } from '../components/icons';
import { ALS_UI } from '../components/alsUi';
import { ALS_NOTIFY } from '../services/alsServices';
import type { LMSApp } from '../app';
import type { AppState } from '../types/app';
import type { NotificationPrefs } from '../types/models';

export function renderNotificationsScreen(container: HTMLElement, state: AppState, app: LMSApp): void {
  const esc = ALS_UI.esc;
  let filter = state.notifFilter || "all";

  function catOf(id: string): { label: string; color: string } { return ALS_NOTIFY.categories.find(c => c.id === id) || { label: "Update", color: "#1265B5" }; }

  function render() {
    const all = ALS_NOTIFY.list();
    const unread = all.filter(n => !n.read).length;
    const list = all.filter(n => filter === "all" || (filter === "unread" ? !n.read : n.category === filter));
    const prefs = ALS_NOTIFY.prefs();
    container.innerHTML = `
      <div class="screen-container view-enter als-screen">
        <div class="als-page-head">
          <div>
            <h1>Notifications</h1>
            <p>Assignments, exams, live classes, results and teacher announcements in one place. ${ALS_UI.demoBadge("Demo history")}</p>
          </div>
          <div class="als-head-actions">
            <span class="als-unread-pill">${unread} unread</span>
            <button class="btn-secondary" id="nt-all-read" ${unread ? "" : "disabled"}>Mark all as read</button>
          </div>
        </div>
        <div class="als-two-col als-two-col-wide">
          <div>
            <div class="als-chips" style="margin-bottom:14px">
              <button class="als-filter-chip ${filter === "all" ? "is-on" : ""}" data-f="all">All <small>${all.length}</small></button>
              <button class="als-filter-chip ${filter === "unread" ? "is-on" : ""}" data-f="unread">Unread <small>${unread}</small></button>
              ${ALS_NOTIFY.categories.map(c => `<button class="als-filter-chip ${filter === c.id ? "is-on" : ""}" data-f="${c.id}"><i class="als-cat-dot" style="background:${c.color}"></i>${esc(c.label)}</button>`).join("")}
            </div>
            ${!list.length ? ALS_UI.emptyState({ title: filter === "unread" ? "You're all caught up!" : "Nothing here yet", text: "New updates from your teachers and classes will appear here." })
              : `<div class="als-notif-list">${list.map(n => {
                const c = catOf(n.category);
                return `
                  <div class="als-notif ${n.read ? "" : "is-unread"}" data-open="${esc(n.id)}" tabindex="0" role="button">
                    <span class="als-notif-cat" style="--c:${c.color}">${esc(c.label)}</span>
                    <div class="als-notif-body"><b>${esc(n.title)}</b><span>${esc(n.body || "")}</span><small>${ALS_UI.timeAgo(n.createdAt)}</small></div>
                    <div class="als-notif-actions">
                      <button class="als-icon-btn" data-toggle="${esc(n.id)}" title="${n.read ? "Mark as unread" : "Mark as read"}">${n.read ? "◯" : "●"}</button>
                      <button class="als-icon-btn" data-del="${esc(n.id)}" title="Remove">${ICONS.close(14)}</button>
                    </div>
                  </div>`;
              }).join("")}</div>`}
          </div>
          <div class="als-side-stack">
            <div class="lms-card">
              <h3 class="als-h3">Notification preferences</h3>
              <p class="als-muted" style="margin-bottom:10px">Choose what appears in your notification centre.</p>
              ${ALS_NOTIFY.categories.map(c => `
                <label class="als-pref-row"><span><i class="als-cat-dot" style="background:${c.color}"></i>${esc(c.label)}</span>
                  <span class="lms-toggle-switch"><input type="checkbox" data-pref="${c.prefKey}" ${prefs[c.prefKey] ? "checked" : ""}/><span class="lms-toggle-slider"></span></span></label>`).join("")}
              <h4 class="als-h4">Delivery channels</h4>
              ${ALS_NOTIFY.channels.map(ch => `
                <div class="als-pref-row ${ch.available ? "" : "is-disabled"}"><span>${esc(ch.label)}${ch.available ? "" : ` <small class="als-muted">– needs ALS backend</small>`}</span>
                  <span class="lms-toggle-switch"><input type="checkbox" ${ch.available ? "checked disabled" : "disabled"}/><span class="lms-toggle-slider"></span></span></div>`).join("")}
              ${ALS_UI.notice("Push, email and SMS are not connected in this demo. Nothing is sent outside this browser.")}
            </div>
            <div class="lms-card">
              <h3 class="als-h3">Teacher announcements</h3>
              ${ALS_NOTIFY.announcements().map(a => `<div class="als-ann"><b>${esc(a.title)}</b><span>${esc(a.body)}</span><small>${esc(a.teacher)} • ${esc(a.subject)} • ${ALS_UI.timeAgo(a.date)}</small></div>`).join("")}
            </div>
          </div>
        </div>
      </div>`;

    container.querySelector<HTMLElement>("#nt-all-read")?.addEventListener("click", () => { ALS_NOTIFY.markAllRead(); app.showToast("All notifications marked as read"); render(); });
    container.querySelectorAll<HTMLElement>("[data-f]").forEach(b => b.addEventListener("click", () => { filter = b.getAttribute("data-f") as string; state.notifFilter = filter; render(); }));
    container.querySelectorAll<HTMLElement>("[data-toggle]").forEach(b => b.addEventListener("click", e => {
      e.stopPropagation();
      const n = ALS_NOTIFY.list().find(x => x.id === b.getAttribute("data-toggle"))!;
      ALS_NOTIFY.setRead(n.id, !n.read);
      render();
    }));
    container.querySelectorAll<HTMLElement>("[data-del]").forEach(b => b.addEventListener("click", e => {
      e.stopPropagation();
      ALS_NOTIFY.remove(b.getAttribute("data-del") as string);
      app.showToast("Notification removed");
      render();
    }));
    container.querySelectorAll<HTMLElement>("[data-open]").forEach(row => {
      const go = () => {
        const n = ALS_NOTIFY.list().find(x => x.id === row.getAttribute("data-open"))!;
        ALS_NOTIFY.setRead(n.id, true);
        if (n.target && n.target !== "16") app.navigateTo(n.target); else render();
      };
      row.addEventListener("click", go);
      row.addEventListener("keydown", e => { if ((e as KeyboardEvent).key === "Enter") go(); });
    });
    container.querySelectorAll<HTMLInputElement>("[data-pref]").forEach(inp => inp.addEventListener("change", () => {
      ALS_NOTIFY.setPref(inp.getAttribute("data-pref") as keyof NotificationPrefs, inp.checked);
      app.showToast("Notification preferences saved");
    }));
  }

  render();
}
