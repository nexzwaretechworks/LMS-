// AI Study Buddy – "Ask Lumi" (Phase 1 frontend demonstration)
// Text questions, voice-input interface, image-question upload interface, course & chapter
// selection, answers grounded in approved course notes with sources, Class 6/7/8 explanation
// levels, safety checks with escalation, daily usage limits and a clear demo status.
// No AI, speech or image service is connected: ALS_LUMI is a local, rules-based stand-in.

import { ICONS } from '../components/icons';
import { ALS_UI } from '../components/alsUi';
import { ALS_LUMI } from '../services/alsServices';
import { LMS_DATA } from '../data/lmsData';
import type { LMSApp } from '../app';
import type { AppState } from '../types/app';
import type { Dict, LumiAnswer, LumiContext } from '../types/models';

/** A photo attached to a question; it stays on this device. */
interface LumiImage { name: string; url: string; }

const ALS_LUMI_SUGGEST: Dict<string[]> = {
  science: ["Why do woollen clothes keep us warm?", "What does the nucleus do?", "Difference between plant and animal cell", "What is photosynthesis?"],
  maths: ["How do I divide fractions?", "What is a reciprocal?", "How do I solve x + 5 = 12?", "What are like terms?"],
  social: ["What are the four domains of the Earth?", "What are the layers of the Earth?", "What is an ecosystem?"],
  english: ["What is the present perfect tense?", "What is a collective noun?", "What are the three forms of a verb?"],
  tamil: []
};

export function renderAskLumiView(container: HTMLElement, state: AppState, app: LMSApp): void {
  const esc = ALS_UI.esc;
  const ctx: LumiContext = state.lumiCtx || (state.lumiCtx = { classLevel: (state.student && state.student.classLevel) || 7, subjectId: "science", chapterNumber: "" });
  let image: LumiImage | null = null; // stays on this device
  let busy = false;

  function subjectObj() { return (state.subjects || LMS_DATA.subjects).find(s => s.id === ctx.subjectId); }

  function answerCard(ans: LumiAnswer): string {
    if (ans.status === "answered") {
      return `
        <div class="als-lumi-answer">
          <b class="als-lumi-topic">${esc(ans.heading)}</b>
          <p>${esc(ans.explanation)}</p>
          ${ans.example ? `<div class="als-lumi-box is-example"><b>Example</b><span>${esc(ans.example)}</span></div>` : ""}
          ${ans.analogy ? `<div class="als-lumi-box is-analogy"><b>Think of it like this</b><span>${esc(ans.analogy)}</span></div>` : ""}
          ${ans.extra && ans.extra.length ? `<div class="als-lumi-related"><b>Related in your notes</b>${ans.extra.map(x => `<span>• <i>${esc(x.heading)}:</i> ${esc(x.text)}</span>`).join("")}</div>` : ""}
          ${ans.imageNote ? `<div class="als-lumi-note">${esc(ans.imageNote)}</div>` : ""}
          <div class="als-lumi-sources"><span>Sources:</span>${ans.sources!.map(s => `<span class="als-source-chip">${esc(s.subjectId.charAt(0).toUpperCase() + s.subjectId.slice(1))} • Ch ${s.chapterNumber} ${esc(s.chapterTitle)} • ${esc(s.heading)}</span>`).join("")}</div>
          <small class="als-muted">${esc(ans.levelNote)} Answer built from approved sample notes (demo).</small>
        </div>`;
    }
    if (ans.status === "escalated" || ans.status === "blocked") {
      return `<div class="als-lumi-safety ${ans.status === "escalated" ? "is-escalated" : ""}"><b>${ans.status === "escalated" ? "Let's get you some help" : "I can't help with that"}</b><p>${esc(ans.message)}</p>${ans.escalationNote ? `<small>${esc(ans.escalationNote)}</small>` : ""}</div>`;
    }
    return `<div class="als-lumi-answer is-empty"><p>${esc(ans.message)}</p>${ans.imageNote ? `<div class="als-lumi-note">${esc(ans.imageNote)}</div>` : ""}</div>`;
  }

  function render() {
    const hist = ALS_LUMI.history();
    const usage = ALS_LUMI.usage();
    const subj = subjectObj();
    const subjects = state.subjects || LMS_DATA.subjects;
    container.innerHTML = `
      <div class="screen-container view-enter als-screen">
        <div class="als-page-head">
          <div style="display:flex;align-items:center;gap:12px">
            <button class="btn-secondary" id="lumi-back" style="border-radius:999px">← Back</button>
            <div><h1>Ask Lumi</h1><p>Your ALS study buddy for Classes 6–8. ${ALS_UI.demoBadge("Demo mode")}</p></div>
          </div>
          <div class="als-usage" title="Daily question limit">
            <div class="als-usage-ring" style="--p:${Math.round(usage.remaining / ALS_LUMI.dailyLimit * 100)}"><span>${usage.remaining}</span></div>
            <span>questions left today<br><small class="als-muted">Limit ${ALS_LUMI.dailyLimit} per day</small></span>
          </div>
        </div>
        ${ALS_UI.notice(esc(ALS_LUMI.statusLabel))}
        <div class="als-lumi-grid">
          <aside class="lms-card als-lumi-ctx">
            <h3 class="als-h3">What are you studying?</h3>
            <label class="als-field"><span>Class level</span>
              <div class="als-seg">${[6, 7, 8].map(c => `<button class="${ctx.classLevel === c ? "is-on" : ""}" data-class="${c}">Class ${c}</button>`).join("")}</div></label>
            <label class="als-field"><span>Course</span>
              <select class="als-select" id="lumi-subject">${subjects.map(s => `<option value="${s.id}" ${ctx.subjectId === s.id ? "selected" : ""}>${esc(s.title)}</option>`).join("")}</select></label>
            <label class="als-field"><span>Chapter</span>
              <select class="als-select" id="lumi-chapter"><option value="">All chapters</option>${(subj ? subj.chapters : []).map(c => `<option value="${c.number}" ${String(ctx.chapterNumber) === String(c.number) ? "selected" : ""}>Ch ${c.number}: ${esc(c.title)}</option>`).join("")}</select></label>
            <p class="als-muted als-small">Lumi only answers from approved course notes for the course you pick. Explanations are simpler for Class 6 and more detailed for Class 8.</p>
            <div class="als-lumi-mascot">${ALS_UI.mascot(150, "als-mascot-float", "Lumi, the ALS hedgehog study buddy")}</div>
          </aside>
          <section class="lms-card als-lumi-chat">
            <div class="als-lumi-msgs" id="lumi-msgs">
              <div class="als-msg is-lumi"><img src="assets/brand/als-mascot.png" alt="" class="als-msg-avatar" /><div class="als-msg-bubble"><b>Hi ${esc(((state.student && state.student.name) || "").split(" ")[0])}! I'm Lumi.</b><p>Ask me about any chapter. Type, use the mic, or attach a photo of a textbook question. I'll explain it at your class level and show where the answer comes from.</p></div></div>
              ${hist.map(m => m.role === "user"
                ? `<div class="als-msg is-user"><div class="als-msg-bubble">${esc(m.text)}${m.image ? `<div class="als-msg-attach">📎 ${esc(m.image)}</div>` : ""}<small>${esc(m.ctxLabel || "")}</small></div></div>`
                : `<div class="als-msg is-lumi"><img src="assets/brand/als-mascot.png" alt="" class="als-msg-avatar" /><div class="als-msg-bubble">${answerCard(m.answer!)}</div></div>`).join("")}
              <div class="als-msg is-lumi" id="lumi-typing" style="display:none"><img src="assets/brand/als-mascot.png" alt="" class="als-msg-avatar" /><div class="als-msg-bubble"><span class="als-typing"><i></i><i></i><i></i></span></div></div>
            </div>
            ${(ALS_LUMI_SUGGEST[ctx.subjectId as string] || []).length ? `<div class="als-chips als-lumi-suggest">${ALS_LUMI_SUGGEST[ctx.subjectId as string].map(q => `<button class="als-filter-chip" data-suggest="${esc(q)}">${esc(q)}</button>`).join("")}</div>` : `<div class="als-muted als-small" style="padding:0 4px 8px">No approved notes for this course yet in the demo – Lumi will say so rather than guess.</div>`}
            <div id="lumi-image-row">${image ? `<div class="als-attach-chip"><img src="${image.url}" alt="" /><span>${esc(image.name)}<small>Stays on this device • image reading not connected</small></span><button class="als-icon-btn" id="lumi-image-remove" title="Remove image">${ICONS.close(14)}</button></div>` : ""}</div>
            <div class="als-lumi-input">
              <textarea id="lumi-text" rows="1" placeholder="Ask a question about ${esc(subj ? subj.title : "your lessons")}…" ${usage.remaining <= 0 ? "disabled" : ""}></textarea>
              <label class="als-icon-btn als-input-btn" title="Attach a photo of your question (demo)"><input type="file" accept="image/*" id="lumi-image" hidden />${ICONS.camera ? ICONS.camera(18) : "📷"}</label>
              <button class="als-icon-btn als-input-btn" id="lumi-mic" title="Ask by voice (demo)">${ICONS.mic ? ICONS.mic(18) : "🎙"}</button>
              <button class="btn-primary" id="lumi-send" ${usage.remaining <= 0 ? "disabled" : ""}>${ICONS.send ? ICONS.send(16) : ""} Ask</button>
            </div>
            <div class="als-muted als-small" style="margin-top:6px">Lumi can make mistakes. Check important answers with your teacher. Please don't share personal details.</div>
          </section>
        </div>
      </div>`;

    const msgs = container.querySelector<HTMLElement>("#lumi-msgs")!;
    msgs.scrollTop = msgs.scrollHeight;
    const text = container.querySelector<HTMLTextAreaElement>("#lumi-text")!;

    container.querySelector<HTMLElement>("#lumi-back")!.addEventListener("click", () => window.lmsAiSetView && window.lmsAiSetView("home"));
    container.querySelectorAll<HTMLElement>("[data-class]").forEach(b => b.addEventListener("click", () => { ctx.classLevel = Number(b.getAttribute("data-class")); render(); }));
    container.querySelector<HTMLElement>("#lumi-subject")!.addEventListener("change", e => { ctx.subjectId = (e.target as HTMLSelectElement).value; ctx.chapterNumber = ""; render(); });
    container.querySelector<HTMLElement>("#lumi-chapter")!.addEventListener("change", e => { ctx.chapterNumber = (e.target as HTMLSelectElement).value; });
    container.querySelectorAll<HTMLElement>("[data-suggest]").forEach(b => b.addEventListener("click", () => ask(b.getAttribute("data-suggest"))));
    container.querySelector<HTMLElement>("#lumi-send")!.addEventListener("click", () => ask(text.value));
    text.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ask(text.value); } });
    container.querySelector<HTMLElement>("#lumi-image")!.addEventListener("change", e => {
      const input = e.target as HTMLInputElement;
      const f = input.files && input.files[0];
      if (!f) return;
      image = { name: f.name, url: URL.createObjectURL(f) };
      const draft = text.value;
      render();
      container.querySelector<HTMLTextAreaElement>("#lumi-text")!.value = draft || "Can you explain this question?";
    });
    container.querySelector<HTMLElement>("#lumi-image-remove")?.addEventListener("click", () => { image = null; render(); });
    container.querySelector<HTMLElement>("#lumi-mic")!.addEventListener("click", () => voiceDemo());

    if (state.lumiPendingQuestion) {
      const q = state.lumiPendingQuestion;
      state.lumiPendingQuestion = null;
      ask(q);
    }
  }

  function voiceDemo() {
    app.showModal(`
      <div class="als-viewer als-voice">
        <h3>Ask by voice</h3>
        <div class="als-voice-wave"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
        <p id="als-voice-status">Listening… (demo)</p>
        ${ALS_UI.notice("Speech recognition is not connected in this demo. No audio is recorded or sent. A sample spoken question will be typed in for you.")}
      </div>`);
    setTimeout(() => {
      const st = document.getElementById("als-voice-status");
      if (st) st.textContent = "Transcribing… (sample)";
    }, 1100);
    setTimeout(() => {
      app.closeModal();
      const t = container.querySelector<HTMLTextAreaElement>("#lumi-text");
      if (t) { t.value = ALS_LUMI.sampleVoiceTranscript(ctx.subjectId as string); t.focus(); }
      app.showToast("Sample voice question inserted – press Ask to send");
    }, 2200);
  }

  function ask(raw: unknown): void {
    const q = String(raw || "").trim();
    if (!q || busy) return;
    busy = true;
    const subj = subjectObj();
    const ch = subj && ctx.chapterNumber ? subj.chapters.find(c => String(c.number) === String(ctx.chapterNumber)) : null;
    const hist = ALS_LUMI.history();
    hist.push({ role: "user", text: q, image: image ? image.name : null, ctxLabel: `Class ${ctx.classLevel} • ${subj ? subj.title : ""}${ch ? " • Ch " + ch.number : ""}` });
    ALS_LUMI.saveHistory(hist);
    const imgName = image ? image.name : null;
    image = null;
    render();
    const typing = container.querySelector<HTMLElement>("#lumi-typing");
    if (typing) typing.style.display = "flex";
    const msgs = container.querySelector<HTMLElement>("#lumi-msgs");
    if (msgs) msgs.scrollTop = msgs.scrollHeight;
    setTimeout(() => {
      const ans = ALS_LUMI.answer({ text: q, subjectId: ctx.subjectId, chapterNumber: ctx.chapterNumber, classLevel: ctx.classLevel, imageName: imgName });
      const h2 = ALS_LUMI.history();
      h2.push({ role: "lumi", answer: ans });
      ALS_LUMI.saveHistory(h2);
      busy = false;
      if (document.body.contains(container) && container.querySelector<HTMLElement>("#lumi-msgs")) render();
      if (ans.status === "escalated") app.showToast("Please talk to a trusted adult. (Demo: no alert was sent.)");
    }, 650);
  }

  render();
}
