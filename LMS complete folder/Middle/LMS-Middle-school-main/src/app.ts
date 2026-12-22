// ALS Middle School LMS (Athena Learning Solutions) - Master Application Controller & State Engine

import { LMS_DATA } from './data/lmsData';
import { ICONS } from './components/icons';
import { triggerConfetti } from './components/confetti';

// Screens
import { renderDashboardScreen } from './screens/dashboard';
import { renderSubjectsScreen } from './screens/subjects';
import { renderChapterListScreen } from './screens/chapterList';
import { renderVideoLessonScreen } from './screens/videoLesson';
import { renderQuizScreen } from './screens/quiz';
import { renderChallengesScreen } from './screens/challenges';
import { renderAssignmentsScreen } from './screens/assignments';
import { renderProgressScreen } from './screens/progress';
import { renderAchievementsScreen } from './screens/achievements';
import { renderAiBuddyScreen } from './screens/aiBuddy';
import { renderLiveClassesScreen } from './screens/liveClasses';
import { renderProfileScreen } from './screens/profile';
import { renderLoginScreen } from './screens/login';
import { renderExamsScreen } from './screens/exams';
import { renderBookmarksScreen } from './screens/bookmarks';
import { renderNotificationsScreen } from './screens/notifications';
import { renderParentConnectScreen } from './screens/parentConnect';
import { renderCertVerifyScreen } from './screens/certVerify';
import { ALS_UI } from './components/alsUi';
import { ALS_ACCOUNTS, ALS_STORE, ALS_NOTIFY, ALS_EVENTS } from './services/alsServices';
import type { AppState, ScreenConfig, ToastType } from './types/app';
import type { Dict, NotificationCategory } from './types/models';
import { AlsEvent, ScreenId } from './types/models';

// Consistent ALS blue line icons for the sidebar (currentColor -> royal blue / white when active)
const ALS_NAV_ICONS: Dict<string> = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>',
  mylearning: '<path d="M2 4h7a3 3 0 0 1 3 3v14a2 2 0 0 0-2-2H2z"/><path d="M22 4h-7a3 3 0 0 0-3 3v14a2 2 0 0 1 2-2h8z"/>',
  challenges: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
  quizzes: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2.8h6V4"/><path d="m9 13 2 2 4-4"/>',
  exams: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><circle cx="12" cy="14.5" r="3.2"/><path d="M12 13v1.6l1 .8"/>',
  assignments: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  bookmarks: '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
  progress: '<path d="M3 21h18"/><rect x="5" y="11" width="3" height="7" rx=".5"/><rect x="10.5" y="7" width="3" height="11" rx=".5"/><rect x="16" y="4" width="3" height="14" rx=".5"/>',
  achievements: '<circle cx="12" cy="9" r="6"/><path d="m8.5 14-1.5 7 5-3 5 3-1.5-7"/>',
  aibuddy: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M12 8.2l.9 1.9 1.9.9-1.9.9-.9 1.9-.9-1.9-1.9-.9 1.9-.9z"/>',
  liveclasses: '<rect x="2" y="6" width="14" height="12" rx="2"/><path d="m16 10 6-3v10l-6-3"/>',
  notifications: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  profile: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  parent: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17.5" cy="9.5" r="2.5"/><path d="M16 14.5a5 5 0 0 1 5.5 5"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>'
};
function alsNavIcon(name: string, size = 22): string {
  return `<svg class="als-nav-ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ALS_NAV_ICONS[name]}</svg>`;
}

interface SearchEntry { title: string; type: string; screen: string; }
interface Crumb { label: string; screen?: string; active?: boolean; }

export class LMSApp {
  state: AppState;
  currentScreen: string;
  tourRunning: boolean;
  tourTimer: ReturnType<typeof setInterval> | null;
  screensConfig: ScreenConfig[];
  private _alsPanelBound = false;
  private _themeMqBound = false;

  constructor() {
    this.state = JSON.parse(JSON.stringify(LMS_DATA)) as AppState;
    ALS_ACCOUNTS.applyToState(this.state); // demo account chosen at login (per-student saved data)
    const hashScreen = (typeof window !== 'undefined' && window.location && window.location.hash) 
      ? window.location.hash.replace('#', '') 
      : '';
    this.currentScreen = hashScreen || ScreenId.Dashboard; // Default to 02 Dashboard (Home Page)
    this.tourRunning = false;
    this.tourTimer = null;

    this.screensConfig = [
      { id: ScreenId.Login, name: "Login", title: "01 Login", fn: renderLoginScreen, isStandalone: true },
      { id: ScreenId.Dashboard, name: "Dashboard", title: "02 Dashboard (Home)", fn: renderDashboardScreen, sidebarNav: "home" },
      { id: ScreenId.MyLearning, name: "My Learning", title: "03 My Learning – Subjects", fn: renderSubjectsScreen, sidebarNav: "mylearning" },
      { id: ScreenId.ChapterList, name: "Chapter List", title: "04 Subject – Chapter List", fn: renderChapterListScreen, sidebarNav: "mylearning" },
      { id: ScreenId.VideoLesson, name: "Video Lesson", title: "05 Video Lesson", fn: renderVideoLessonScreen, sidebarNav: "mylearning" },
      { id: ScreenId.Quiz, name: "Interactive Quiz", title: "06 Interactive Quiz", fn: renderQuizScreen, sidebarNav: "quizzes" },
      { id: ScreenId.Challenges, name: "Challenges", title: "07 Learning Challenges", fn: renderChallengesScreen, sidebarNav: "challenges" },
      { id: ScreenId.Assignments, name: "Assignments", title: "08 Assignments", fn: renderAssignmentsScreen, sidebarNav: "assignments" },
      { id: ScreenId.Progress, name: "Progress", title: "09 Subject Progress (Analytics)", fn: renderProgressScreen, sidebarNav: "progress" },
      { id: ScreenId.Achievements, name: "Achievements", title: "10 Achievement Milestones", fn: renderAchievementsScreen, sidebarNav: "achievements" },
      { id: ScreenId.AiBuddy, name: "AI Study Buddy", title: "11 AI Study Buddy", fn: renderAiBuddyScreen, sidebarNav: "aibuddy" },
      { id: ScreenId.LiveClasses, name: "Live Classes", title: "12 Live Classes", fn: renderLiveClassesScreen, sidebarNav: "liveclasses" },
      { id: ScreenId.Profile, name: "Profile", title: "13 Profile & Settings", fn: renderProfileScreen, sidebarNav: "profile" },
      { id: ScreenId.Exams, name: "Exams", title: "14 Examinations", fn: renderExamsScreen, sidebarNav: "exams" },
      { id: ScreenId.Bookmarks, name: "My Bookmarks", title: "15 My Bookmarks", fn: renderBookmarksScreen, sidebarNav: "bookmarks" },
      { id: ScreenId.Notifications, name: "Notifications", title: "16 Notification Centre", fn: renderNotificationsScreen, sidebarNav: "notifications" },
      { id: ScreenId.ParentConnect, name: "Parent Connect", title: "17 Parent Connect (read-only)", fn: renderParentConnectScreen, isStandalone: true },
      { id: ScreenId.CertVerify, name: "Verify Certificate", title: "18 Certificate Verification", fn: renderCertVerifyScreen, isStandalone: true }
    ];

    window.appInstance = this;
    window.closeLmsModal = () => this.closeModal();
  }

  init(): void {
    // Restore saved theme (Light / Dark / System) before first paint
    let savedTheme = "light";
    try { savedTheme = localStorage.getItem("lu-theme") || "light"; } catch (e) {}
    this.state.student.theme = savedTheme;
    this.applyTheme(savedTheme);

    this.renderFlowNavigator();
    this.renderAppShell();
    this.navigateTo(this.currentScreen);
    this.bindGlobalEvents();
    ALS_EVENTS.on(AlsEvent.NotificationsChanged, () => this.refreshNotificationBadge());
    this.refreshNotificationBadge();
    this.hideSplash();
    if (this.currentScreen === "02") setTimeout(() => this.maybeShowOnboarding(), 700);
  }

  hideSplash(): void {
    const splash = document.getElementById("als-splash");
    if (!splash) return;
    splash.classList.add("is-hidden");
    setTimeout(() => splash.remove(), 450);
  }

  // Demo account switch: reload sample data and point storage at the chosen student
  switchStudentAccount(studentId: string): void {
    if (!ALS_STORE.setCurrentStudent(studentId)) return;
    const theme = this.state.student.theme;
    this.state = JSON.parse(JSON.stringify(LMS_DATA)) as AppState;
    ALS_ACCOUNTS.applyToState(this.state);
    this.state.student.theme = theme;
    this.renderAppShell();
    this.refreshNotificationBadge();
  }

  // One-time onboarding per student (mascot-guided)
  maybeShowOnboarding(): void {
    if (ALS_STORE.get("onboarded", false)) return;
    if (document.getElementById("lms-active-modal")) return;
    ALS_STORE.set("onboarded", true);
    const first = (this.state.student.name || "").split(" ")[0];
    this.showModal(`
      <div class="als-onboard">
        ${ALS_UI.mascot(150, "als-mascot-float")}
        <div>
          ${ALS_UI.logo(40)}
          <h3>Hi ${ALS_UI.esc(first)}, welcome to ALS Middle School!</h3>
          <ol>
            <li><b>My Learning</b> – every video, PDF, lesson and practice is tracked. Finishing (not just opening) completes it.</li>
            <li><b>Bookmarks</b> – tap the bookmark icon to save anything for later.</li>
            <li><b>Exams</b> – timed tests with autosave, review and results.</li>
            <li><b>Ask Lumi</b> – your study buddy in AI Study Buddy.</li>
          </ol>
          <p class="als-muted als-small">${ALS_UI.demoBadge("Demo")} This build uses sample data saved in your browser.</p>
          <button class="btn-primary" onclick="window.closeLmsModal()">Let's start</button>
        </div>
      </div>`);
  }

  refreshNotificationBadge(): void {
    const n = ALS_NOTIFY.unreadCount();
    document.querySelectorAll<HTMLElement>(".als-bell-count").forEach(el => {
      el.textContent = n > 99 ? "99+" : String(n);
      el.style.display = n ? "inline-flex" : "none";
    });
    document.querySelectorAll<HTMLElement>(".als-nav-count").forEach(el => {
      el.textContent = String(n);
      el.style.display = n ? "inline-flex" : "none";
    });
    const bell = document.getElementById("header-bell-btn");
    if (bell) bell.setAttribute("aria-label", `Notifications, ${n} unread`);
    const panel = document.getElementById("als-notif-panel");
    if (panel && panel.classList.contains("is-open")) this.renderNotificationPanel();
  }

  renderNotificationPanel(): void {
    const panel = document.getElementById("als-notif-panel");
    if (!panel) return;
    const list = ALS_NOTIFY.list().slice(0, 6);
    const cats: Partial<Record<string, NotificationCategory>> = {};
    ALS_NOTIFY.categories.forEach(c => { cats[c.id] = c; });
    panel.innerHTML = `
      <div class="als-np-head"><b>Notifications</b><span>${ALS_NOTIFY.unreadCount()} unread</span><button class="als-link-btn" id="als-np-all">Mark all read</button></div>
      <div class="als-np-list">${list.length ? list.map(n => `
        <button class="als-np-item ${n.read ? "" : "is-unread"}" data-np="${ALS_UI.esc(n.id)}">
          <i style="background:${cats[n.category]?.color || "#1265B5"}"></i>
          <span><b>${ALS_UI.esc(n.title)}</b><small>${ALS_UI.esc(cats[n.category]?.label || "")} • ${ALS_UI.timeAgo(n.createdAt)}</small></span>
        </button>`).join("") : `<div class="als-muted" style="padding:16px">No notifications</div>`}</div>
      <button class="btn-primary als-np-view" id="als-np-view">View all notifications</button>`;
    panel.querySelector("#als-np-all")!.addEventListener("click", e => { e.stopPropagation(); ALS_NOTIFY.markAllRead(); });
    panel.querySelector("#als-np-view")!.addEventListener("click", e => { e.stopPropagation(); panel.classList.remove("is-open"); this.navigateTo("16"); });
    panel.querySelectorAll("[data-np]").forEach(b => b.addEventListener("click", e => {
      e.stopPropagation();
      const n = ALS_NOTIFY.list().find(x => x.id === b.getAttribute("data-np"))!;
      ALS_NOTIFY.setRead(n.id, true);
      panel.classList.remove("is-open");
      this.navigateTo(n.target || "16");
    }));
  }

  // Renders the Top Flow Navigator with all 13 screens overview bar
  renderFlowNavigator(): void {
    const nav = document.getElementById("flow-navigator");
    if (!nav) return;

    nav.innerHTML = `
      <div class="flow-navigator-wrapper">
        <div class="flow-navigator-inner">
          
          <div class="flow-brand-badge">
            ${ALS_UI.logo(22)}
            <span>Classes 6–8 Desktop UI Flow</span>
          </div>

          <div class="flow-pill-list" id="flow-pill-list">
            ${this.screensConfig.map(s => `
              <button class="flow-pill-btn ${this.currentScreen === s.id ? 'active' : ''}" data-screen-id="${s.id}">
                <span class="flow-pill-num">${s.id}</span>
                <span>${s.name}</span>
              </button>
            `).join('')}
          </div>

          <div class="flow-nav-actions">
            <button class="flow-nav-arrow-btn" id="flow-prev-screen-btn" title="Previous Screen">
              ${ICONS.chevronLeft(14)} Prev
            </button>
            <button class="flow-nav-arrow-btn" id="flow-next-screen-btn" title="Next Screen">
              Next ${ICONS.chevronRight(14)}
            </button>
            <button class="tour-btn" id="flow-tour-btn">
              ▶ Auto Tour
            </button>
          </div>

        </div>
      </div>
    `;

    // Bind clicks to flow buttons
    nav.querySelectorAll(".flow-pill-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-screen-id");
        this.navigateTo(id as string);
      });
    });

    nav.querySelector("#flow-prev-screen-btn")?.addEventListener("click", () => this.navigateRelative(-1));
    nav.querySelector("#flow-next-screen-btn")?.addEventListener("click", () => this.navigateRelative(1));
    nav.querySelector("#flow-tour-btn")?.addEventListener("click", () => this.toggleTour());
  }

  // Renders the Sidebar and Top Header shell
  renderAppShell(): void {
    const shell = document.getElementById("lms-shell-root");
    if (!shell) return;

    shell.innerHTML = `
      <div class="lms-app-shell" id="lms-shell">
        
        <!-- Sidebar Navigation -->
        <aside class="lms-sidebar" id="lms-sidebar">
          
          <!-- Brand Logo (official ALS logo with 3D presentation) -->
          <a class="sidebar-logo als-sidebar-brand" id="sidebar-brand-btn" title="ALS Middle School – Home">
            ${ALS_UI.logo(58)}
            <span class="als-brand-text">
              <span class="als-brand-name">Athena Learning<br>Solutions</span>
              <span class="als-brand-sub">Middle School • 6–8</span>
            </span>
          </a>

          <!-- Nav Items -->
          <ul class="sidebar-nav-list">
            <li class="sidebar-nav-item">
              <button class="sidebar-link" data-nav="home" data-target-screen="02" title="Home">
                ${alsNavIcon("home")}
                <span>Home</span>
              </button>
            </li>
            <li class="sidebar-nav-item">
              <button class="sidebar-link" data-nav="mylearning" data-target-screen="03" title="My Learning">
                ${alsNavIcon("mylearning")}
                <span>My Learning</span>
              </button>
            </li>
            <li class="sidebar-nav-item">
              <button class="sidebar-link" data-nav="challenges" data-target-screen="07" title="Challenges">
                ${alsNavIcon("challenges")}
                <span>Challenges</span>
              </button>
            </li>
            <li class="sidebar-nav-item">
              <button class="sidebar-link" data-nav="quizzes" data-target-screen="06" title="Quizzes">
                ${alsNavIcon("quizzes")}
                <span>Quizzes</span>
              </button>
            </li>
            <li class="sidebar-nav-item">
              <button class="sidebar-link" data-nav="exams" data-target-screen="14" title="Exams">
                ${alsNavIcon("exams")}
                <span>Exams</span>
              </button>
            </li>
            <li class="sidebar-nav-item">
              <button class="sidebar-link" data-nav="assignments" data-target-screen="08" title="Assignments">
                ${alsNavIcon("assignments")}
                <span>Assignments</span>
              </button>
            </li>
            <li class="sidebar-nav-item">
              <button class="sidebar-link" data-nav="bookmarks" data-target-screen="15" title="My Bookmarks">
                ${alsNavIcon("bookmarks")}
                <span>My Bookmarks</span>
              </button>
            </li>
            <li class="sidebar-nav-item">
              <button class="sidebar-link" data-nav="progress" data-target-screen="09" title="Progress">
                ${alsNavIcon("progress")}
                <span>Progress</span>
              </button>
            </li>
            <li class="sidebar-nav-item">
              <button class="sidebar-link" data-nav="achievements" data-target-screen="10" title="Achievements">
                ${alsNavIcon("achievements")}
                <span>Achievements</span>
              </button>
            </li>
            <li class="sidebar-nav-item">
              <button class="sidebar-link" data-nav="aibuddy" data-target-screen="11" title="AI Study Buddy">
                ${alsNavIcon("aibuddy")}
                <span>AI Study Buddy</span>
              </button>
            </li>
            <li class="sidebar-nav-item">
              <button class="sidebar-link" data-nav="liveclasses" data-target-screen="12" title="Live Classes">
                ${alsNavIcon("liveclasses")}
                <span>Live Classes</span>
              </button>
            </li>
            <li class="sidebar-nav-item">
              <button class="sidebar-link" data-nav="notifications" data-target-screen="16" title="Notifications">
                ${alsNavIcon("notifications")}
                <span>Notifications</span><em class="als-nav-count" style="display:none">0</em>
              </button>
            </li>
            <li class="sidebar-nav-item">
              <button class="sidebar-link" data-nav="profile" data-target-screen="13" title="Profile">
                ${alsNavIcon("profile")}
                <span>Profile</span>
              </button>
            </li>
          </ul>

          <!-- Parent Connect (separate read-only portal) -->
          <div class="als-sidebar-foot">
            <button class="als-parent-link" id="als-open-parent" title="Open the read-only parent portal (demo)">
              ${alsNavIcon("parent", 20)}<span>Parent Connect <small>demo</small></span>
            </button>
          </div>

        </aside>

        <!-- Main Viewport Area -->
        <main class="lms-main-viewport">
          
          <!-- Top Header Bar -->
          <header class="lms-top-header" id="lms-header">
            
            <!-- Mobile menu + compact ALS logo -->
            <button class="als-menu-btn" id="als-menu-btn" aria-label="Open menu">${alsNavIcon("menu", 24)}</button>
            <a class="als-header-logo" id="als-header-logo" title="ALS Middle School – Home">${ALS_UI.logo(38)}</a>

            <!-- Search Bar -->
            <div class="header-search-box">
              <span class="search-icon-inside">${ICONS.search(18)}</span>
              <input 
                type="text" 
                class="search-input-field" 
                id="global-search-input" 
                placeholder="Search lessons, chapters, quizzes..." 
                autocomplete="off"
              />
              <div id="search-dropdown" style="display: none; position: absolute; top: 46px; left: 0; right: 0; background: #FFFFFF; border-radius: 12px; box-shadow: 0 10px 25px rgba(0,0,0,0.15); border: 1px solid #E2E8F0; padding: 8px; z-index: 999;"></div>
            </div>

            <!-- Stats Chips & Profile -->
            <div class="header-stats-group">
              
              <!-- 7 Day Streak Pill -->
              <div class="stat-pill stat-pill-streak" id="header-streak-pill" title="7 Day Active Streak!">
                ${ICONS.flame(20)}
                <span id="header-streak-text">7 Day Streak</span>
              </div>

              <!-- 240 Points Pill -->
              <div class="stat-pill stat-pill-points" id="header-points-pill" title="Total Reward Points">
                ${ICONS.star(20)}
                <span id="header-points-text">${this.state.student.points} Points</span>
              </div>

              <!-- Notifications Bell -->
              <div class="als-bell-wrap">
                <button class="stat-pill" id="header-bell-btn" style="background: #F8FAFC; border: 1px solid #E2E8F0; padding: 7px 10px;" title="Notifications" aria-haspopup="true">
                  <span style="position: relative; display: flex;">
                    ${ICONS.bell(24)}
                    <span class="als-bell-count" style="display:none">0</span>
                  </span>
                </button>
                <div class="als-notif-panel" id="als-notif-panel" role="dialog" aria-label="Notifications"></div>
              </div>

              <!-- Profile Chip -->
              <div class="header-user-chip" id="header-user-btn" title="View Profile">
                <div class="user-avatar-mini">
                  <img src="${this.state.student.avatarUrl}" alt="${this.state.student.name}" />
                </div>
                <div class="user-meta-text">
                  <span class="user-name-title">${this.state.student.name}</span>
                  <span class="user-grade-sub">${this.state.student.grade}</span>
                </div>
                <span style="color: var(--text-muted);">${ICONS.chevronDown(14)}</span>
              </div>

            </div>

          </header>

          <!-- Breadcrumb Navigation (Clean breadcrumbs matching Reference: My Learning > Science) -->
          <div class="lms-global-breadcrumb" id="lms-global-breadcrumb" style="display: none;"></div>

          <!-- Active Screen Content Stage -->
          <div id="screen-stage"></div>

        </main>

        <div class="als-nav-backdrop" id="als-nav-backdrop"></div>
      </div>
    `;

    // Bind sidebar clicks
    shell.querySelectorAll(".sidebar-link").forEach(btn => {
      btn.addEventListener("click", () => {
        const targetScreen = btn.getAttribute("data-target-screen");
        this.toggleNav(false);
        if (targetScreen) this.navigateTo(targetScreen);
      });
    });
    shell.querySelector("#als-open-parent")?.addEventListener("click", () => { this.toggleNav(false); this.navigateTo("17"); });
    shell.querySelector("#als-menu-btn")?.addEventListener("click", () => this.toggleNav());
    shell.querySelector("#als-nav-backdrop")?.addEventListener("click", () => this.toggleNav(false));
    shell.querySelector("#als-header-logo")?.addEventListener("click", () => this.navigateTo("02"));

    shell.querySelector("#sidebar-brand-btn")?.addEventListener("click", () => {
      this.navigateTo("02");
    });

    shell.querySelector("#header-user-btn")?.addEventListener("click", () => {
      this.navigateTo("13");
    });

    shell.querySelector("#header-streak-pill")?.addEventListener("click", () => {
      this.navigateTo("10");
    });

    shell.querySelector("#header-points-pill")?.addEventListener("click", () => {
      this.navigateTo("07");
    });

    shell.querySelector("#header-bell-btn")?.addEventListener("click", (e) => {
      e.stopPropagation();
      const panel = document.getElementById("als-notif-panel");
      if (!panel) return;
      const open = !panel.classList.contains("is-open");
      if (open) this.renderNotificationPanel();
      panel.classList.toggle("is-open", open);
    });
    shell.querySelector("#als-notif-panel")?.addEventListener("click", e => e.stopPropagation());
    if (!this._alsPanelBound) {
      this._alsPanelBound = true;
      document.addEventListener("click", () => document.getElementById("als-notif-panel")?.classList.remove("is-open"));
    }
    this.refreshNotificationBadge();

    this.bindSearchBox();
  }

  toggleNav(force?: boolean): void {
    const shell = document.getElementById("lms-shell");
    if (!shell) return;
    const open = force === undefined ? !shell.classList.contains("nav-open") : force;
    shell.classList.toggle("nav-open", open);
  }

  bindSearchBox(): void {
    const input = document.getElementById("global-search-input") as HTMLInputElement | null;
    const dropdown = document.getElementById("search-dropdown");
    if (!input || !dropdown) return;

    input.addEventListener("input", (e) => {
      const q = (e.target as HTMLInputElement).value.toLowerCase().trim();
      if (!q) {
        dropdown.style.display = "none";
        return;
      }

      const matches = ([
        { title: "Science Chapter 2: The Cell", type: "Video Lesson", screen: "05" },
        { title: "Cell Division Quick Quiz", type: "Interactive Quiz", screen: "06" },
        { title: "Mathematics: Fractions & Decimals", type: "Subject", screen: "04" },
        { title: "Cell Diagram Homework Submission", type: "Assignment", screen: "08" },
        { title: "Live Class: Biology with Ms. Revathi", type: "Live Session", screen: "12" },
        { title: "Ask AI Buddy: Plant vs Animal Cells", type: "AI Tutor", screen: "11" },
        { title: "Science Unit Test 1 – The Cell & Heat", type: "Examination", screen: "14" },
        { title: "Maths Periodic Test 2 – Fractions & Equations", type: "Examination", screen: "14" },
        { title: "My Bookmarks", type: "Saved resources", screen: "15" },
        { title: "Notifications & announcements", type: "Notification centre", screen: "16" },
        { title: "Ask Lumi – study buddy", type: "AI Study Buddy", screen: "11" },
        { title: "Parent Connect (read-only)", type: "Parent portal", screen: "17" },
        { title: "Verify a certificate", type: "Certificates", screen: "18" }
      ] as SearchEntry[]).filter(item => item.title.toLowerCase().includes(q));

      if (matches.length === 0) {
        dropdown.innerHTML = `<div style="padding: 10px; font-size: 13px; color: #64748B;">No lessons matching "${ALS_UI.esc(q)}"</div>`;
      } else {
        dropdown.innerHTML = matches.map(m => `
          <div class="search-result-row" data-screen="${m.screen}" style="padding: 8px 12px; border-radius: 8px; cursor: pointer; display: flex; justify-content: space-between; align-items: center; font-size: 13px; transition: background 0.15s;">
            <div>
              <strong style="color: #1E293B;">${m.title}</strong>
              <div style="font-size: 11px; color: var(--primary); font-weight: 700;">${m.type}</div>
            </div>
            ${ICONS.chevronRight(14)}
          </div>
        `).join('');

        dropdown.querySelectorAll<HTMLElement>(".search-result-row").forEach(row => {
          row.addEventListener("mouseenter", () => row.style.background = "#F1F5F9");
          row.addEventListener("mouseleave", () => row.style.background = "transparent");
          row.addEventListener("click", () => {
            const sc = row.getAttribute("data-screen");
            dropdown.style.display = "none";
            input.value = "";
            this.navigateTo(sc as string);
          });
        });
      }

      dropdown.style.display = "block";
    });

    document.addEventListener("click", (e) => {
      const target = e.target as Node | null;
      if (!input.contains(target) && !dropdown.contains(target)) {
        dropdown.style.display = "none";
      }
    });
  }

  // Navigate to any of the 13 screens
  navigateTo(screenId: string): void {
    let config = this.screensConfig.find(s => s.id === screenId);
    if (!config) {
      // Unknown or removed screen (e.g. old #01 login link) -> fall back to Dashboard
      screenId = "02";
      config = this.screensConfig.find(s => s.id === screenId) as ScreenConfig;
    }

    this.currentScreen = screenId;
    try {
      if (typeof window !== 'undefined' && window.location && window.location.hash !== '#' + screenId) {
        if (typeof history !== 'undefined' && history.replaceState) {
          history.replaceState(null, '', '#' + screenId);
        } else {
          window.location.hash = '#' + screenId;
        }
      }
    } catch (e) {
      // Ignore security restriction on file:// protocol
    }
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    // Update Top Flow Navigator buttons
    document.querySelectorAll(".flow-pill-btn").forEach(btn => {
      const id = btn.getAttribute("data-screen-id");
      if (id === screenId) {
        btn.classList.add("active");
        btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      } else {
        btn.classList.remove("active");
      }
    });

    // Update Sidebar & Header visibility
    const sidebar = document.getElementById("lms-sidebar");
    const header = document.getElementById("lms-header");
    this.toggleNav(false);
    document.getElementById("als-notif-panel")?.classList.remove("is-open");
    document.body.classList.toggle("als-standalone", !!config.isStandalone);

    if (config.isStandalone) {
      if (sidebar) sidebar.style.display = "none";
      if (header) header.style.display = "none";
    } else {
      if (sidebar) sidebar.style.display = "";
      if (header) header.style.display = "";
    }

    // Update active state in sidebar
    if (config.sidebarNav) {
      document.querySelectorAll(".sidebar-link").forEach(link => {
        const nav = link.getAttribute("data-nav");
        if (nav === config.sidebarNav) {
          link.classList.add("active");
        } else {
          link.classList.remove("active");
        }
      });
    }

    // Render the screen
    const stage = document.getElementById("screen-stage");
    if (stage) {
      stage.innerHTML = "";
      config.fn(stage, this.state, this);
    }

    // Update global breadcrumbs
    this.updateBreadcrumb(screenId);
  }

  updateBreadcrumb(screenId: string): void {
    const bc = document.getElementById("lms-global-breadcrumb");
    if (!bc) return;
    const config = this.screensConfig.find(s => s.id === screenId);

    // Dashboard has its own branded welcome strip; standalone screens have their own headers
    if (screenId === "02" || !config || config.isStandalone) {
      bc.style.display = "none";
      bc.innerHTML = "";
      return;
    }

    const currentSubId = this.state.activeSubjectId || "science";
    const subObj = this.state.subjects.find(s => s.id === currentSubId) || this.state.subjects[0];
    const subTitle = subObj ? subObj.title : "Science";

    const simple: Dict<string> = { "06": "Quizzes", "07": "Challenges", "08": "Assignments", "09": "Progress", "10": "Achievements", "11": "AI Study Buddy", "12": "Live Classes", "13": "Profile", "14": "Exams", "15": "My Bookmarks", "16": "Notifications" };
    let crumbs: Crumb[] = [];
    if (screenId === "03") {
      crumbs = [{ label: "Home", screen: "02" }, { label: "My Learning", active: true }];
    } else if (screenId === "04") {
      crumbs = []; // Screen 04 renders its own "My Learning > Subject" breadcrumb
    } else if (screenId === "05") {
      crumbs = [{ label: "My Learning", screen: "03" }, { label: subTitle, screen: "04" }, { label: "Video Lesson", active: true }];
    } else if (simple[screenId]) {
      crumbs = [{ label: "Home", screen: "02" }, { label: simple[screenId], active: true }];
    }
    const moduleName = screenId === "04" ? subTitle : (simple[screenId] || (screenId === "03" ? "My Learning" : screenId === "05" ? "Video Lesson" : config.name));

    bc.innerHTML = `
      <div class="als-module-bar">
        <div class="als-module-brand">
          ${ALS_UI.logo(34)}
          <span><b>ALS Middle School</b><small>${ALS_UI.esc(moduleName)}</small></span>
        </div>
        ${crumbs.length ? `<div class="lms-breadcrumb-nav" style="margin-bottom: 0;">
          ${crumbs.map(c => c.active
            ? `<span class="crumb-active">${c.label}</span>`
            : `<span class="crumb-link" data-screen-target="${c.screen}">${c.label}</span><span style="color: #94A3B8; font-weight: 400; margin: 0 4px;">&gt;</span>`
          ).join('')}
        </div>` : ""}
      </div>
    `;

    bc.querySelectorAll(".crumb-link").forEach(link => {
      link.addEventListener("click", () => {
        const target = link.getAttribute("data-screen-target");
        if (target) this.navigateTo(target);
      });
    });

    bc.style.display = "block";
  }

  navigateRelative(offset: number): void {
    const currentIndex = this.screensConfig.findIndex(s => s.id === this.currentScreen);
    let nextIndex = currentIndex + offset;
    if (nextIndex < 0) nextIndex = this.screensConfig.length - 1;
    if (nextIndex >= this.screensConfig.length) nextIndex = 0;
    this.navigateTo(this.screensConfig[nextIndex].id);
  }

  toggleTour(): void {
    const tourBtn = document.getElementById("flow-tour-btn");
    if (this.tourRunning) {
      this.tourRunning = false;
      if (this.tourTimer) clearInterval(this.tourTimer);
      if (tourBtn) {
        tourBtn.innerHTML = "▶ Auto Tour";
        tourBtn.style.background = "#10B981";
      }
      this.showToast("Tour paused");
    } else {
      this.tourRunning = true;
      if (tourBtn) {
        tourBtn.innerHTML = "⏹ Stop Tour";
        tourBtn.style.background = "#EF4444";
      }
      this.showToast("Auto-Tour started! Switching screens every 4 seconds...");

      let index = this.screensConfig.findIndex(s => s.id === this.currentScreen);
      this.tourTimer = setInterval(() => {
        index = (index + 1) % this.screensConfig.length;
        this.navigateTo(this.screensConfig[index].id);
      }, 4000);
    }
  }

  // Apply Light / Dark / System theme to the whole app
  applyTheme(theme: string): void {
    const root = document.documentElement;
    const mq = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
    const isDark = theme === "dark" || (theme === "system" && mq && mq.matches);
    root.classList.toggle("lu-dark", !!isDark);
    root.setAttribute("data-theme", theme);
    try { localStorage.setItem("lu-theme", theme); } catch (e) {}

    // Follow the OS setting live while "System" is selected
    if (mq && !this._themeMqBound) {
      this._themeMqBound = true;
      const onChange = () => {
        if ((this.state.student.theme || "light") === "system") this.applyTheme("system");
      };
      if (mq.addEventListener) mq.addEventListener("change", onChange);
      else if (mq.addListener) mq.addListener(onChange);
    }
  }

  updateHeaderStats(): void {
    const pointsEl = document.getElementById("header-points-text");
    if (pointsEl) pointsEl.innerText = `${this.state.student.points} Points`;
    const streakEl = document.getElementById("header-streak-text");
    if (streakEl) streakEl.innerText = `${this.state.student.streakDays} Day Streak`;
  }

  showToast(message: string, type: ToastType = "info"): void {
    const existing = document.querySelector(".lms-toast");
    if (existing) existing.remove();

    const toast = document.createElement("div");
    toast.className = "lms-toast";
    toast.innerHTML = `
      <span>${type === 'success' ? '🎉' : '✨'}</span>
      <span>${message}</span>
    `;
    document.body.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateY(10px)";
      toast.style.transition = "all 0.3s ease";
      setTimeout(() => toast.remove(), 300);
    }, 2800);
  }

  showModal(contentHtml: string): void {
    this.closeModal();

    const overlay = document.createElement("div");
    overlay.className = "modal-overlay";
    overlay.id = "lms-active-modal";
    overlay.innerHTML = `
      <div class="modal-dialog">
        <div style="display: flex; justify-content: flex-end; margin-bottom: -10px;">
          <button style="background: none; border: none; cursor: pointer; color: #94A3B8; padding: 4px;" onclick="window.closeLmsModal()">
            ${ICONS.close(20)}
          </button>
        </div>
        ${contentHtml}
      </div>
    `;

    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) this.closeModal();
    });

    document.body.appendChild(overlay);
  }

  closeModal(): void {
    const active = document.getElementById("lms-active-modal");
    if (active) active.remove();
  }

  bindGlobalEvents(): void {
    // Escape key closes modal
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") this.closeModal();
    });

    // Hash change routing
    window.addEventListener("hashchange", () => {
      const h = window.location.hash.replace('#', '');
      if (h && h !== this.currentScreen) {
        this.navigateTo(h);
      }
    });

    // Global Interactive 3D Fanning Book Page Turning on Click
    document.addEventListener("click", (e) => {
      const book = (e.target as Element | null)?.closest(".anim-fanning-book-wrap");
      if (book) {
        book.classList.add("page-turning-active");
        setTimeout(() => {
          book.classList.remove("page-turning-active");
        }, 1250);
      }
    });
  }
}

// Bootstrap Application
document.addEventListener("DOMContentLoaded", () => {
  const app = new LMSApp();
  app.init();
});

// Fallback runner if DOMContentLoaded has already fired when the bundle executes
if (document.readyState === "complete" || document.readyState === "interactive") {
  setTimeout(() => {
    if (!window.appInstance) {
      const app = new LMSApp();
      app.init();
    }
  }, 10);
}
