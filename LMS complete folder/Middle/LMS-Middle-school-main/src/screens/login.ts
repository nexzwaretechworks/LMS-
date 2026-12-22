// Screen 01: Login Screen (ALS branding)
// Demo sign-in only: choosing an account switches the saved demo data (bookmarks, progress, exams…)
// to that student. Real authentication needs the ALS identity service (not connected).

import { ICONS } from '../components/icons';
import { ALS_UI } from '../components/alsUi';
import { ALS_ACCOUNTS, ALS_STORE, ALS_PARENT } from '../services/alsServices';
import type { LMSApp } from '../app';
import type { AppState } from '../types/app';

export function renderLoginScreen(container: HTMLElement, state: AppState, app: LMSApp): void {
  let role = state.loginRole || "student";
  let studentId = ALS_STORE.currentStudentId();
  let parentId = ALS_PARENT.currentParentId();
  const esc = ALS_UI.esc;

  function render() {
    const acc = ALS_ACCOUNTS.students.find(a => a.id === studentId)!;
    container.innerHTML = `
    <div class="login-screen-view view-enter">

      <!-- Outer Soft Ambient Swirls -->
      <div class="login-bg-ambient-blob-1"></div>
      <div class="login-bg-ambient-blob-2"></div>

      <!-- The Main Login Card -->
      <div class="login-target-card">

        <!-- Left Section: Form -->
        <div class="login-form-pane">

          <!-- Brand Logo (official ALS logo, 3D presentation) -->
          <div class="login-brand-header">
            ${ALS_UI.brandLockup(64, "Middle School LMS • Classes 6–8")}
          </div>

          <div class="als-seg als-role-seg" role="tablist" aria-label="Sign in as">
            <button class="${role === "student" ? "is-on" : ""}" data-role="student" role="tab" aria-selected="${role === "student"}">Student</button>
            <button class="${role === "parent" ? "is-on" : ""}" data-role="parent" role="tab" aria-selected="${role === "parent"}">Parent</button>
          </div>

          <!-- Titles -->
          <div class="login-titles">
            <h1 class="login-main-title">${role === "student" ? "Student Login" : "Parent Connect"}</h1>
            <h2 class="login-sub-title">${role === "student" ? "Classes 6 – 8" : "Read-only view of your child's learning"}</h2>
          </div>

          ${role === "student" ? `
          <!-- Login Form with Rounded Pill Inputs -->
          <form id="student-login-form" class="login-form">
            <div class="als-field"><span>Demo account</span>
              <div class="als-account-chips">${ALS_ACCOUNTS.students.map(a => `
                <button type="button" class="als-account-chip ${a.id === studentId ? "is-on" : ""}" data-acc="${a.id}">
                  <img src="${ALS_ACCOUNTS.avatarFor(a)}" alt="" /><span><b>${esc(a.name)}</b><small>${esc(a.grade)}</small></span>
                </button>`).join("")}</div>
            </div>

            <!-- Student ID or Email Input -->
            <div class="form-pill-group">
              <div class="pill-input-wrap">
                <span class="pill-input-icon">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1265B5" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                    <circle cx="12" cy="7" r="4"></circle>
                  </svg>
                </span>
                <input type="text" id="login-student-id" placeholder="Student ID or Email" value="${esc(acc.rollNo)}" required />
              </div>
            </div>

            <!-- Password Input with Eye Toggle -->
            <div class="form-pill-group">
              <div class="pill-input-wrap">
                <span class="pill-input-icon">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1265B5" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
                    <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
                  </svg>
                </span>
                <input type="password" id="login-password" placeholder="Password" value="demo-password" required />
                <button type="button" class="pill-eye-toggle" id="toggle-pwd-btn" title="Toggle password visibility">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#64748B" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                    <circle cx="12" cy="12" r="3"></circle>
                  </svg>
                </button>
              </div>
            </div>

            <button type="submit" class="login-pill-btn" id="submit-login-btn">Login</button>

            <div class="login-forgot-wrap">
              <a href="#" class="login-forgot-link" id="forgot-password-link">Forgot Password?</a>
            </div>
          </form>
          ` : `
          <div class="login-form">
            <div class="als-field"><span>Demo parent account</span>
              <select class="als-select" id="login-parent">${ALS_ACCOUNTS.parents.map(p => `<option value="${p.id}" ${p.id === parentId ? "selected" : ""}>${esc(p.name)} – ${esc(p.relation)} of ${esc(ALS_PARENT.linkedChildren(p.id).map(c => c.name).join(", "))}</option>`).join("")}</select>
            </div>
            <button type="button" class="login-pill-btn" id="parent-login-btn">Open Parent Connect</button>
            <p class="als-muted als-small" style="margin-top:10px">Parents see only their linked child's progress, results and announcements. No editing.</p>
          </div>`}

          <p class="als-login-demo-note">${ALS_UI.demoBadge("Demo sign-in")} No real authentication – choosing an account only switches the sample data saved in this browser.</p>

          <!-- Bottom Left Decorative Flourish Wave -->
          <svg class="card-bottom-left-wave" viewBox="0 0 220 140" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M-30 160 C20 130 40 80 110 95 C160 105 180 140 230 120 L230 160 Z" fill="#CFE3F8" fill-opacity="0.45"/>
            <path d="M-30 160 C10 140 30 105 80 115 C130 125 150 155 190 140 L190 160 Z" fill="#A9CDF2" fill-opacity="0.35"/>
          </svg>

        </div>

        <!-- Right Section: Students + ALS mascot welcome -->
        <div class="login-visual-pane">
          <div class="visual-wave-backdrop"></div>
          <img src="assets/students-clean.png" alt="ALS Middle School students" class="login-students-img" />
          <div class="als-login-mascot">
            <div class="als-login-bubble">Welcome to <b>ALS</b>! Ready to learn something new today?</div>
            ${ALS_UI.mascot(170, "als-mascot-float")}
          </div>
        </div>

      </div>

    </div>
  `;
    bind();
  }

  function bind() {
    container.querySelectorAll<HTMLElement>("[data-role]").forEach(b => b.addEventListener("click", () => { role = b.getAttribute("data-role") as string; state.loginRole = role; render(); }));
    container.querySelectorAll<HTMLElement>("[data-acc]").forEach(b => b.addEventListener("click", () => { studentId = b.getAttribute("data-acc") as string; render(); }));

    const pwdInput = container.querySelector<HTMLInputElement>("#login-password")!;
    const toggleBtn = container.querySelector<HTMLElement>("#toggle-pwd-btn");
    let isShown = false;
    toggleBtn?.addEventListener("click", () => {
      isShown = !isShown;
      pwdInput.type = isShown ? "text" : "password";
      toggleBtn.innerHTML = isShown ? ICONS.eyeOff(18) : ICONS.eye(18);
    });

    container.querySelector<HTMLElement>("#student-login-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      if (app.switchStudentAccount) app.switchStudentAccount(studentId);
      const acc = ALS_ACCOUNTS.current()!;
      app.showToast(`Welcome back, ${acc.name.split(" ")[0]}! (demo sign-in)`, "success");
      setTimeout(() => {
        app.navigateTo("02");
        if (app.maybeShowOnboarding) app.maybeShowOnboarding();
      }, 300);
    });

    container.querySelector<HTMLElement>("#parent-login-btn")?.addEventListener("click", () => {
      ALS_PARENT.setCurrentParent(container.querySelector<HTMLSelectElement>("#login-parent")!.value);
      app.navigateTo("17");
    });

    container.querySelector<HTMLElement>("#forgot-password-link")?.addEventListener("click", (e) => {
      e.preventDefault();
      app.showModal(`
        <div style="text-align: center; padding: 14px;">
          <div style="font-size: 38px; margin-bottom: 8px;">🔑</div>
          <h3 style="font-size: 19px; font-weight: 800; color: #17324D; margin-bottom: 8px;">Password Assistance</h3>
          <p style="font-size: 13.5px; color: #64748B; margin-bottom: 20px; line-height: 1.5;">
            For students in Classes 6 – 8, please contact your class teacher <strong>Ms. Revathi</strong> or verify via your parent's registered mobile number / email.
          </p>
          <button class="btn-primary" onclick="window.closeLmsModal()">Got It!</button>
        </div>
      `);
    });
  }

  render();
}
