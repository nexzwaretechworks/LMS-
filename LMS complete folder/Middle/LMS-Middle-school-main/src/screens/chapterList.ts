// Screen 04: Subject - Chapter List (e.g. Science)
// Matching Reference Screen 04: "Subject Detail (Example: Science)"

import { ICONS } from '../components/icons';
import { GRAPHICS } from '../components/graphics';
import { ALS_UI } from '../components/alsUi';
import { ALS_RESOURCES } from '../services/alsServices';
import type { LMSApp } from '../app';
import type { AppState } from '../types/app';
import type { Lesson } from '../types/models';

export function renderChapterListScreen(container: HTMLElement, state: AppState, app: LMSApp): void {
  const currentSubject = state.subjects.find(s => s.id === (state.activeSubjectId || "science")) || state.subjects[0];
  let activeTab = "chapters"; // chapters, resources, practice, notes

  function renderView() {
    container.innerHTML = `
      <div class="screen-container view-enter">
        
        <!-- Breadcrumb Navigation (My Learning > Subject Name) -->
        <div class="lms-breadcrumb-nav">
          <span class="crumb-link" id="crumb-my-learning">My Learning</span>
          <span style="color: #94A3B8; font-weight: 400;">&gt;</span>
          <span class="crumb-active">${currentSubject.title}</span>
        </div>

        <!-- Subject Hero Banner -->
        <div class="subject-hero-banner" ${currentSubject.id === 'science' ? '' : `style="background: ${currentSubject.bgGradient};"`}>
          <div style="display: flex; align-items: center; gap: 24px;">
            <div style="background: rgba(255,255,255,0.15); padding: 14px; border-radius: var(--radius-xl); backdrop-filter: blur(8px); display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 16px rgba(0,0,0,0.15);">
              ${GRAPHICS.getSubjectIcon(currentSubject.iconType, 70)}
            </div>
            <div>
              <span class="badge-status" style="background: rgba(255,255,255,0.2); color: #FFFFFF; border: none; margin-bottom: 8px;">
                ${currentSubject.classGrade} • ${currentSubject.chaptersCount} Chapters
              </span>
              <h1 style="font-size: 28px; font-weight: 800; color: #FFFFFF; letter-spacing: -0.5px; margin-top: 2px;">
                ${currentSubject.title}
              </h1>
              <p style="font-size: 13.5px; color: #E0E7FF; max-width: 520px; margin-top: 4px; line-height: 1.45;">
                ${currentSubject.description}
              </p>
            </div>
          </div>

          <!-- Circular Progress Gauge (e.g. 72% or 100%) -->
          <div style="display: flex; flex-direction: column; align-items: center;">
            <div class="circular-progress-wrap">
              <svg width="90" height="90" viewBox="0 0 100 100" class="circular-progress-svg">
                <circle cx="50" cy="50" r="40" class="circular-progress-bg"/>
                <circle 
                  cx="50" 
                  cy="50" 
                  r="40" 
                  class="circular-progress-fill"
                  stroke-dasharray="251.2"
                  stroke-dashoffset="${251.2 * (1 - currentSubject.progress / 100)}"
                />
              </svg>
              <div class="circular-progress-label">${currentSubject.progress}%</div>
            </div>
            <span style="font-size: 12px; font-weight: 700; color: #E0E7FF; margin-top: 6px;">Overall Progress</span>
          </div>
        </div>

        <!-- Sub Tabs (Chapters | Resources | Practice | Notes) -->
        <div class="tabs-nav-bar">
          <button class="tab-pill-btn ${activeTab === 'chapters' ? 'active' : ''}" data-subtab="chapters">Chapters</button>
          <button class="tab-pill-btn ${activeTab === 'resources' ? 'active' : ''}" data-subtab="resources">Resources</button>
          <button class="tab-pill-btn ${activeTab === 'practice' ? 'active' : ''}" data-subtab="practice">Practice</button>
          <button class="tab-pill-btn ${activeTab === 'notes' ? 'active' : ''}" data-subtab="notes">Notes</button>
        </div>

        <!-- Content Area based on Tab -->
        ${activeTab === 'chapters' ? `
          <!-- Chapter List Items -->
          <div class="chapter-items-container">
            ${currentSubject.chapters.map(ch => {
              let iconHtml = '';
              let badgeHtml = '';

              if (ch.status === 'completed') {
                iconHtml = `<div class="chapter-status-dot lu-plain-icon-box">${GRAPHICS.checkDoneIcon(28)}</div>`;
                badgeHtml = `
                  <span class="completed-status-pill" style="font-size: 12px; padding: 4px 14px;">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                    Completed
                  </span>
                `;
              } else if (ch.status === 'in-progress') {
                iconHtml = `<div class="chapter-status-dot" style="background: #EAF4FF; color: #1265B5;">${ICONS.play(18)}</div>`;
                badgeHtml = `
                  <span class="badge-status badge-purple" style="font-size: 12px; padding: 5px 14px; font-weight: 700;">
                    In Progress ❯
                  </span>
                `;
              } else {
                iconHtml = `<div class="chapter-status-dot lu-plain-icon-box">${GRAPHICS.checkTodoIcon(28)}</div>`;
                badgeHtml = `<span class="badge-status badge-gray" style="font-size: 12px; padding: 5px 14px;">Not Started</span>`;
              }

              return `
                <div class="chapter-row-item ${ch.isCurrent ? 'chapter-current-active' : ''}" data-chapter-id="${ch.id}" data-chapter-num="${ch.number}" data-chapter-status="${ch.status}">
                  <div class="chapter-left-meta">
                    ${iconHtml}
                    <div>
                      <h4 class="chapter-title-text" style="font-size: 15.5px; font-weight: 800; color: #1E293B;">Chapter ${ch.number}: ${ch.title}</h4>
                      <span class="chapter-lessons-sub" style="font-size: 12.5px; color: #64748B;">${ch.lessonsCount || 4} Lessons • ${ch.quizzesCount || 1} Quiz • ${ch.duration || '45 mins'} • <b style="color:#1265B5">${ALS_RESOURCES.chapterSummary(currentSubject, ch).completed}/5 resources done</b></span>
                    </div>
                  </div>

                  <div style="display: flex; align-items: center; gap: 16px;">
                    ${badgeHtml}
                    <div style="color: var(--text-muted);">${ICONS.chevronRight(18)}</div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        ` : renderResourcesTab()}

      </div>
    `;

    // Breadcrumb navigation to Screen 03
    container.querySelector<HTMLElement>("#crumb-my-learning")?.addEventListener("click", () => {
      app.navigateTo("03");
    });

    // Subtabs
    container.querySelectorAll<HTMLElement>(".tab-pill-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        activeTab = btn.getAttribute("data-subtab") as string;
        renderView();
      });
    });

    // Chapter row clicks
    container.querySelectorAll<HTMLElement>(".chapter-row-item").forEach(item => {
      item.addEventListener("click", () => {
        const chNum = parseInt(item.getAttribute("data-chapter-num") as string, 10);
        const status = item.getAttribute("data-chapter-status");
        openChapterLesson(currentSubject.id, chNum, status === 'completed');
      });
    });

    // Resource rows (Resources / Practice / Notes tabs)
    container.querySelectorAll<HTMLElement>("[data-als-open-res]").forEach(btn => {
      btn.addEventListener("click", () => {
        const [chNum, type] = btn.getAttribute("data-als-open-res")!.split("|");
        const ch = currentSubject.chapters.find(c => String(c.number) === chNum)!;
        const res = ALS_RESOURCES.listForChapter(currentSubject, ch).find(r => r.type === type);
        ALS_UI.openResource(app, state, res!, ch.status, () => { if (state.activeSubjectId === currentSubject.id || !state.activeSubjectId) renderView(); });
      });
    });
    container.querySelectorAll<HTMLElement>("[data-als-toggle-ch]").forEach(head => {
      head.addEventListener("click", () => {
        const n = head.getAttribute("data-als-toggle-ch") as string;
        expanded[n] = !expanded[n];
        renderView();
      });
    });
    ALS_UI.bindBookmarkButtons(container, app);

    const openCurrentBtn = container.querySelector<HTMLElement>("#open-current-chapter-btn");
    if (openCurrentBtn) {
      openCurrentBtn.addEventListener("click", () => {
        openChapterLesson(currentSubject.id, 3, false);
      });
    }
  }

  // Real resources with resource-level completion (replaces the earlier placeholder tabs)
  const expanded: Record<string, boolean> = {};
  function renderResourcesTab() {
    const typesForTab = activeTab === "practice" ? ["practice", "worksheet"] : activeTab === "notes" ? ["pdf", "lesson"] : null;
    const summary = ALS_RESOURCES.subjectSummary(currentSubject);
    const current = currentSubject.chapters.find(c => c.isCurrent) || currentSubject.chapters[0];
    if (!Object.keys(expanded).length && current) expanded[current.number] = true;
    const ICON = { video: "▶", pdf: "PDF", lesson: "Aa", practice: "✓", worksheet: "✎" };
    return `
      <div class="als-res-summary lms-card">
        <div>
          <span class="als-kicker">${activeTab === "practice" ? "Practice & worksheets" : activeTab === "notes" ? "Notes & key concepts" : "All learning resources"} • ${currentSubject.title}</span>
          <h3 class="als-h3" style="margin:4px 0 0">${summary.completed} of ${summary.total} resources completed</h3>
          <small class="als-muted">Opening a resource marks it <b>in progress</b>. It is only <b>completed</b> when you finish it (watch 90% of a video, reach the last PDF page, view every concept card, submit all practice answers, or submit a worksheet).</small>
        </div>
        <div class="als-res-tally">
          <div class="is-done"><b>${summary.completed}</b><span>Completed</span></div>
          <div class="is-prog"><b>${summary.inProgress}</b><span>In progress</span></div>
          <div class="is-todo"><b>${summary.notStarted}</b><span>Not started</span></div>
        </div>
      </div>
      <div class="als-res-chapters">
        ${summary.chapters.map(c => {
          const items = typesForTab ? c.items.filter(i => typesForTab.includes(i.resource.type)) : c.items;
          const open = !!expanded[c.chapter.number];
          return `
            <div class="als-res-chapter ${open ? "is-open" : ""}">
              <button class="als-res-chapter-head" data-als-toggle-ch="${c.chapter.number}" aria-expanded="${open}">
                <span><b>Chapter ${c.chapter.number}: ${ALS_UI.esc(c.chapter.title)}</b><small>${c.completed}/${c.total} completed • ${c.inProgress} in progress</small></span>
                <span class="als-res-chapter-pct">${ALS_UI.progressBar(c.percent)}<b>${c.percent}%</b></span>
                <span class="als-chev">${open ? "▾" : "▸"}</span>
              </button>
              ${open ? `<div class="als-res-rows">${items.map(i => `
                <div class="als-res-row">
                  <span class="als-bm-icon als-kind-${i.resource.type}">${ICON[i.resource.type]}</span>
                  <div class="als-res-row-main"><b>${ALS_UI.esc(i.resource.typeLabel)}</b><small class="als-muted">${ALS_UI.esc(i.resource.rule)}${i.resource.pages ? ` • ${i.resource.pages} pages` : ""}${i.resource.type === "video" ? " • 14:35" : ""}</small></div>
                  <div class="als-res-row-status">${ALS_UI.statusChip(i.record.status)}${ALS_UI.progressBar(i.record.status === "completed" ? 100 : i.record.progress || 0)}</div>
                  ${ALS_UI.bookmarkButton(ALS_UI.resourceBookmarkItem(i.resource), true)}
                  <button class="btn-primary als-btn-sm" data-als-open-res="${c.chapter.number}|${i.resource.type}">${i.record.status === "completed" ? "Review" : i.record.status === "in-progress" ? "Continue" : "Start"}</button>
                </div>`).join("")}</div>` : ""}
            </div>`;
        }).join("")}
      </div>`;
  }

  function openChapterLesson(subjectId: string, chapterNum: number, isCompleted: boolean): void {
    state.activeSubjectId = subjectId;
    state.activeChapterNumber = chapterNum;

    const catalogKey = `${subjectId}-ch-${chapterNum}`;
    let lessonData: Lesson | undefined = state.lessonsCatalog && state.lessonsCatalog[catalogKey];

    if (!lessonData) {
      const subj = state.subjects.find(s => s.id === subjectId) || state.subjects[0];
      const ch = (subj.chapters || []).find(c => c.number === chapterNum) || { title: `Chapter ${chapterNum}` };
      lessonData = {
        subjectId: subj.id,
        subjectName: subj.title,
        chapterNumber: chapterNum,
        chapterTitle: `Chapter ${chapterNum}: ${ch.title}`,
        duration: "14:35",
        videoTitle: `${ch.title} - Core Concepts & Practice`,
        instructor: "Ms. Revathi • Subject Specialist",
        isCompleted: isCompleted,
        progress: isCompleted ? 100 : 72,
        theme: subjectId === 'science' && chapterNum === 3 ? 'heat' : subjectId,
        description: `Explore the key principles and lesson exercises for ${ch.title}.`,
        checklist: [
          { id: "vid", title: "Video Lesson", done: true, meta: "14 mins" },
          { id: "notes", title: "Chapter Notes", done: true, meta: "PDF Downloaded" },
          { id: "concepts", title: "Key Concepts", done: isCompleted, meta: "Concepts" },
          { id: "quiz", title: "Practice Quiz", done: isCompleted, score: isCompleted ? "Score: 9 / 10" : null, meta: "Quiz" },
          { id: "worksheet", title: "Worksheet", done: isCompleted, meta: "Assignment" }
        ]
      };
    }

    lessonData.isCompleted = isCompleted;
    state.currentLesson = lessonData;
    app.navigateTo("05");
  }

  renderView();
}
