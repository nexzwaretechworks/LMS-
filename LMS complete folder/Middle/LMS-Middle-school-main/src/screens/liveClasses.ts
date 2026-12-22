// Screen 12: Live Classes
// Upcoming sessions, live status, join interface, reminders (saved per student),
// teacher-approved recordings and attendance status.
// No live-class provider is connected: the classroom is a demonstration and no meeting links exist.

import { ICONS } from '../components/icons';
import { ALS_UI } from '../components/alsUi';
import { ALS_LIVE, ALS_NOTIFY } from '../services/alsServices';
import type { LMSApp } from '../app';
import type { AppState } from '../types/app';
import type { ApprovedRecording, LiveClass } from '../types/models';

export function renderLiveClassesScreen(container: HTMLElement, state: AppState, app: LMSApp): void {
  const { liveClasses } = state;
  let activeTab = state.liveActiveTab || "upcoming"; // upcoming, live, recording, attendance
  state.liveActiveTab = null;
  const esc = ALS_UI.esc;

  // Restore saved reminders for this student
  const saved = ALS_LIVE.reminders();
  if (saved) liveClasses.forEach(c => { if (saved[c.id] !== undefined) c.reminderSet = saved[c.id]; });

  const statusText = (cls: LiveClass): string => cls.status === "live" ? "In session now" : cls.status === "upcoming" ? (cls.timing.startsWith("Tomorrow") ? "Starts tomorrow" : cls.timing.startsWith("Today") ? "Starts in 2 hours" : "Scheduled") : "Ended";

  function recordingCard(rec: ApprovedRecording): string {
    const item = { id: "rec:" + rec.id, kind: "recording", title: rec.title, subjectId: (rec.subject || "").toLowerCase().split(" ")[0], subjectTitle: rec.subject, open: { type: "recording" } };
    return `
      <div class="live-card">
        <div>
          <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px;">
            <span class="badge-status badge-emerald">✓ Approved recording</span>
            ${ALS_UI.bookmarkButton(item, true)}
          </div>
          <h3 style="font-size: 18px; font-weight: 800; color: #1E293B; margin-bottom: 6px;">${esc(rec.title)}</h3>
          <div style="font-size: 13.5px; color: var(--primary); font-weight: 700; margin-bottom: 4px;">Recorded ${esc(rec.recordedOn)}</div>
          <div style="font-size: 13px; color: var(--text-secondary);">By <strong>${esc(rec.teacher)}</strong> • Approved by ${esc(rec.approvedBy)} on ${esc(rec.approvedOn)}</div>
        </div>
        <div style="margin-top: 20px; padding-top: 16px; border-top: 1px solid #E2E8F0; display: flex; align-items: center; justify-content: space-between;">
          <span style="font-size: 12px; color: #64748B;">Duration: ${esc(rec.duration)}</span>
          <button class="btn-primary watch-rec-btn" data-rec-id="${rec.id}" style="padding: 8px 18px; background: linear-gradient(135deg, #0284C7, #0EA5E9);">Watch Recording</button>
        </div>
      </div>`;
  }

  function attendanceView() {
    const sum = ALS_LIVE.attendanceSummary();
    const joins = ALS_LIVE.joinLog();
    const label = { present: "Present", partial: "Partly attended", absent: "Absent" };
    return `
      <div class="als-kpi-row">
        <div class="als-kpi"><span>Live-class attendance</span><b>${sum.percent}%</b>${ALS_UI.progressBar(sum.percent, sum.percent < 75 ? "is-warn" : "")}<small>Last ${sum.total} sessions</small></div>
        <div class="als-kpi"><span>Present</span><b>${sum.present}</b><small>Attended most of the session</small></div>
        <div class="als-kpi"><span>Partly attended</span><b>${sum.partial}</b><small>Joined late or left early</small></div>
        <div class="als-kpi"><span>Absent</span><b>${sum.absent}</b><small>Recording available</small></div>
      </div>
      <div class="lms-card">
        <table class="als-table">
          <thead><tr><th>Session</th><th>Date</th><th>Teacher</th><th>Time in class</th><th>Status</th></tr></thead>
          <tbody>
            ${liveClasses.filter(c => joins[c.id]).map(c => `<tr><td><b>${esc(c.title)}</b></td><td>Today</td><td>${esc(c.teacher)}</td><td>Joined ${new Date(joins[c.id]).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</td><td><span class="als-status-chip als-status-in-progress">Joined (demo)</span></td></tr>`).join("")}
            ${ALS_LIVE.attendance().map(a => `<tr><td><b>${esc(a.title)}</b></td><td>${new Date(a.date).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</td><td>${esc(a.teacher)}</td><td>${a.attendedMinutes} / ${a.minutes} min</td><td><span class="als-status-chip als-status-${a.status === "present" ? "completed" : a.status === "partial" ? "in-progress" : "not-started"}">${label[a.status]}</span></td></tr>`).join("")}
          </tbody>
        </table>
        <p class="als-muted" style="margin-top:10px">Live-class attendance only (online sessions). ${ALS_UI.demoBadge("Sample records")} Real attendance will come from the live-class provider.</p>
      </div>`;
  }

  function renderView() {
    let filtered = liveClasses;
    if (activeTab === "live") {
      filtered = liveClasses.filter(c => c.status === "live");
    } else if (activeTab === "upcoming") {
      filtered = liveClasses.filter(c => c.status === "upcoming" || c.status === "live");
    }
    const liveCount = liveClasses.filter(c => c.status === "live").length;

    container.innerHTML = `
      <div class="screen-container view-enter">

        <!-- Screen Header -->
        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 18px; gap: 12px; flex-wrap: wrap;">
          <div>
            <h1 style="font-size: 26px; font-weight: 800; color: #1E293B; letter-spacing: -0.5px;">Live Classes</h1>
            <p style="font-size: 14px; color: var(--text-secondary); margin-top: 2px;">
              Join interactive live sessions with your school teachers and participate in real-time polls.
            </p>
          </div>
          <span class="badge-status badge-purple" style="font-size: 13px; padding: 6px 14px;">
            <span style="width: 8px; height: 8px; border-radius: 50%; background: #EF4444; display: inline-block;"></span>
            ${liveCount} Class${liveCount === 1 ? "" : "es"} Live Now
          </span>
        </div>
        ${ALS_UI.notice(esc(ALS_LIVE.providerLabel) + " " + ALS_UI.demoBadge("Demo"))}

        <!-- Filter Tabs -->
        <div class="tabs-nav-bar">
          <button class="tab-pill-btn ${activeTab === 'upcoming' ? 'active' : ''}" data-tab="upcoming">Upcoming</button>
          <button class="tab-pill-btn ${activeTab === 'live' ? 'active' : ''}" data-tab="live">Live Now</button>
          <button class="tab-pill-btn ${activeTab === 'recording' ? 'active' : ''}" data-tab="recording">Recordings</button>
          <button class="tab-pill-btn ${activeTab === 'attendance' ? 'active' : ''}" data-tab="attendance">Attendance</button>
        </div>

        ${activeTab === "attendance" ? attendanceView() : activeTab === "recording" ? `
          <p class="als-muted" style="margin: -4px 0 14px;">Only recordings approved by your teacher are shown here.</p>
          <div class="live-classes-grid">${ALS_LIVE.recordings().map(recordingCard).join("")}</div>
        ` : `
        <!-- Classes Grid -->
        <div class="live-classes-grid">
          ${filtered.map(cls => `
            <div class="live-card">
              <div>
                <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px;">
                  <span class="badge-status ${cls.status === 'live' ? 'badge-emerald' : 'badge-purple'}">
                    ${cls.status === 'live' ? ICONS.liveDot(12) + ' Live Now' : cls.statusLabel}
                  </span>
                  <span style="font-size: 12.5px; color: var(--text-muted); font-weight: 600;">${cls.subject}</span>
                </div>

                <h3 style="font-size: 18px; font-weight: 800; color: #1E293B; margin-bottom: 6px;">
                  ${cls.title}
                </h3>

                <div style="font-size: 13.5px; color: var(--primary); font-weight: 700; margin-bottom: 4px;">
                  ${cls.timing}
                </div>

                <div style="font-size: 13px; color: var(--text-secondary);">
                  By <strong>${cls.teacher}</strong> • ${cls.department}
                </div>
                <div class="als-live-status">Session status: <b>${statusText(cls)}</b>${ALS_LIVE.joinLog()[cls.id] ? ` • You joined at ${new Date(ALS_LIVE.joinLog()[cls.id]).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : ""}</div>
              </div>

              <div style="margin-top: 20px; padding-top: 16px; border-top: 1px solid #E2E8F0; display: flex; align-items: center; justify-content: space-between;">
                ${cls.status === 'live' ? `
                  <span style="font-size: 12px; color: #059669; font-weight: 700; display: inline-flex; align-items: center; gap: 6px; white-space: nowrap;">${ICONS.classmates(22)} ${cls.attendees} joined</span>
                  <button class="btn-primary join-live-btn" data-class-id="${cls.id}" style="padding: 8px 16px; white-space: nowrap; display: inline-flex; align-items: center; gap: 4px;">
                    Join Class <span class="lu-btn-icon-chip">${ICONS.video(18)}</span>
                  </button>
                ` : `
                  <span style="font-size: 12px; color: #64748B;">${statusText(cls)}</span>
                  <button class="btn-secondary toggle-reminder-btn ${cls.reminderSet ? 'is-on' : ''}" data-class-id="${cls.id}">
                    ${ICONS.bell(18)} ${cls.reminderSet ? 'Reminder Set' : 'Remind Me'}
                  </button>
                `}
              </div>

            </div>
          `).join('')}
        </div>`}

      </div>
    `;

    // Tab buttons
    container.querySelectorAll<HTMLElement>(".tab-pill-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        activeTab = btn.getAttribute("data-tab") as string;
        renderView();
      });
    });

    ALS_UI.bindBookmarkButtons(container, app);

    // Reminder toggles (saved per student; adds an in-app notification)
    container.querySelectorAll<HTMLElement>(".toggle-reminder-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-class-id") as string;
        const cls = liveClasses.find(c => c.id === id)!;
        cls.reminderSet = !cls.reminderSet;
        ALS_LIVE.setReminder(id, cls.reminderSet);
        if (cls.reminderSet) {
          const n = ALS_NOTIFY.push({ category: "live", title: `Reminder set: ${cls.title}`, body: `${cls.timing} • ${cls.teacher}. You'll see it in your notification centre.`, target: "12" });
          app.showToast(n ? `Reminder set for ${cls.title}` : "Reminder saved – live-class notifications are switched off in your settings");
        } else app.showToast(`Reminder removed`);
        renderView();
      });
    });

    // Recording player (demo)
    container.querySelectorAll<HTMLElement>(".watch-rec-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const rec = ALS_LIVE.recordings().find(r => r.id === btn.getAttribute("data-rec-id"))!;
        app.showModal(`
          <div class="als-viewer">
            <span class="als-kicker">Approved recording • ${esc(rec.subject)}</span>
            <h3>${esc(rec.title)}</h3>
            <div class="als-rec-player"><div class="als-rec-play">▶</div><span>${esc(rec.duration)} • ${esc(rec.teacher)}</span></div>
            ${ALS_UI.notice("Demo player – the approved video file will stream from secure ALS content storage once connected.")}
            <button class="btn-primary" style="width:100%" onclick="window.closeLmsModal()">Close</button>
          </div>`);
      });
    });

    // Join Live simulation (demo classroom – no provider, no meeting link)
    container.querySelectorAll<HTMLElement>(".join-live-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const cls = liveClasses.find(c => c.id === btn.getAttribute("data-class-id")) || liveClasses[0];
        ALS_LIVE.recordJoin(cls.id);
        app.showModal(`
          <div style="padding: 10px; max-width: 500px;">
            <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px;">
              <div>
                <h3 style="font-size: 18px; font-weight: 800; color: #1E293B; display: flex; align-items: center; gap: 8px;">${ICONS.liveDot(16)} ${esc(cls.title)} (Live Class)</h3>
                <span style="font-size: 12.5px; color: #059669; font-weight: 700;">Host: ${esc(cls.teacher)} • ${esc(cls.department)}</span>
              </div>
              <span class="badge-status badge-purple">${(cls.attendees || 38) + 1} Students</span>
            </div>

            <!-- Virtual Classroom Screen -->
            <div style="height: 220px; background: #0F172A; border-radius: 12px; display: flex; flex-direction: column; align-items: center; justify-content: center; color: #FFFFFF; position: relative; margin-bottom: 16px;">
              <div style="width: 64px; height: 64px; border-radius: 50%; background: #1265B5; display: flex; align-items: center; justify-content: center; font-size: 28px; margin-bottom: 8px;">
                👩‍🏫
              </div>
              <div style="font-size: 14px; font-weight: 700;">${esc(cls.teacher)} (Sharing Screen)</div>
              <span style="font-size: 12px; color: #94A3B8;">Topic: Cell Wall vs Cell Membrane in Plants</span>
              <div style="position: absolute; top: 12px; right: 14px; background: #F59A23; color: #17324D; padding: 3px 10px; border-radius: 6px; font-size: 11px; font-weight: 800;">DEMO CLASSROOM</div>
              <div style="position: absolute; bottom: 12px; left: 16px; background: rgba(0,0,0,0.5); padding: 4px 10px; border-radius: 6px; font-size: 11px;">
                Mic: Muted • Cam: Off
              </div>
            </div>
            ${ALS_UI.notice("Live-class provider not connected. This is a demonstration – no meeting link is opened and no audio/video is shared. Your join time is noted for attendance (demo).")}

            <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 14px;">
              <button class="btn-secondary" id="als-raise-hand">
                ✋ Raise Hand
              </button>
              <button class="btn-primary" style="background: #EF4444;" onclick="window.closeLmsModal()">
                Leave Class
              </button>
            </div>
          </div>
        `);
        document.getElementById("als-raise-hand")?.addEventListener("click", () => app.showToast(`Hand raised (demo) – ${cls.teacher} would be notified in a real session.`));
        renderView();
      });
    });
  }

  renderView();
}
