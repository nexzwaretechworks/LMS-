// Screen 18: Certificate verification (demo). Checks a certificate ID or the text inside
// its QR code against the demo registry. Not authoritative – a server-side ALS
// validation service is required for real verification.

import { ALS_UI } from '../components/alsUi';
import { ALS_CERTS } from '../services/alsServices';
import { ALS_QR } from '../components/qrcode';
import type { LMSApp } from '../app';
import type { AppState } from '../types/app';

export function renderCertVerifyScreen(container: HTMLElement, state: AppState, app: LMSApp): void {
  const esc = ALS_UI.esc;
  let input = state.certVerifyInput || "";
  let result = input ? ALS_CERTS.verify(input) : null;

  function render() {
    const tone = result ? { valid: "ok", revoked: "warn", tampered: "warn", not_found: "warn", invalid: "warn" }[result.status] : "";
    const title = result ? { valid: "Certificate found", revoked: "Certificate revoked", tampered: "QR check failed", not_found: "Not found", invalid: "Nothing to check" }[result.status] : "";
    container.innerHTML = `
      <div class="als-parent-shell view-enter">
        <header class="als-parent-top">
          ${ALS_UI.brandLockup(44, "Certificate verification")}
          <div class="als-parent-top-right">${ALS_UI.demoBadge("Demo verifier")}<button class="btn-secondary" id="cv-back">Back to LMS</button></div>
        </header>
        <div class="screen-container als-verify-wrap">
          <div class="lms-card als-verify-card">
            <h1 class="als-h1">Verify an ALS certificate</h1>
            <p class="als-muted">Enter the Verification ID printed on the certificate, or paste the text from its QR code.</p>
            <form id="cv-form" class="als-verify-form">
              <input class="als-input" id="cv-input" placeholder="e.g. ALS-SCI-2026-0842" value="${esc(input)}" autocomplete="off" />
              <button class="btn-primary" type="submit">Verify</button>
            </form>
            ${result ? `
              <div class="als-verify-result is-${tone}">
                <div class="als-verify-icon">${result.status === "valid" ? "✓" : "!"}</div>
                <div>
                  <b>${title}</b>
                  <p>${esc(result.message)}</p>
                  ${result.record ? `<dl class="als-dl"><dt>Recipient</dt><dd>${esc(result.record.recipient)}</dd><dt>Certificate</dt><dd>${esc(result.record.title)}</dd><dt>Class</dt><dd>${esc(result.record.grade)}</dd><dt>Issued</dt><dd>${esc(result.record.date)}</dd><dt>ID</dt><dd>${esc(result.record.code)}</dd><dt>Registry status</dt><dd>${esc(result.record.status)}</dd></dl>` : ""}
                </div>
                ${result.record && result.status === "valid" ? `<div class="als-verify-qr">${ALS_QR.toSvg(ALS_CERTS.qrPayload(result.record), { size: 112, title: "Certificate QR" })}</div>` : ""}
              </div>` : ""}
            ${ALS_UI.notice("<b>Demo verification only.</b> This page checks a sample registry stored in the app. It is not an authoritative check – real verification needs the ALS server-side validation service.", "warn")}
            <div class="als-try">
              <span class="als-muted">Try:</span>
              ${ALS_CERTS.registry.map(r => `<button class="als-filter-chip" data-try="${esc(r.code)}">${esc(r.code)}</button>`).join("")}
              <button class="als-filter-chip" data-try="ALS-CERT|ALS-SCI-2026-0842|00000000">Tampered QR text</button>
            </div>
          </div>
        </div>
      </div>`;
    container.querySelector<HTMLElement>("#cv-back")!.addEventListener("click", () => app.navigateTo(state.certVerifyReturn || "10"));
    container.querySelector<HTMLElement>("#cv-form")!.addEventListener("submit", e => {
      e.preventDefault();
      input = container.querySelector<HTMLInputElement>("#cv-input")!.value;
      state.certVerifyInput = input;
      result = ALS_CERTS.verify(input);
      render();
    });
    container.querySelectorAll<HTMLElement>("[data-try]").forEach(b => b.addEventListener("click", () => {
      input = b.getAttribute("data-try") as string;
      state.certVerifyInput = input;
      result = ALS_CERTS.verify(input);
      render();
    }));
  }

  render();
}
