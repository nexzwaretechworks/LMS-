// Screen 05: Chapter Learning - Video Lesson & Resources
// Supports Screen 05 (In-Progress Mode) and Screen 07 (Completed Mode)

import { ICONS } from '../components/icons';
import { GRAPHICS } from '../components/graphics';
import { triggerConfetti } from '../components/confetti';
import { ALS_UI } from '../components/alsUi';
import { ALS_RESOURCES } from '../services/alsServices';
import type { LMSApp } from '../app';
import type { AppState } from '../types/app';

export function renderVideoLessonScreen(container: HTMLElement, state: AppState, app: LMSApp): void {
  const lesson = state.currentLesson || {
    subjectId: "science",
    subjectName: "Science",
    chapterNumber: 3,
    chapterTitle: "Chapter 3: Heat",
    duration: "14:35",
    videoTitle: "Heat Transfer, Conduction & Temperature Dynamics",
    instructor: "Ms. Revathi • Physics & Chemistry Specialist",
    isCompleted: false,
    progress: 72,
    theme: "heat",
    description: "Understand the fundamentals of thermal energy, conduction, convection, radiation, and clinical vs laboratory thermometers.",
    checklist: [
      { id: "vid", title: "Video Lesson", done: true, meta: "14 mins" },
      { id: "notes", title: "Chapter Notes", done: true, meta: "PDF Downloaded" },
      { id: "concepts", title: "Key Concepts", done: false, meta: "5 Principles" },
      { id: "quiz", title: "Practice Quiz", done: false, meta: "10 Questions" },
      { id: "worksheet", title: "Worksheet", done: false, meta: "Homework" }
    ]
  };

  let isPlaying = false;
  let currentTime = 0;
  const totalSeconds = 875; // 14 mins 35 secs
  let playInterval: ReturnType<typeof setInterval> | undefined = undefined;

  // ALS resource-level tracking for this chapter
  const alsSubject = state.subjects.find(s => s.id === lesson.subjectId);
  const alsChapter = alsSubject && (alsSubject.chapters || []).find(c => c.number === lesson.chapterNumber);
  const alsChStatus = alsChapter ? alsChapter.status : (lesson.isCompleted ? "completed" : "in-progress");
  const alsResources = alsSubject && alsChapter ? ALS_RESOURCES.listForChapter(alsSubject, alsChapter) : [];
  const alsVideoRes = alsResources.find(r => r.type === "video");
  const ALS_SPEEDS = [1, 1.5, 2, 8];
  let speedIdx = 0;
  if (alsVideoRes) {
    const rec = ALS_RESOURCES.get(alsVideoRes, alsChStatus);
    if (rec.status !== "completed" && rec.watchedSec) currentTime = Math.min(totalSeconds - 1, rec.watchedSec); // resume position
  }
  function alsSummary() { return alsSubject && alsChapter ? ALS_RESOURCES.chapterSummary(alsSubject, alsChapter) : null; }
  function alsVideoRec() { return alsVideoRes ? ALS_RESOURCES.get(alsVideoRes, alsChStatus) : null; }
  function alsWatchLabel() {
    const r = alsVideoRec();
    if (!r) return "";
    const pct = r.status === "completed" ? 100 : Math.round((r.watchedSec || 0) / totalSeconds * 100);
    return r.status === "completed" ? "Video completed ✓" : `Watched ${pct}% • completes at 90%`;
  }
  function alsChecklistHtml() {
    const sum = alsSummary();
    if (!sum) return "";
    const ICON = { video: "▶", pdf: "PDF", lesson: "Aa", practice: "✓", worksheet: "✎" };
    return sum.items.map(i => `
      <div class="checklist-item als-check-item ${i.record.status === "completed" ? "done" : ""}" data-als-res="${i.resource.type}" role="button" tabindex="0" title="${ALS_UI.esc(i.resource.rule)}">
        <div class="lu-plain-icon-box" style="display:flex;">
          ${i.record.status === "completed" ? GRAPHICS.checkDoneIcon(22) : i.record.status === "in-progress" ? `<span class="als-half-icon">${ICON[i.resource.type]}</span>` : GRAPHICS.checkTodoIcon(22)}
        </div>
        <div style="flex: 1; min-width: 0;">
          <div style="font-size: 13.5px; font-weight: 700; color: ${i.record.status === "completed" ? '#1E293B' : '#475569'};">${ALS_UI.esc(i.resource.typeLabel)}</div>
          <div style="display:flex;align-items:center;gap:6px;margin-top:3px;">${ALS_UI.statusChip(i.record.status)}${i.record.score ? `<span style="font-size: 11.5px; color: #10B981; font-weight: 700;">Score: ${ALS_UI.esc(i.record.score)}</span>` : ""}</div>
        </div>
        ${ALS_UI.bookmarkButton(ALS_UI.resourceBookmarkItem(i.resource), true)}
      </div>`).join("");
  }
  function alsPaintTracking() {
    const sum = alsSummary();
    const list = container.querySelector<HTMLElement>("#als-lesson-checklist");
    if (list) { list.innerHTML = alsChecklistHtml(); bindChecklist(); }
    const pctEl = container.querySelector<HTMLElement>("#als-chapter-pct");
    if (pctEl && sum) pctEl.textContent = sum.percent + "%";
    const barEl = container.querySelector<HTMLElement>("#als-chapter-bar");
    if (barEl && sum) barEl.style.width = sum.percent + "%";
    const sub = container.querySelector<HTMLElement>("#als-chapter-sub");
    if (sub && sum) sub.textContent = `${sum.completed} of ${sum.total} resources completed`;
    const w = container.querySelector<HTMLElement>("#als-watch-label");
    if (w) w.textContent = alsWatchLabel();
  }
  function bindChecklist() {
    container.querySelectorAll<HTMLElement>("[data-als-res]").forEach(row => {
      const go = () => {
        const type = row.getAttribute("data-als-res");
        const res = alsResources.find(r => r.type === type);
        if (!res) return;
        if (type === "video") { app.showToast(alsWatchLabel()); return; }
        ALS_UI.openResource(app, state, res, alsChStatus, () => { alsPaintTracking(); alsCheckChapterComplete(); });
      };
      row.addEventListener("click", go);
      row.addEventListener("keydown", e => { if (e.key === "Enter") go(); });
    });
    ALS_UI.bindBookmarkButtons(container, app);
  }
  // Chapter is completed only when every resource is genuinely completed
  function alsCheckChapterComplete() {
    const sum = alsSummary();
    if (!sum || sum.completed !== sum.total || !alsChapter || alsChapter.status === "completed") return;
    alsChapter.status = "completed";
    alsChapter.statusLabel = "Completed";
    alsChapter.badgeColor = "emerald";
    lesson.isCompleted = true;
    lesson.progress = 100;
    state.student.points = (state.student.points || 0) + 50;
    if (app.updateHeaderStats) app.updateHeaderStats();
    triggerConfetti();
    app.showToast("🎉 Chapter completed – every resource is done! +50 Points", "success");
    renderView();
  }

  function formatTime(seconds: number): string {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
  }

  function getVideoVisual() {
    if (lesson.theme === "heat" || lesson.chapterNumber === 3) {
      return GRAPHICS.heatWaveIllustration(340, 240);
    }
    return GRAPHICS.cell3D(340, 240);
  }

  function renderView() {
    const isComp = Boolean(lesson.isCompleted);

    container.innerHTML = `
      <div class="screen-container view-enter">
        
        <!-- Breadcrumb (< Subject > Chapter Title) matching Screen 05 / 07 -->
        <div class="lms-breadcrumb-nav">
          <span class="crumb-link" id="crumb-subject">&lt; ${lesson.subjectName}</span>
          <span style="color: #94A3B8; font-weight: 400;">&gt;</span>
          <span class="crumb-active">${lesson.chapterTitle}</span>
        </div>

        <!-- 2-Column Video Lesson Layout -->
        <div class="video-screen-layout">
          
          <!-- Left Column: Video Player & Controls -->
          <div class="video-main-col">
            <div class="video-player-container">
              
              <!-- Video Canvas Stage -->
              <div class="video-canvas-stage" id="video-stage">
                <div id="video-stage-graphic" style="transition: transform 0.4s ease; display: flex; align-items: center; justify-content: center; width: 100%; height: 100%;">
                  ${getVideoVisual()}
                </div>
                
                <!-- Center Play Overlay Button -->
                <div class="video-play-center-btn" id="center-play-btn" style="${isPlaying ? 'opacity: 0; pointer-events: none;' : 'opacity: 1;'}">
                  ${ICONS.play(32)}
                </div>

                <!-- Top Left Tag -->
                <div style="position: absolute; top: 16px; left: 16px; background: rgba(0,0,0,0.65); backdrop-filter: blur(8px); padding: 5px 14px; border-radius: var(--radius-pill); font-size: 12px; font-weight: 700; color: #FFFFFF; display: flex; align-items: center; gap: 8px;">
                  <span style="width: 8px; height: 8px; border-radius: 50%; background: ${isComp ? '#10B981' : '#EF4444'}; display: inline-block;"></span>
                  ${isComp ? 'Completed Lesson' : '3D Interactive Lesson'}
                </div>
              </div>

              <!-- Video Controls Bar -->
              <div class="video-controls-bar">
                <!-- Timeline Scrubber -->
                <div class="video-timeline-scrubber" id="timeline-scrubber">
                  <div class="video-timeline-progress" id="timeline-bar" style="width: ${(currentTime / totalSeconds) * 100}%;">
                    <div class="video-timeline-knob"></div>
                  </div>
                </div>

                <div class="video-buttons-row">
                  <div style="display: flex; align-items: center; gap: 14px;">
                    <button class="video-ctrl-btn" id="ctrl-play-pause-btn">
                      ${isPlaying ? ICONS.pause(20) : ICONS.play(20)}
                    </button>
                    <span style="font-size: 12.5px; font-weight: 600; color: #CBD5E1;" id="time-display">
                      ${formatTime(currentTime)} / ${lesson.duration || '14:35'}
                    </span>
                  </div>

                  <div style="display: flex; align-items: center; gap: 12px;">
                    <span id="als-watch-label" style="font-size: 11.5px; font-weight: 700; color: #CBD5E1;">${alsWatchLabel()}</span>
                    <button class="video-ctrl-btn" id="ctrl-speed-btn" title="Playback speed (8x is for demos)">${ALS_SPEEDS[speedIdx]}x</button>
                    <button class="video-ctrl-btn" title="HD Quality">1080p</button>
                    <button class="video-ctrl-btn" id="ctrl-fullscreen-btn" title="Fullscreen">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>
                    </button>
                  </div>
                </div>
              </div>

            </div>

            <!-- Action Buttons Row below Video -->
            <div class="video-action-bottom-bar">
              ${!isComp ? `
                <!-- In-Progress Mode: Single prominent [▶ Continue Learning] button -->
                <button class="btn-continue-learning-pill" id="continue-learning-action-btn">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>
                  Continue Learning
                </button>
              ` : `
                <!-- Completed Mode: [ Rewatch Lesson ] and [ View Notes ] side-by-side -->
                <div class="completed-buttons-group">
                  <button class="btn-rewatch-pill" id="rewatch-lesson-action-btn">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M1 4v6h6"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>
                    Rewatch Lesson
                  </button>
                  <button class="btn-notes-pill" id="view-notes-action-btn">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                    View Notes
                  </button>
                </div>
              `}
            </div>

            <!-- Lesson Overview Card -->
            <div class="lms-card" style="margin-top: 20px;">
              <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px;">
                <div>
                  <h3 style="font-size: 18px; font-weight: 800; color: #1E293B;">${lesson.videoTitle || lesson.chapterTitle}</h3>
                  <span style="font-size: 13px; color: var(--primary); font-weight: 700;">${lesson.instructor || 'Ms. Revathi • Subject Specialist'}</span>
                </div>
                <span style="display:flex;align-items:center;gap:8px;">
                  ${alsVideoRes ? ALS_UI.bookmarkButton(ALS_UI.resourceBookmarkItem(alsVideoRes)) : ''}
                  <span class="badge-status ${isComp ? 'badge-emerald' : 'badge-purple'}">
                    ${isComp ? 'Completed' : 'Class 7 NCERT'}
                  </span>
                </span>
              </div>
              <p style="font-size: 14px; color: #475569; line-height: 1.55;">
                ${lesson.description || 'Master key concepts with interactive 3D simulations, step-by-step illustrations, and comprehensive summary notes.'}
              </p>
            </div>
          </div>

          <!-- Right Column: Chapter Progress & Lesson Checklist -->
          <div class="video-resources-col">
            <div class="lesson-resources-card">
              
              ${!isComp ? `
                <!-- In-Progress Mode Header: Chapter Progress with 72% green bar -->
                <div style="margin-bottom: 18px;">
                  <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px;">
                    <h3 style="font-size: 16px; font-weight: 800; color: #1E293B;">Chapter Progress</h3>
                    <span id="als-chapter-pct" style="font-size: 14px; font-weight: 800; color: #10B981;">${alsSummary() ? alsSummary()!.percent : (lesson.progress || 72)}%</span>
                  </div>
                  <div class="ongoing-bar-track" style="height: 8px;">
                    <div class="ongoing-bar-fill" id="als-chapter-bar" style="width: ${alsSummary() ? alsSummary()!.percent : (lesson.progress || 72)}%;"></div>
                  </div>
                  <div id="als-chapter-sub" style="font-size: 12px; color: #64748B; font-weight: 600; margin-top: 6px;">${alsSummary() ? `${alsSummary()!.completed} of ${alsSummary()!.total} resources completed` : ''}</div>
                </div>
              ` : `
                <!-- Completed Mode Header: Chapter Status [✔ Completed] -->
                <div style="margin-bottom: 18px;">
                  <h3 style="font-size: 15px; font-weight: 800; color: #64748B; margin-bottom: 8px; text-transform: uppercase; letter-spacing: 0.5px;">Chapter Status</h3>
                  <div class="completed-status-pill" style="font-size: 13.5px; padding: 7px 20px;">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                    <span>Completed</span>
                  </div>
                </div>
              `}

              <!-- Lesson Checklist (resource-level completion; click a row to open it) -->
              <div class="checklist-container" id="als-lesson-checklist">
                ${alsResources.length ? alsChecklistHtml() : (lesson.checklist || []).map(item => `
                  <div class="checklist-item ${item.done ? 'done' : ''}">
                    <div class="lu-plain-icon-box" style="display:flex;">${item.done ? GRAPHICS.checkDoneIcon(22) : GRAPHICS.checkTodoIcon(22)}</div>
                    <div style="flex: 1;"><div style="font-size: 13.5px; font-weight: 700;">${item.title}</div></div>
                  </div>`).join('')}
              </div>

              <!-- Quick Practice Quiz Action Button -->
              <div style="margin-top: 20px; padding-top: 16px; border-top: 1px solid #E2E8F0;">
                <button class="btn-primary" id="btn-quick-quiz-action" style="width: 100%;">
                  Take Chapter Quiz ${ICONS.chevronRight(18)}
                </button>
              </div>

            </div>
          </div>

        </div>

      </div>
    `;

    bindEvents();
  }

  function bindEvents() {
    bindChecklist();
    // Breadcrumb navigation back to Screen 04
    container.querySelector<HTMLElement>("#crumb-subject")?.addEventListener("click", () => {
      app.navigateTo("04");
    });

    // Playback simulation
    const stage = container.querySelector<HTMLElement>("#video-stage");
    const centerPlay = container.querySelector<HTMLElement>("#center-play-btn");
    const ctrlPlay = container.querySelector<HTMLElement>("#ctrl-play-pause-btn");
    const timeDisplay = container.querySelector<HTMLElement>("#time-display");
    const timelineBar = container.querySelector<HTMLElement>("#timeline-bar");
    const stageGraphic = container.querySelector<HTMLElement>("#video-stage-graphic");

    function togglePlay() {
      isPlaying = !isPlaying;
      if (isPlaying) {
        if (ctrlPlay) ctrlPlay.innerHTML = ICONS.pause(20);
        if (centerPlay) {
          centerPlay.style.opacity = "0";
          centerPlay.style.pointerEvents = "none";
        }
        if (stageGraphic) stageGraphic.style.transform = "scale(1.05)";
        app.showToast(`Playing ${lesson.chapterTitle} lesson`);

        playInterval = setInterval(() => {
          if (!document.body.contains(container) || !container.querySelector<HTMLElement>("#video-stage")) { clearInterval(playInterval); return; }
          currentTime += ALS_SPEEDS[speedIdx];
          if (currentTime >= totalSeconds) {
            currentTime = totalSeconds;
            togglePlay();
          }
          if (alsVideoRes) {
            const before = alsVideoRec()!.status;
            ALS_RESOURCES.recordVideo(alsVideoRes, alsChStatus, currentTime);
            const after = alsVideoRec()!.status;
            if (before !== after || Math.floor(currentTime) % 5 === 0) alsPaintTracking();
            if (before !== "completed" && after === "completed") { app.showToast("Video completed – you watched at least 90%", "success"); alsCheckChapterComplete(); }
          }
          if (timeDisplay) timeDisplay.innerText = `${formatTime(currentTime)} / ${lesson.duration || '14:35'}`;
          if (timelineBar) timelineBar.style.width = `${(currentTime / totalSeconds) * 100}%`;
        }, 1000);
      } else {
        if (ctrlPlay) ctrlPlay.innerHTML = ICONS.play(20);
        if (centerPlay) {
          centerPlay.style.opacity = "1";
          centerPlay.style.pointerEvents = "auto";
        }
        if (stageGraphic) stageGraphic.style.transform = "scale(1)";
        if (playInterval) clearInterval(playInterval);
      }
    }

    centerPlay?.addEventListener("click", togglePlay);
    ctrlPlay?.addEventListener("click", togglePlay);

    container.querySelector<HTMLElement>("#ctrl-speed-btn")?.addEventListener("click", (e) => {
      speedIdx = (speedIdx + 1) % ALS_SPEEDS.length;
      (e.currentTarget as HTMLElement).textContent = ALS_SPEEDS[speedIdx] + "x";
      app.showToast(ALS_SPEEDS[speedIdx] === 8 ? "Playback 8x (demo speed so completion can be shown quickly)" : `Playback speed ${ALS_SPEEDS[speedIdx]}x`);
    });

    // [▶ Continue Learning] – resumes the video, then opens the next unfinished resource.
    // (It no longer marks the whole chapter complete in one click.)
    const continueBtn = container.querySelector<HTMLElement>("#continue-learning-action-btn");
    if (continueBtn) {
      continueBtn.addEventListener("click", () => {
        const sum = alsSummary();
        if (!sum) { if (!isPlaying) togglePlay(); return; }
        const next = sum.items.find(i => i.record.status !== "completed");
        if (!next) { alsCheckChapterComplete(); return; }
        if (next.resource.type === "video") {
          if (!isPlaying) togglePlay();
          app.showToast(`Resuming video at ${formatTime(currentTime)} – it completes at 90% watched`);
          return;
        }
        if (isPlaying) togglePlay();
        ALS_UI.openResource(app, state, next.resource, alsChStatus, () => { alsPaintTracking(); alsCheckChapterComplete(); });
      });
    }

    // [ Rewatch Lesson ] button click
    const rewatchBtn = container.querySelector<HTMLElement>("#rewatch-lesson-action-btn");
    if (rewatchBtn) {
      rewatchBtn.addEventListener("click", () => {
        currentTime = 0;
        if (timeDisplay) timeDisplay.innerText = `00:00 / ${lesson.duration || '14:35'}`;
        if (timelineBar) timelineBar.style.width = `0%`;
        if (!isPlaying) togglePlay();
        app.showToast("Rewatching lesson from start...");
      });
    }

    // [ View Notes ] – opens the tracked chapter-notes PDF viewer
    const notesBtn = container.querySelector<HTMLElement>("#view-notes-action-btn");
    if (notesBtn) {
      notesBtn.addEventListener("click", () => {
        const pdf = alsResources.find(r => r.type === "pdf");
        if (pdf) ALS_UI.openResource(app, state, pdf, alsChStatus, alsPaintTracking);
      });
    }

    // Quick quiz button
    container.querySelector<HTMLElement>("#btn-quick-quiz-action")?.addEventListener("click", () => {
      app.navigateTo("06");
    });
  }

  renderView();
}
