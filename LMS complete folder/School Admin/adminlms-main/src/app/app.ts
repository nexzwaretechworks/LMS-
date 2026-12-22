/* ==========================================================
   Learning Universe LMS — Admin Portal (SPA, hash routing)
   ========================================================== */
(function () {
  /* ---------- DOM helpers ----------
     $ is used for elements the current view or modal always renders, so it returns the element type
     directly (a missing element would be a rendering bug, exactly as in the untyped original).
     $maybe is for lookups that may legitimately find nothing. */
  const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document): T => r.querySelector<T>(s) as T;
  const $maybe = <T extends Element = HTMLElement>(s: string, r: ParentNode = document): T | null => r.querySelector<T>(s);
  const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document): T[] => [...r.querySelectorAll<T>(s)];
  /** The form control an input/change event came from. */
  const control = (e: Event) => e.target as HTMLInputElement;
  /** The closest element matching `sel` from an event's target. */
  const closest = <T extends Element = HTMLElement>(e: Event, sel: string): T | null => (e.target as Element).closest<T>(sel);
  /** Text fields of a form (none of these forms contain file inputs). */
  const formValues = (f: HTMLFormElement): Record<string, string> => Object.fromEntries(new FormData(f)) as Record<string, string>;
  /** A named control of a form, e.g. field(form, 'cls'). */
  const field = <T extends Element = HTMLInputElement>(f: HTMLFormElement, name: string): T => f.elements.namedItem(name) as unknown as T;

  const view = $('#view');
  const fmt = (n: number) => n.toLocaleString('en-IN');
  const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (s: unknown) => String(s).replace(/[&<>"']/g, (c) => ESC[c]);
  const initials = (n: string) => n.replace(/^(Ms|Mr|Mrs)\.\s/, '').split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase();
  const AV_COLORS = ['#2b78f6', '#7c4dff', '#18a957', '#f59e0b', '#ec4899', '#10b3a3', '#e23b3b'];
  const avatar = (n: string, big?: boolean) => `<span class="avatar ${big ? '' : 'sm'}" style="background:${AV_COLORS[n.charCodeAt(0) % AV_COLORS.length]}${big ? ';width:56px;height:56px;font-size:18px' : ''}">${esc(initials(n))}</span>`;

  /* ---------- Navigation ---------- */
  interface NavItem { id: string; label: string; icon: string; img?: ImgName; badge?: number }
  const NAV: NavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: 'home', img: 'navDashboard' },
    { id: 'users', label: 'Users', icon: 'users', img: 'navUsers' },
    { id: 'parents', label: 'Parent Connect', icon: 'users', img: 'navUsers' },
    { id: 'school', label: 'School Profile', icon: 'building', img: 'navAcademic' },
    { id: 'academic', label: 'Academic Setup', icon: 'building', img: 'navAcademic' },
    { id: 'content', label: 'Content Library', icon: 'book', img: 'navContent' },
    { id: 'learning', label: 'Learning & Activities', icon: 'activity', img: 'navLearning' },
    { id: 'reports', label: 'Reports & Analytics', icon: 'chart', img: 'navReports' },
    { id: 'communication', label: 'Communication', icon: 'message', img: 'cmMegaphone', badge: 2 },
    { id: 'subscription', label: 'Subscription', icon: 'document', img: 'navReports' },
    { id: 'audit', label: 'Audit History', icon: 'clipboard', img: 'navReports' },
    { id: 'settings', label: 'System Settings', icon: 'settings', img: 'navSettings' },
  ];

  /* ---------- Account permissions (permissions.ts) ----------
     Granted by Super Admin, loaded before the first render and re-read when the window regains
     focus. Held in memory only. Pages and menu items the account may not use are hidden, and a
     typed URL shows Access Denied. UI only: the backend must enforce the same rules. */
  type AccessProfile = Awaited<ReturnType<typeof AdminAccess.load>>;
  let access: AccessProfile | null = null;
  let accessError = '';
  const isSuspended = () => !!access && access.status === 'suspended';
  const allowed = (route: string) => !!access && !isSuspended() && AdminAccess.canOpen(route, access.permissions);
  const userTabAllowed = (tab: string) => !!access && AdminAccess.canUseUserTab(tab, access.permissions);
  const firstUserTab = (): UserTabKey => (['students', 'teachers', 'admins'] as UserTabKey[]).find(userTabAllowed) ?? 'students';
  const LANDING_ORDER = NAV.map((n) => n.id);

  function paintNav(): void {
    const items = NAV.filter((n) => allowed(n.id));
    $('#nav').innerHTML = '<div class="nav-label">Main Menu</div>' + items.map((n) =>
      `<a href="#/${n.id}" data-nav="${n.id}"><span class="nav-ico">${n.img ? img(n.img) : icon(n.icon)}</span><span>${n.label}</span>${n.badge ? `<span class="badge">${n.badge}</span>` : ''}</a>`).join('');
    hydrateIcons();
  }
  paintNav();

  const sidebar = $('#sidebar'), backdrop = $('#backdrop');
  const closeMenu = () => { sidebar.classList.remove('open'); backdrop.classList.remove('show'); };
  $('#menuBtn').onclick = () => { sidebar.classList.add('open'); backdrop.classList.add('show'); };
  backdrop.onclick = closeMenu;
  $('#bellBtn').onclick = () => go('communication');
  $('#globalSearch').addEventListener('keydown', (e) => {
    const input = control(e);
    if (e.key === 'Enter' && input.value.trim()) {
      if (!allowed('users')) { toast('User search needs Student or Teacher management access.', true); return; }
      state.users.q = input.value.trim(); state.users.tab = userTabAllowed('students') ? 'students' : firstUserTab(); state.users.page = 1;
      input.value = ''; go('users');
    }
  });

  /* ---------- UI helpers ---------- */
  function toast(msg: string, err = false): void {
    const t = document.createElement('div');
    t.className = 'toast' + (err ? ' err' : '');
    t.innerHTML = icon(err ? 'alert' : 'check') + `<span>${esc(msg)}</span>`;
    $('#toastRoot').appendChild(t);
    setTimeout(() => { t.style.opacity = '0'; t.style.transition = '.3s'; setTimeout(() => t.remove(), 300); }, 2800);
  }
  const modalRoot = $('#modalRoot');
  let modalCleanup: (() => void) | null = null;
  interface ModalOptions {
    title: string;
    body: string;
    foot?: string;
    wide?: boolean | 'xl';
    onMount?: (root: HTMLElement) => void;
    onClose?: () => void;
  }
  function openModal({ title, body, foot = '', wide = false, onMount, onClose }: ModalOptions): void {
    if (modalCleanup) { const c = modalCleanup; modalCleanup = null; c(); }
    modalCleanup = onClose || null;
    modalRoot.innerHTML = `<div class="modal ${wide === 'xl' ? 'wide xl' : wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="modal-head"><h3>${esc(title)}</h3><button class="icon-btn" data-close aria-label="Close">${icon('x')}</button></div>
      <div class="modal-body">${body}</div>${foot ? `<div class="modal-foot">${foot}</div>` : ''}</div>`;
    modalRoot.classList.add('show');
    $$('[data-close]', modalRoot).forEach((b) => (b.onclick = closeModal));
    onMount && onMount(modalRoot);
    const f = $maybe<HTMLInputElement>('input, select, textarea', modalRoot); f && f.focus();
  }
  function closeModal(): void {
    if (modalCleanup) { const c = modalCleanup; modalCleanup = null; c(); }
    modalRoot.classList.remove('show'); modalRoot.innerHTML = '';
  }
  modalRoot.addEventListener('mousedown', (e) => { if (e.target === modalRoot) closeModal(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });
  document.addEventListener('click', (e) => { if (!closest(e, '.menu-wrap')) $$('.dropdown').forEach((d) => d.classList.remove('show')); });

  function confirmDialog(title: string, text: string, onYes: () => void): void {
    openModal({
      title, body: `<p style="margin:0">${text}</p>`,
      foot: `<button class="btn btn-outline" data-close>Cancel</button><button class="btn btn-primary" id="yesBtn" style="background:var(--red)">Delete</button>`,
      onMount: (r) => ($('#yesBtn', r).onclick = () => { closeModal(); onYes(); }),
    });
  }
  const go = (path: string) => { location.hash = '#/' + path; };
  const routeParams = () => new URLSearchParams(location.hash.split('?')[1] || '');
  const pageHead = (title: string, sub = '', back = '', right = '', crumbs = '') => `
    ${crumbs ? `<div class="crumbs">${crumbs}</div>` : ''}
    <div class="page-head">
      ${back ? `<button class="back-btn" data-go="${back}" aria-label="Back">${icon('back')}</button>` : ''}
      <div class="ph-title"><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div>
      ${right ? `<div class="ph-actions">${right}</div>` : ''}
    </div>`;
  const crumb = (items: Array<[label: string, path?: string]>) => items.map(([l, p], i) => (p ? `<a href="#/${p}">${l}</a>` : `<span>${l}</span>`) + (i < items.length - 1 ? icon('chevRight') : '')).join('');
  const pager = (page: number, pages: number) => {
    const btn = (p: number, label: string | number = p) => `<button data-page="${p}" class="${p === page ? 'active' : ''}">${label}</button>`;
    let h = `<button data-page="${page - 1}" ${page <= 1 ? 'disabled' : ''} aria-label="Previous">${icon('chevLeft')}</button>`;
    const set = new Set([1, 2, 3, page - 1, page, page + 1, pages].filter((p) => p >= 1 && p <= pages));
    let prev = 0;
    [...set].sort((a, b) => a - b).forEach((p) => { if (p - prev > 1) h += '<span class="gap">…</span>'; h += btn(p); prev = p; });
    h += `<button data-page="${page + 1}" ${page >= pages ? 'disabled' : ''} aria-label="Next">${icon('chevRight')}</button>`;
    return h;
  };
  const statusPill = (s: string) => `<span class="pill ${s === 'Active' || s === 'Published' ? 'ok' : s === 'Draft' ? 'draft' : 'off'}">${s}</span>`;
  const TYPE: Record<MaterialType, { ic: string; c: string }> = {
    SCORM: { ic: 'package', c: 't-blue' }, PDF: { ic: 'pdf', c: 't-red' },
    Video: { ic: 'video', c: 't-purple' }, Document: { ic: 'file', c: 't-orange' },
  };
  const typeChip = (t: MaterialType) => `<span class="type-chip"><span class="tb-img">${img(`cl${t}`, '', '')}</span>${t}</span>`;
  // Content Library status badges use the supplied badge images
  const contentStatus = (s: MaterialStatus) => `<img class="status-img" src="${IMGS[s === 'Published' ? 'clPublished' : 'clDraft']}" alt="${s}" title="${s}" />`;

  // Floating action menu (positioned on the page so table scrolling never clips it)
  interface MenuItem { icon: string; label: string; danger?: boolean; run: () => void }
  function popMenu(anchor: HTMLElement, items: MenuItem[]): void {
    closePopMenu();
    const m = document.createElement('div');
    m.className = 'dropdown show pop-menu';
    m.innerHTML = items.map((it, i) => `<button data-i="${i}" class="${it.danger ? 'danger' : ''}">${icon(it.icon)}${it.label}</button>`).join('');
    document.body.appendChild(m);
    const r = anchor.getBoundingClientRect();
    const top = r.bottom + 6 + m.offsetHeight > window.innerHeight ? r.top - m.offsetHeight - 6 : r.bottom + 6;
    m.style.top = top + 'px';
    m.style.left = Math.max(8, r.right - m.offsetWidth) + 'px';
    m.onclick = (e) => { const b = closest(e, '[data-i]'); if (b) { closePopMenu(); items[Number(b.dataset.i)].run(); } };
    setTimeout(() => document.addEventListener('click', closePopMenu, { once: true }));
  }
  function closePopMenu(): void { $$('.pop-menu').forEach((m) => m.remove()); }
  window.addEventListener('scroll', closePopMenu, true);
  window.addEventListener('hashchange', closePopMenu);
  /* ---------- Academic data: one catalog (js/catalog.js), persisted + migrated ---------- */
  const YEAR_LABELS = ['2025 – 2026', '2026 – 2027', '2027 – 2028'];
  const DEFAULT_SCORM_SETTINGS: ScormSettings = { trackCompletion: true, syncScore: true, allowReattempts: true, openInNewWindow: false };
  // window.DB (seeded by data.ts) is upgraded in place: saved state is applied, then every
  // migration below runs. All of them are idempotent, so this runs on each load.
  const DB: Database = (function bootstrapData(db: SeedDatabase): Database {
    const saved = Store.load();
    if (saved) {
      if (saved.classes) db.classes = saved.classes;
      if (saved.materials) db.materials = saved.materials;
      if (saved.subjects) db.subjects = saved.subjects;
      if (saved.sections) db.sections = saved.sections;
      if (saved.academicYear) db.academicYear = saved.academicYear;
    }
    const academicYears: AcademicYear[] = YEAR_LABELS.map((label) => ({ id: Catalog.yearIdFromLabel(label), label }));
    const classes = Catalog.migrateClassRows(db.classes);
    const subjects = Catalog.migrateSubjects(db.subjects);
    const scormSettings: ScormSettings = { ...DEFAULT_SCORM_SETTINGS, ...(saved?.scormSettings || {}) };
    const ctx: CatalogContext = { subjects, classRows: classes, academicYears, currentYearId: Catalog.yearIdFromLabel(db.academicYear) };
    const materials = db.materials.map((m, i) => {
      const out = Catalog.migrateMaterial(m, ctx, i);
      if (out.type === 'SCORM' && !out.tracking) out.tracking = { trackCompletion: scormSettings.trackCompletion, syncScore: scormSettings.syncScore };
      return out;
    });
    return Object.assign(db, { academicYears, classes, subjects, scormSettings, materials });
  })(window.DB);
  const catalogCtx = (): CatalogContext => ({ subjects: DB.subjects, classRows: DB.classes, academicYears: DB.academicYears, currentYearId: Catalog.yearIdFromLabel(DB.academicYear) });
  function persist(): void {
    Store.save({ version: 2, classes: DB.classes, materials: DB.materials, subjects: DB.subjects, sections: DB.sections, academicYear: DB.academicYear, scormSettings: DB.scormSettings });
  }
  persist();
  const uid = (p: string) => `${p}-${(crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)).slice(0, 13)}`;
  const describe = (m: Material) => Catalog.describeAudience(catalogCtx(), m.audience);

  // Class pickers everywhere come from the same Classes 1–12 catalog.
  const classOpts = (sel?: string) => Catalog.CLASSES.map((c) => `<option ${c.name === sel ? 'selected' : ''}>${c.name}</option>`).join('');
  const subjOpts = (sel?: string) => DB.subjects.map((s) => `<option ${s.name === sel ? 'selected' : ''}>${esc(s.name)}</option>`).join('');
  const classIdOpts = (sel?: string | null) => Catalog.STAGES.map((st) => `<optgroup label="${st.name}">${Catalog.CLASSES.filter((c) => c.stageId === st.id)
    .map((c) => `<option value="${c.id}" ${c.id === sel ? 'selected' : ''}>${c.name}</option>`).join('')}</optgroup>`).join('');

  /* Accessible field helpers: visible label bound to control, help text + error via aria-describedby. */
  const errId = (id: string) => `${id}-err`;
  const errSlot = (id: string) => `<p class="field-error" id="${errId(id)}" aria-live="polite"></p>`;
  function setFieldError(root: ParentNode, id: string, msg?: string): void {
    const ctl = root.querySelector('#' + id), slot = root.querySelector('#' + errId(id));
    if (slot) slot.textContent = msg || '';
    if (ctl) { if (msg) ctl.setAttribute('aria-invalid', 'true'); else ctl.removeAttribute('aria-invalid'); }
  }
  const switchRow = (id: string, label: string, help: string, checked: boolean | number, name = '') => `<div class="toggle-row"><div class="meta"><label for="${id}"><strong>${label}</strong></label>${help ? `<small id="${id}-help">${help}</small>` : ''}</div>
    <span class="switch"><input type="checkbox" role="switch" id="${id}" ${name ? `name="${name}"` : ''} ${help ? `aria-describedby="${id}-help"` : ''} ${checked ? 'checked' : ''} /><span aria-hidden="true"></span></span></div>`;

  /* Audience fields (school, year, class, stream, sections, subject) shared by Upload and Edit Material. */
  function audienceFields(p: string, a: Audience): string {
    return `<div class="field full ctx-line"><span>School</span><strong>${esc(Catalog.SCHOOL.name)}</strong></div>
      <div class="field"><label for="${p}-year">Academic year <span class="req" aria-hidden="true">*</span></label>
        <select class="select" id="${p}-year" aria-required="true" aria-describedby="${errId(p + '-year')}">${DB.academicYears.map((y) => `<option value="${y.id}" ${y.id === a.academicYearId ? 'selected' : ''}>${y.label}</option>`).join('')}</select>${errSlot(p + '-year')}</div>
      <div class="field"><label for="${p}-class">Class <span class="req" aria-hidden="true">*</span></label>
        <select class="select" id="${p}-class" name="classId" aria-required="true" aria-describedby="${errId(p + '-class')}">${classIdOpts(a.classId)}</select>${errSlot(p + '-class')}</div>
      <div class="field" id="${p}-stream-wrap"><label for="${p}-stream">Stream</label>
        <select class="select" id="${p}-stream" name="streamId" aria-describedby="${p}-stream-help ${errId(p + '-stream')}"></select>
        <span class="hint" id="${p}-stream-help">Classes 11–12 only. “All streams” targets every stream.</span>${errSlot(p + '-stream')}</div>
      <div class="field"><label for="${p}-subject">Subject <span class="req" aria-hidden="true">*</span></label>
        <select class="select" id="${p}-subject" name="subjectId" aria-required="true" aria-describedby="${p}-subject-help ${errId(p + '-subject')}"></select>
        <span class="hint" id="${p}-subject-help">Only subjects offered for the selected class are listed.</span>${errSlot(p + '-subject')}</div>
      <fieldset class="field full fieldset" id="${p}-sections" aria-describedby="${p}-sections-help ${errId(p + '-sections')}">
        <legend>Sections</legend><div class="check-list" id="${p}-sections-list"></div>
        <span class="hint" id="${p}-sections-help">Leave all unchecked to target every section of the class.</span>${errSlot(p + '-sections')}</fieldset>`;
  }
  interface AudienceBinding {
    read(): Audience;
    /** Shows each error next to its field; returns the first invalid control to focus. */
    showErrors(errors: AudienceError[]): HTMLElement | null;
  }
  function bindAudience(root: ParentNode, p: string, a: Audience): AudienceBinding {
    const q = <T extends Element = HTMLElement>(s: string) => $<T>(s, root);
    const cls = q<HTMLSelectElement>(`#${p}-class`), stream = q<HTMLSelectElement>(`#${p}-stream`), subj = q<HTMLSelectElement>(`#${p}-subject`);
    let sectionIds = [...(a.sectionIds || [])];
    const refresh = () => {
      const classId = cls.value, c = Catalog.classById(classId);
      const streams = Catalog.streamsFor(classId);
      const keepStream = streams.some((s) => s.id === stream.value) ? stream.value : (streams.some((s) => s.id === a.streamId) ? a.streamId : '');
      stream.innerHTML = `<option value="">All streams</option>` + streams.map((s) => `<option value="${s.id}" ${s.id === keepStream ? 'selected' : ''}>${s.name}</option>`).join('');
      q(`#${p}-stream-wrap`).hidden = !streams.length;   // Stream is only shown (and only sent) where it applies.
      const offered = Catalog.subjectsFor(DB.subjects, classId, stream.value || null);
      const keepSubj = offered.some((s) => s.id === subj.value) ? subj.value : (offered.some((s) => s.id === a.subjectId) ? a.subjectId : '');
      subj.innerHTML = `<option value="">Select a subject</option>` + offered.map((s) => `<option value="${s.id}" ${s.id === keepSubj ? 'selected' : ''}>${esc(s.name)}</option>`).join('');
      const secs = Catalog.sectionsFor(DB.classes, classId);
      sectionIds = sectionIds.filter((id) => secs.some((s) => s.id === id));
      q(`#${p}-sections-list`).innerHTML = secs.length
        ? secs.map((s) => `<label class="check"><input type="checkbox" value="${s.id}" ${sectionIds.includes(s.id) ? 'checked' : ''} /> Section ${esc(s.section)}</label>`).join('')
        : `<p class="muted" style="margin:0">No sections are configured for ${c ? c.name : 'this class'} yet — the material will reach every section added later.</p>`;
      $$<HTMLInputElement>('input', q(`#${p}-sections-list`)).forEach((i) => (i.onchange = () => { sectionIds = $$<HTMLInputElement>('input:checked', q(`#${p}-sections-list`)).map((x) => x.value); }));
    };
    cls.addEventListener('change', refresh);
    stream.addEventListener('change', refresh);
    refresh();
    return {
      read: () => {
        const streams = Catalog.streamsFor(cls.value);
        return { schoolId: Catalog.SCHOOL.id, academicYearId: q<HTMLSelectElement>(`#${p}-year`).value, classId: cls.value, sectionIds: [...sectionIds],
          streamId: streams.length && stream.value ? stream.value : null, subjectId: subj.value };
      },
      showErrors: (errors) => {
        const ids = { academicYear: `${p}-year`, class: `${p}-class`, stream: `${p}-stream`, subject: `${p}-subject`, sections: `${p}-sections` };
        const map: Partial<Record<AudienceField, string>> = ids;
        Object.values(ids).forEach((id) => setFieldError(root, id, ''));
        errors.forEach((e) => { const id = map[e.field]; if (id) setFieldError(root, id, e.message); });
        const first = errors.map((e) => map[e.field]).find(Boolean);
        return first ? root.querySelector<HTMLElement>(first === `${p}-sections` ? `#${p}-sections input, #${p}-class` : '#' + first) : null;
      },
    };
  }

  /* SCORM package status, shared by Upload, Edit and Preview. */
  type PackageStateInfo = { kind: 'unavailable' | 'ready' | 'invalid'; label: string };
  /** What publishing / package checks need from a material (also used for unsaved edits). */
  type PublishCandidate = Pick<Material, 'type' | 'audience'> & { package?: { status: PackageStatus } };
  function packageState(m: Pick<PublishCandidate, 'type' | 'package'>): PackageStateInfo | null {
    if (m.type !== 'SCORM') return null;
    if (!m.package || m.package.status === 'missing') return { kind: 'unavailable', label: 'Package file unavailable' };
    return m.package.status === 'ready' ? { kind: 'ready', label: 'Ready' } : { kind: 'invalid', label: 'Invalid package' };
  }
  function packageReportHtml(r: PackageReport | null, file: File | null): string {
    if (!r) return '';
    const items = [...r.errors.map((e) => `<li class="err">${esc(e.message)}</li>`), ...r.warnings.map((w) => `<li class="warn">${esc(w)}</li>`)];
    return `<div class="pkg-report ${r.ok ? 'ok' : 'bad'}">
      <strong>${r.ok ? `${icon('check')} Valid ${esc(r.versionLabel)} package` : `${icon('alert')} This package cannot be used`}</strong>
      ${r.ok ? `<small>Launch file: <code>${esc(r.launchPath)}</code> · ${r.scoCount} SCO${r.scoCount === 1 ? '' : 's'} · ${r.fileCount} files${file ? ` · ${esc(file.name)}` : ''}</small>` : ''}
      ${items.length ? `<ul>${items.join('')}</ul>` : ''}</div>`;
  }
  const packageMeta = (r: PackageReport, file: File, id: string | null): PackageMeta => ({ id, fileName: file.name, size: file.size, uploadedAt: new Date().toISOString(), status: r.status,
    version: r.version, versionLabel: r.versionLabel, launchPath: r.launchPath, scoCount: r.scoCount, fileCount: r.fileCount,
    title: r.title, errors: r.errors, warnings: r.warnings });
  const canPublish = (m: PublishCandidate): string => {
    const errs = Catalog.validateAudience(catalogCtx(), m.audience);
    if (errs.length) return errs[0].message;
    if (m.type === 'SCORM' && packageState(m)?.kind !== 'ready') return 'Attach a valid SCORM package before publishing (Edit → Replace package).';
    return '';
  };

  /* ---------- State ---------- */
  interface AppState {
    dashRange: string;
    dashYear: string;
    dashClass: string;
    dashSubject: string;
    users: { tab: UserTabKey; q: string; page: number; per: number; selected: Set<string>; statusFilter: string };
    content: { tab: string; q: string };
    comm: { tab: string };
    reports: { cls: string; subject: string; range: string };
  }
  const state: AppState = {
    dashRange: 'This Month',
    dashYear: DB.academicYear,
    dashClass: 'All Classes',
    dashSubject: 'All Subjects',
    users: { tab: 'students', q: '', page: 1, per: 10, selected: new Set(), statusFilter: 'All' },
    content: { tab: 'All Materials', q: '' },
    comm: { tab: 'Announcements' },
    reports: { cls: 'Class 12', subject: 'Physics', range: 'This Month' },
  };

  /* ==========================================================
     1. DASHBOARD
     ========================================================== */
  function viewDashboard() {
    const s = DB.stats;
    const statCards: Array<[ImgName, string, number, string, string, string]> = [
      ['statStudents', 't-blue', s.students, 'Total Students', '+4.2%', 'users'],
      ['statTeachers', 't-purple', s.teachers, 'Teachers', '+2', 'users'],
      ['statClasses', 't-green', s.classes, 'Classes', '+6', 'academic'],
      ['statMaterials', 't-orange', s.materials, 'Materials', '+38', 'content'],
      ['statAssignments', 't-pink', s.assignments, 'Assignments', '+12', 'learning'],
      ['statQuizzes', 't-teal', s.quizzes, 'Quizzes', '+9', 'learning'],
    ];
    const ranges: Record<string, number> = { 'This Week': 1, 'This Month': 1.25, 'This Year': 1.6 };
    const k = ranges[state.dashRange];
    const active = [1800, 2400, 2700, 3100, 3000, 3600, 4300].map((v) => Math.round(v * k * 0.8));
    const compl = [900, 1300, 1500, 1900, 2100, 2300, 2900].map((v) => Math.round(v * k * 0.8));
    const max = Math.ceil(Math.max(...active) / 1000) * 1000;
    const flow: Array<[ImgName, string, string, string]> = [
      ['navDashboard', 'Dashboard', 'Overview', 'dashboard'],
      ['navUsers', 'Manage Users', 'Students & Teachers', 'users'],
      ['navAcademic', 'Academic Setup', 'Classes, Subjects, Syllabus', 'academic'],
      ['navContent', 'Content Library', 'PDF, Video, SCORM', 'content'],
      ['navLearning', 'Learning & Activities', 'Assignments, Quizzes, Exams', 'learning'],
      ['navReports', 'Reports & Analytics', 'Performance, Completion', 'reports'],
      ['navSettings', 'Settings', 'Roles, Integrations, Backup', 'settings'],
    ];

    return `
    <section class="welcome" aria-labelledby="welcomeTitle">
      <div class="welcome-copy">
        <span class="welcome-eyebrow">ATHENA LEARNING SOLUTIONS</span>
        <h1 id="welcomeTitle">Welcome, School Admin! 👋</h1>
        <p>Manage ${esc(Catalog.SCHOOL.name)} students, staff, learning and reports.</p>
        <span class="welcome-demo">Demo dashboard data</span>
        <select class="select sm welcome-range" id="dashRange" aria-label="Dashboard period">${Object.keys(ranges).map((r) => `<option ${r === state.dashRange ? 'selected' : ''}>${r}</option>`).join('')}</select>
      </div>
      <div class="welcome-mascot-wrap" aria-hidden="true">
        <img class="welcome-mascot" src="assert/branding/als-hedgehog-mascot.png" alt="" />
      </div>
    </section>
    <div class="toolbar" style="border:1px solid var(--border);border-radius:12px;margin-bottom:20px;background:#fff">
      <strong style="margin-right:auto">Dashboard Filters</strong>
      <select class="select sm" id="dashYear">${DB.academicYears.map((y) => `<option ${y.label === state.dashYear ? 'selected' : ''}>${y.label}</option>`).join('')}</select>
      <select class="select sm" id="dashClass">${['All Classes', ...Catalog.CLASSES.map((c) => c.name)].map((c) => `<option ${c === state.dashClass ? 'selected' : ''}>${c}</option>`).join('')}</select>
      <select class="select sm" id="dashStream">${['All Streams', 'Science', 'Commerce', 'Humanities'].map((s) => `<option>${s}</option>`).join('')}</select>
      <select class="select sm" id="dashSubject">${['All Subjects', ...DB.subjects.map((s) => s.name)].map((s) => `<option ${s === state.dashSubject ? 'selected' : ''}>${s}</option>`).join('')}</select>
    </div>
    <div class="mascot-guide">
      <div><strong>Need a hand, Admin?</strong><p>Use the quick actions below to manage users, academic setup, content and reports.</p></div>
      <a class="btn btn-outline" href="#/settings">${icon('settings')}Help & Settings</a>
    </div>

    <div class="stats">
      ${statCards.map(([ic, , n, l, d, link]) => `
        <a class="card stat" href="#/${link}">
          <div class="stat-img">${img(ic, '', l)}</div>
          <div class="num">${fmt(n)}</div><div class="lbl">${l}</div>
          <div class="delta">${d} this month</div>
        </a>`).join('')}
    </div>

    <div class="dash-grid">
      <div class="card card-pad">
        <div class="card-head"><h3>Learning Overview</h3><span class="spacer"></span><span class="muted" style="font-size:12.5px">${state.dashRange}</span></div>
        ${lineChart({
          labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
          max, ticks: 5, format: (v) => (v ? v / 1000 + 'K' : '0'), label: 'Active students and completions per day',
          series: [
            { name: 'Active Students', color: '#2b78f6', data: active, area: true },
            { name: 'Completions', color: '#10b3a3', data: compl },
          ],
        })}
      </div>
      <div class="card card-pad">
        <div class="card-head"><h3>Quick Actions</h3></div>
        <div class="quick">
          <a href="#" data-action="addUser"><span class="qa-img">${img('addUser')}</span>Add User</a>
          <a href="#/academic/create-class"><span class="qa-img">${img('createClass')}</span>Create Class</a>
          <a href="#/content/upload"><span class="qa-img">${img('upload')}</span>Upload Material</a>
          <a href="#/reports"><span class="qa-img">${img('viewReports')}</span>View Reports</a>
        </div>
        <div class="card-head mt-20"><h3>Recent Activity</h3></div>
        <div class="recent-list">
          <div class="row"><span class="tile-ico t-blue">${icon('package')}</span><div class="meta"><strong>Electric Charges – SCORM published</strong><small>Class 12 · Physics</small></div><small class="muted">2h ago</small></div>
          <div class="row"><span class="tile-ico t-green">${icon('userPlus')}</span><div class="meta"><strong>18 students enrolled</strong><small>Class 11 – B</small></div><small class="muted">5h ago</small></div>
          <div class="row"><span class="tile-ico t-pink">${icon('clipboard')}</span><div class="meta"><strong>Unit Test schedule created</strong><small>Class 11 & 12</small></div><small class="muted">1d ago</small></div>
        </div>
      </div>
    </div>

    <div class="card card-pad">
      <div class="card-head"><h3>Admin Flow</h3><span class="spacer"></span><span class="muted" style="font-size:12.5px">Jump to any module</span></div>
      <div class="flow">
        ${flow.map(([ic, t, sub, link], i) => `
          <a class="flow-step" href="#/${link}"><span class="flow-img">${img(ic)}</span><strong>${t}</strong><small>${sub}</small></a>
          ${i < flow.length - 1 ? `<span class="flow-arrow">${icon('arrowRight')}</span>` : ''}`).join('')}
      </div>
    </div>`;
  }
  function bindDashboard() {
    $('#dashRange').onchange = (e) => { state.dashRange = control(e).value; render(); };
    $('#dashYear').onchange = (e) => { state.dashYear = control(e).value; render(); };
    $('#dashClass').onchange = (e) => { state.dashClass = control(e).value; render(); };
    $('#dashStream').onchange = () => { render(); };
    $('#dashSubject').onchange = (e) => { state.dashSubject = control(e).value; render(); };
    const addUser = $('[data-action="addUser"]');
    if (userTabAllowed('students')) addUser.onclick = (e) => { e.preventDefault(); userModal('students'); };
    else lockControl(addUser, AdminAccess.labelsFor(['students']));
  }

  /* ==========================================================
     2. USER MANAGEMENT
     ========================================================== */
  interface UserTab<T extends UserRecord = UserRecord> {
    label: string;
    add: string;
    data(): T[];
    cols: string[];
    row(u: T): string;
  }
  const USER_TABS: Record<UserTabKey, UserTab> = {
    students: { label: 'Students', add: 'Add Student', data: () => DB.students,
      cols: ['Student Name', 'Class', 'Section', 'Email', 'Status'],
      row: (u: Student) => `<td class="name"><div class="cell-user">${avatar(u.name)}${esc(u.name)}</div></td><td>Class ${u.cls}</td><td>${u.section}</td><td>${esc(u.email)}</td>` },
    teachers: { label: 'Teachers', add: 'Add Teacher', data: () => DB.teachers,
      cols: ['Teacher Name', 'Subject', 'Classes', 'Email', 'Status'],
      row: (u: Teacher) => `<td class="name"><div class="cell-user">${avatar(u.name)}${esc(u.name)}</div></td><td>${u.subject}</td><td>${u.classes}</td><td>${esc(u.email)}</td>` },
    admins: { label: 'Admins', add: 'Add Admin', data: () => DB.admins,
      cols: ['Admin Name', 'Role', 'ID', 'Email', 'Status'],
      row: (u: AdminUser) => `<td class="name"><div class="cell-user">${avatar(u.name)}${esc(u.name)}</div></td><td>${u.role}</td><td>${u.id}</td><td>${esc(u.email)}</td>` },
  };
  function filteredUsers() {
    const st = state.users, q = st.q.toLowerCase();
    return USER_TABS[st.tab].data().filter((u) =>
      (st.statusFilter === 'All' || u.status === st.statusFilter) &&
      (!q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q) || u.id.toLowerCase().includes(q)));
  }
  function viewUsers() {
    if (!userTabAllowed(state.users.tab)) { state.users.tab = firstUserTab(); state.users.page = 1; state.users.selected.clear(); }
    const st = state.users, T = USER_TABS[st.tab];
    return `
    ${pageHead('Users', 'Manage students, teachers and administrators.', 'dashboard')}
    <div class="card">
      <div class="toolbar">
        <div class="tabs" role="tablist">${Object.entries(USER_TABS).filter(([k]) => userTabAllowed(k)).map(([k, t]) =>
          `<button role="tab" data-tab="${k}" class="${k === st.tab ? 'active' : ''}">${t.label}</button>`).join('')}</div>
        <span class="spacer"></span>
        <select class="select sm" id="statusFilter">${['All', 'Active', 'Inactive'].map((s) => `<option ${s === st.statusFilter ? 'selected' : ''} value="${s}">${s === 'All' ? 'All Status' : s}</option>`).join('')}</select>
        <label class="search-box">${icon('search')}<input id="userSearch" type="search" placeholder="Search by name, email or ID…" value="${esc(st.q)}" /></label>
        <button class="btn btn-primary" id="addUserBtn">${icon('plus')}${T.add}</button>
      </div>
      <div class="bulk-bar" id="bulkBar"><span id="bulkCount"></span><span class="spacer" style="flex:1"></span>
        <button class="btn btn-outline" id="bulkActivate">Mark Active</button>
        <button class="btn btn-outline" id="bulkDeactivate">Mark Inactive</button>
        <button class="btn btn-outline" id="bulkDelete" style="color:var(--red)">${icon('trash')}Delete</button></div>
      <div class="table-wrap"><table class="tbl stack">
        <thead><tr><th style="width:40px"><input type="checkbox" id="checkAll" aria-label="Select all" /></th>
          ${T.cols.map((c) => `<th>${c}</th>`).join('')}<th>Actions</th></tr></thead>
        <tbody id="userRows"></tbody>
      </table></div>
      <div class="table-foot"><span id="showing"></span><div class="pager" id="pager"></div></div>
    </div>`;
  }
  function renderUserRows() {
    const st = state.users, T = USER_TABS[st.tab];
    const list = filteredUsers();
    const pages = Math.max(1, Math.ceil(list.length / st.per));
    st.page = Math.min(st.page, pages);
    const start = (st.page - 1) * st.per, rows = list.slice(start, start + st.per);
    $('#userRows').innerHTML = rows.length ? rows.map((u) => `
      <tr class="${st.selected.has(u.id) ? 'selected' : ''}">
        <td><input type="checkbox" data-sel="${u.id}" ${st.selected.has(u.id) ? 'checked' : ''} aria-label="Select ${esc(u.name)}" /></td>
        ${T.row(u)}<td>${statusPill(u.status)}</td>
        <td><div class="actions">
          <button class="act" data-view="${u.id}" title="View">${icon('eye')}</button>
          <button class="act" data-edit="${u.id}" title="Edit">${icon('edit')}</button>
          <button class="act del" data-del="${u.id}" title="Delete">${icon('trash')}</button>
        </div></td>
      </tr>`).join('') : `<tr><td colspan="8" class="empty">No ${T.label.toLowerCase()} match your search.</td></tr>`;
    $('#showing').textContent = list.length ? `Showing ${fmt(start + 1)} – ${fmt(start + rows.length)} of ${fmt(list.length)}` : 'No results';
    $('#pager').innerHTML = pager(st.page, pages);
    $<HTMLInputElement>('#checkAll').checked = rows.length > 0 && rows.every((u) => st.selected.has(u.id));
    const n = st.selected.size;
    $('#bulkBar').classList.toggle('show', n > 0);
    $('#bulkCount').textContent = `${n} selected`;
  }
  function bindUsers() {
    const st = state.users;
    renderUserRows();
    $$('[data-tab]').forEach((b) => (b.onclick = () => { st.tab = b.dataset.tab as UserTabKey; st.page = 1; st.selected.clear(); render(); }));
    $('#statusFilter').onchange = (e) => { st.statusFilter = control(e).value; st.page = 1; renderUserRows(); };
    $('#userSearch').oninput = (e) => { st.q = control(e).value; st.page = 1; renderUserRows(); };
    $('#addUserBtn').onclick = () => userModal(st.tab);
    $('#pager').onclick = (e) => { const b = closest<HTMLButtonElement>(e, '[data-page]'); if (b && !b.disabled) { st.page = Number(b.dataset.page); renderUserRows(); } };
    $('#checkAll').onchange = (e) => {
      $$('[data-sel]').forEach((c) => (control(e).checked ? st.selected.add(c.dataset.sel as string) : st.selected.delete(c.dataset.sel as string)));
      renderUserRows();
    };
    const list = () => USER_TABS[st.tab].data();
    // Row buttons carry the id of a rendered record, so the lookup always succeeds.
    const find = (id: string | undefined) => list().find((u) => u.id === id) as UserRecord;
    $('#userRows').onclick = (e) => {
      const t = closest<HTMLButtonElement | HTMLInputElement>(e, 'button, input'); if (!t) return;
      if (t.dataset.sel) { (t as HTMLInputElement).checked ? st.selected.add(t.dataset.sel) : st.selected.delete(t.dataset.sel); renderUserRows(); }
      else if (t.dataset.view) viewUserModal(find(t.dataset.view));
      else if (t.dataset.edit) userModal(st.tab, find(t.dataset.edit));
      else if (t.dataset.del) {
        const u = find(t.dataset.del);
        confirmDialog('Delete user', `Are you sure you want to delete <strong>${esc(u.name)}</strong>? This cannot be undone.`, () => {
          const arr = list(); arr.splice(arr.indexOf(u), 1); st.selected.delete(u.id);
          renderUserRows(); toast(`${u.name} deleted`);
        });
      }
    };
    const bulkStatus = (s: RecordStatus) => { list().forEach((u) => st.selected.has(u.id) && (u.status = s)); toast(`${st.selected.size} users marked ${s}`); st.selected.clear(); renderUserRows(); };
    $('#bulkActivate').onclick = () => bulkStatus('Active');
    $('#bulkDeactivate').onclick = () => bulkStatus('Inactive');
    $('#bulkDelete').onclick = () => confirmDialog('Delete selected users', `Delete <strong>${st.selected.size}</strong> selected users?`, () => {
      const arr = list(); const n = st.selected.size;
      for (let i = arr.length - 1; i >= 0; i--) if (st.selected.has(arr[i].id)) arr.splice(i, 1);
      st.selected.clear(); renderUserRows(); toast(`${n} users deleted`);
    });
  }
  function viewUserModal(u: UserRecord): void {
    const rows = Object.entries(u).filter(([k]) => k !== 'name').map(([k, v]: [string, unknown]) =>
      `<div class="toggle-row"><div class="meta"><small>${k === 'cls' ? 'Class' : k[0].toUpperCase() + k.slice(1)}</small><strong>${k === 'status' ? statusPill(String(v)) : esc(k === 'cls' ? 'Class ' + v : v)}</strong></div></div>`).join('');
    openModal({ title: u.name, body: `<div style="display:flex;align-items:center;gap:14px;margin-bottom:8px">${avatar(u.name, true)}<div><h3>${esc(u.name)}</h3><small class="muted">${u.id}</small></div></div>${rows}`,
      foot: '<button class="btn btn-outline" data-close>Close</button>' });
  }
  function userModal(tab: UserTabKey, u?: UserRecord): void {
    const isEdit = !!u, T = USER_TABS[tab];
    let fields = `
      <div class="field"><label>Full Name <span class="req">*</span></label><input class="input" name="name" required value="${esc(u?.name || '')}" /></div>
      <div class="field"><label>Email <span class="req">*</span></label><input class="input" type="email" name="email" required value="${esc(u?.email || '')}" /></div>`;
    // The record being edited always belongs to the tab it was opened from.
    const stu = u as Student | undefined, tch = u as Teacher | undefined, adm = u as AdminUser | undefined;
    if (tab === 'students') fields += `
      <div class="field"><label>Class <span class="req">*</span></label><select class="select" name="cls">${classOpts(stu ? 'Class ' + stu.cls : 'Class 12')}</select></div>
      <div class="field"><label>Section <span class="req">*</span></label><select class="select" name="section">${DB.sections.map((s) => `<option ${stu?.section === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>`;
    if (tab === 'teachers') fields += `
      <div class="field"><label>Subject</label><select class="select" name="subject">${subjOpts(tch?.subject)}</select></div>
      <div class="field"><label>Classes</label><input class="input" name="classes" placeholder="e.g. Class 11, 12" value="${esc(tch?.classes || '')}" /></div>`;
    if (tab === 'admins') fields += `
      <div class="field full"><label>Role</label><select class="select" name="role">${['School Admin', 'Academic Coordinator', 'Content Manager', 'Exam Controller', 'Teacher'].map((r) => `<option ${adm?.role === r ? 'selected' : ''}>${r}</option>`).join('')}</select></div>`;
    fields += `<div class="field full"><label>Status</label><select class="select" name="status">${['Active', 'Inactive'].map((s) => `<option ${u?.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>`;
    openModal({
      title: u ? `Edit ${u.name}` : T.add,
      body: `<form id="userForm" class="form-grid" novalidate>${fields}</form>`,
      foot: `<button class="btn btn-outline" data-close>Cancel</button><button class="btn btn-primary" form="userForm" type="submit">${icon('check')}${isEdit ? 'Save Changes' : T.add}</button>`,
      onMount: (r) => {
        $<HTMLFormElement>('#userForm', r).onsubmit = (e) => {
          e.preventDefault();
          const d = formValues(e.target as HTMLFormElement);
          if (!d.name.trim() || !/^\S+@\S+\.\S+$/.test(d.email)) { toast('Please enter a valid name and email', true); return; }
          // Same fields as the form, with the class stored as a number ("Class 12" -> 12).
          const rec: Record<string, string | number> = { ...d };
          if (d.cls) rec.cls = +d.cls.replace('Class ', '');
          if (u) Object.assign(u, rec);
          else {
            const arr = T.data(), prefix = { students: 'STU', teachers: 'TCH', admins: 'ADM' }[tab];
            arr.unshift({ id: prefix + (Date.now() % 100000), ...rec } as unknown as UserRecord);
          }
          closeModal();
          toast(isEdit ? 'Changes saved' : `${d.name} added`);
          if (currentRoute() === 'users') { state.users.tab = tab; render(); }
        };
      },
    });
  }

  /* ==========================================================
     3. ACADEMIC SETUP
     ========================================================== */
  interface AcademicCard { key: string; ic: string; img: ImgName; c: string; t: string; s: string; count?: () => number }
  const ACADEMIC: AcademicCard[] = [
    { key: 'year', ic: 'calendar', img: 'acYear', c: 't-purple', t: 'Academic Year', s: `(${DB.academicYear})` },
    { key: 'classes', ic: 'layers', img: 'acClasses', c: 't-blue', t: 'Classes', s: `(${Catalog.CLASSES[0].name} – ${Catalog.CLASSES[Catalog.CLASSES.length - 1].grade})`, count: () => DB.classes.length },
    { key: 'subjects', ic: 'book', img: 'acSubjects', c: 't-orange', t: 'Subjects', s: '(Physics, Chemistry…)', count: () => DB.subjects.length },
    { key: 'sections', ic: 'sitemap', img: 'acSections', c: 't-blue', t: 'Sections', s: '(A, B, C…)', count: () => DB.sections.length },
    { key: 'syllabus', ic: 'syllabus', img: 'acSyllabus', c: 't-blue', t: 'Syllabus', s: '(Chapter & Units)' },
  ];
  function viewAcademic() {
    return `${pageHead('Academic Setup', 'Configure academic year, classes, subjects, sections and syllabus.', 'dashboard',
      `<a class="btn btn-primary" href="#/academic/create-class">${icon('plus')}Create Class</a>`)}
    <div class="feature-grid">${ACADEMIC.map((a) => `
      <div class="card feature" data-ac="${a.key}" tabindex="0" role="button">
        ${a.count ? `<span class="count">${a.count()}</span>` : ''}
        ${a.img ? `<div class="feature-img">${img(a.img, '', a.t)}</div>` : `<div class="tile-ico ${a.c}">${icon(a.ic)}</div>`}<h3>${a.t}</h3><p>${a.s}</p>
      </div>`).join('')}</div>`;
  }
  function bindAcademic() {
    $$('[data-ac]').forEach((el) => {
      const open = () => {
        const k = el.dataset.ac as string;
        if (k === 'classes') return go('academic/classes');
        academicModal(k);
      };
      el.onclick = open; el.onkeydown = (e) => e.key === 'Enter' && open();
    });
  }
  function academicModal(k: string): void {
    const list = (items: string[], adder?: string) => `<div class="recent-list">${items.map((i) => `<div class="row">${i}</div>`).join('')}</div>${adder || ''}`;
    if (k === 'year') {
      openModal({ title: 'Academic Year', body: `<div class="form-grid">
        <div class="field full"><label>Current Academic Year</label><select class="select" id="ay">${['2025 – 2026', '2026 – 2027', '2027 – 2028'].map((y) => `<option ${y === DB.academicYear ? 'selected' : ''}>${y}</option>`).join('')}</select></div>
        <div class="field"><label>Start Date</label><input class="input" type="date" value="2026-06-01" /></div>
        <div class="field"><label>End Date</label><input class="input" type="date" value="2027-04-30" /></div></div>`,
        foot: `<button class="btn btn-outline" data-close>Cancel</button><button class="btn btn-primary" id="saveAy">Save</button>`,
        onMount: (r) => ($('#saveAy', r).onclick = () => { DB.academicYear = $<HTMLSelectElement>('#ay', r).value; ACADEMIC[0].s = `(${DB.academicYear})`; closeModal(); render(); toast('Academic year updated'); }) });
    } else if (k === 'subjects' || k === 'sections') {
      const subjects = k === 'subjects';
      const arr: Array<Subject | string> = subjects ? DB.subjects : DB.sections;
      const title = subjects ? 'Subjects' : 'Sections';
      const nameOf = (s: Subject | string) => (typeof s === 'string' ? s : s.name);
      const scope = (s: Subject) => {
        const streams = s.streamIds ? s.streamIds.map((id) => Catalog.streamById(id)?.name).join(', ') : 'all streams';
        return `Class ${s.minGrade}–${s.maxGrade}${s.maxGrade >= 11 ? ` · ${streams} (Class 11–12)` : ''}`;
      };
      const inUse = (s: Subject | string) => (subjects && typeof s !== 'string' ? DB.materials.filter((m) => m.audience?.subjectId === s.id).length : 0);
      const draw = (r: HTMLElement) => {
        $('.modal-body', r).innerHTML = list(arr.map((s, i) => `<span class="tile-ico t-blue" style="width:34px;height:34px">${icon(subjects ? 'book' : 'sitemap')}</span><div class="meta"><strong>${esc(nameOf(s))}</strong>${typeof s !== 'string' ? `<small>${scope(s)}</small>` : ''}</div><button class="act btn-ghost icon-btn" data-rm="${i}" title="Remove ${esc(nameOf(s))}" aria-label="Remove ${esc(nameOf(s))}">${icon('trash')}</button>`),
          `<form id="addItem" style="display:flex;gap:10px;margin-top:14px"><label class="sr-only" for="addItemInput">New ${title.toLowerCase().slice(0, -1)}</label><input class="input" id="addItemInput" name="v" placeholder="Add ${title.toLowerCase().slice(0, -1)}…" required /><button class="btn btn-primary">${icon('plus')}Add</button></form>`);
        $$('[data-rm]', r).forEach((b) => (b.onclick = () => {
          const s = arr[Number(b.dataset.rm)], n = inUse(s);
          if (n) return toast(`${nameOf(s)} is used by ${n} material(s). Retarget them before removing it.`, true);
          arr.splice(Number(b.dataset.rm), 1); draw(r); render();
        }));
        $<HTMLFormElement>('#addItem', r).onsubmit = (e) => {
          e.preventDefault(); const v = field(e.target as HTMLFormElement, 'v').value.trim(); if (!v) return;
          if (arr.some((s) => nameOf(s).toLowerCase() === v.toLowerCase())) return toast(`${v} already exists`, true);
          arr.push(subjects ? Catalog.makeSubject(v) : v); draw(r); render(); toast(`${v} added`); $('#addItem input', r).focus();
        };
      };
      openModal({ title, body: '', foot: '<button class="btn btn-primary" data-close>Done</button>', onMount: draw });
    } else if (k === 'syllabus') {
      const units = ['Electric Charges & Fields', 'Electrostatic Potential', 'Current Electricity', 'Moving Charges & Magnetism', 'Electromagnetic Induction'];
      openModal({ title: 'Syllabus — Class 12 Physics', body: `<div style="display:flex;gap:10px;margin-bottom:12px"><select class="select">${classOpts('Class 12')}</select><select class="select">${subjOpts('Physics')}</select></div>` +
        list(units.map((u, i) => `<span class="tile-ico t-blue" style="width:34px;height:34px;font-weight:800">${i + 1}</span><div class="meta"><strong>Unit ${i + 1}: ${u}</strong><small>${3 + (i % 3)} chapters · ${8 + i * 2} materials</small></div>${statusPill(i < 3 ? 'Published' : 'Draft')}`)),
        foot: '<button class="btn btn-outline" data-close>Close</button><button class="btn btn-primary" data-close>Save Syllabus</button>', wide: true });
    }
  }

  function viewClasses() {
    return `<div class="crumbs">${crumb([['Academic Setup', 'academic'], ['Classes']])}</div>
    ${pageHead('Classes', `${DB.classes.length} classes configured for ${DB.academicYear}.`, 'academic',
      `<a class="btn btn-primary" href="#/academic/create-class">${icon('plus')}Create Class</a>`)}
    <div class="card"><div class="table-wrap"><table class="tbl stack">
      <thead><tr><th>Class</th><th>Section</th><th>Class Teacher</th><th>Subjects</th><th>Students</th><th>Actions</th></tr></thead>
      <tbody>${Catalog.CLASSES.map((g) => {
        const rows = DB.classes.filter((c) => c.classId === g.id);
        if (!rows.length) return `<tr class="empty-class"><td class="name">${g.name}</td><td colspan="4" class="muted">No sections configured yet</td>
          <td><div class="actions"><a class="btn btn-outline btn-sm" href="#/academic/create-class?cls=${g.grade}">${icon('plus')}Add section</a></div></td></tr>`;
        return rows.map((c) => { const i = DB.classes.indexOf(c); return `<tr>
        <td class="name">${c.name}</td><td>${c.section}</td><td>${esc(c.teacher)}</td>
        <td>${c.subjects.slice(0, 3).map((s) => `<span class="chip" style="margin-right:4px;padding:3px 9px">${esc(s)}</span>`).join('')}${c.subjects.length > 3 ? `<span class="muted">+${c.subjects.length - 3}</span>` : ''}</td>
        <td>${c.students}</td>
        <td><div class="actions"><button class="act del" data-delclass="${i}" title="Delete" aria-label="Delete ${c.name} – ${c.section}">${icon('trash')}</button></div></td></tr>`; }).join('');
      }).join('')}
      </tbody></table></div></div>`;
  }
  function bindClasses() {
    $$('[data-delclass]').forEach((b) => (b.onclick = () => {
      const c = DB.classes[Number(b.dataset.delclass)];
      const used = DB.materials.filter((m) => m.audience?.sectionIds?.includes(c.id)).length;
      if (used) return toast(`${c.name} – ${c.section} is targeted by ${used} material(s). Retarget them before deleting the section.`, true);
      confirmDialog('Delete class', `Delete <strong>${c.name} – ${c.section}</strong>?`, () => { DB.classes.splice(Number(b.dataset.delclass), 1); render(); toast('Class deleted'); });
    }));
  }

  /* 4. Create / Manage Class */
  function viewCreateClass() {
    return `<div class="crumbs">${crumb([['Academic Setup', 'academic'], ['Classes', 'academic/classes'], ['Create Class']])}</div>
    ${pageHead('Create Class', 'Set up a new class with its section, class teacher and subjects.', 'academic/classes')}
    <div class="split">
      <form class="card card-pad" id="classForm" novalidate>
        <div class="form-grid">
          <div class="field"><label for="cc-class">Class Name <span class="req" aria-hidden="true">*</span></label><select class="select" id="cc-class" name="cls">${classOpts(`Class ${routeParams().get('cls') || 12}`)}</select></div>
          <div class="field"><label for="cc-section">Section <span class="req" aria-hidden="true">*</span></label><select class="select" id="cc-section" name="section">${DB.sections.map((s) => `<option>${esc(s)}</option>`).join('')}</select></div>
          <div class="field full"><label for="cc-teacher">Class Teacher</label><select class="select" id="cc-teacher" name="teacher">${DB.teacherNames.map((t) => `<option>${t}</option>`).join('')}</select></div>
          <div class="field full"><span class="label" id="cc-subjects-label">Subjects</span>
            <div class="chips-input" id="chips" role="group" aria-labelledby="cc-subjects-label" aria-describedby="cc-subjects-help"></div>
            <span class="hint" id="cc-subjects-help">Subjects offered for the selected class. Pick from the dropdown; click × to remove.</span></div>
          <div class="field"><label for="cc-room">Room No.</label><input class="input" id="cc-room" name="room" placeholder="e.g. B-204" /></div>
          <div class="field"><label for="cc-max">Max Students</label><input class="input" type="number" id="cc-max" name="max" value="40" min="1" /></div>
        </div>
        <div class="form-actions">
          <a class="btn btn-outline" href="#/academic/classes">Cancel</a>
          <button class="btn btn-primary" type="submit">${icon('check')}Create Class</button>
        </div>
      </form>
      <div class="card card-pad preview-card">
        <small class="muted">PREVIEW</small>
        <h3 id="pvTitle" style="margin:6px 0 14px"></h3>
        <div class="kv"><span class="muted">Class Teacher</span><strong id="pvTeacher"></strong></div>
        <div class="kv"><span class="muted">Room</span><strong id="pvRoom"></strong></div>
        <div class="kv"><span class="muted">Capacity</span><strong id="pvMax"></strong></div>
        <div style="margin-top:14px" class="muted">Subjects</div>
        <div id="pvSubjects" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px"></div>
      </div>
    </div>`;
  }
  function bindCreateClass() {
    const form = $<HTMLFormElement>('#classForm');
    const clsSelect = field<HTMLSelectElement>(form, 'cls');
    const offered = () => Catalog.subjectsFor(DB.subjects, Catalog.classIdFromName(clsSelect.value), null).map((s) => s.name);
    let subjects = offered().slice(0, 3);
    clsSelect.addEventListener('change', () => { const o = offered(); subjects = subjects.filter((s) => o.includes(s)); if (!subjects.length) subjects = o.slice(0, 3); drawChips(); });
    const drawChips = () => {
      const remaining = offered().filter((s) => !subjects.includes(s));
      $('#chips').innerHTML = subjects.map((s) => `<span class="chip">${s}<button type="button" data-rm="${s}" aria-label="Remove ${s}">${icon('x')}</button></span>`).join('') +
        (remaining.length ? `<select id="addSubj" aria-label="Add subject"><option value="">+ Add subject</option>${remaining.map((s) => `<option>${s}</option>`).join('')}</select>` : '');
      $$('[data-rm]', $('#chips')).forEach((b) => (b.onclick = () => { subjects = subjects.filter((x) => x !== b.dataset.rm); drawChips(); }));
      const sel = $maybe<HTMLSelectElement>('#addSubj'); if (sel) sel.onchange = () => { if (sel.value) { subjects.push(sel.value); drawChips(); } };
      preview();
    };
    const preview = () => {
      const d = formValues(form);
      $('#pvTitle').textContent = `${d.cls} – ${d.section}`;
      $('#pvTeacher').textContent = d.teacher;
      $('#pvRoom').textContent = d.room || '—';
      $('#pvMax').textContent = (d.max || 0) + ' students';
      $('#pvSubjects').innerHTML = subjects.length ? subjects.map((s) => `<span class="chip">${s}</span>`).join('') : '<span class="muted">None selected</span>';
    };
    form.oninput = preview;
    drawChips();
    form.onsubmit = (e) => {
      e.preventDefault();
      const d = formValues(form);
      if (!subjects.length) return toast('Add at least one subject', true);
      if (DB.classes.some((c) => c.name === d.cls && c.section === d.section)) return toast(`${d.cls} – ${d.section} already exists`, true);
      DB.classes.push(...Catalog.migrateClassRows([{ name: d.cls, section: d.section, teacher: d.teacher, subjects: [...subjects], students: 0 }]));
      toast(`${d.cls} – ${d.section} created`);
      go('academic/classes');
    };
  }

  /* ==========================================================
     5. CONTENT LIBRARY
     ========================================================== */
  const CONTENT_TABS = ['All Materials', 'Video', 'PDF', 'Document', 'SCORM'];
  function viewContent() {
    const st = state.content;
    return `${pageHead('Content Library', 'Upload and manage videos, PDFs, documents and SCORM packages.', 'dashboard',
      `<a class="btn btn-primary" href="#/content/upload">${icon('plus')}Upload Material</a>
       <a class="btn btn-outline" href="#/content/approvals">${icon('clipboard')}Approvals</a>
       <button class="btn btn-outline" id="bulkUpload">${icon('upload')}Bulk Upload</button>`)}
    <div class="card">
      <div class="toolbar" style="padding-bottom:0;border:0">
        <div class="line-tabs" style="flex:1">${CONTENT_TABS.map((t) => {
          const n = t === 'All Materials' ? DB.materials.length : DB.materials.filter((m) => m.type === t).length;
          return `<button data-ctab="${t}" class="${t === st.tab ? 'active' : ''}">${t}<span class="count">${n}</span></button>`;
        }).join('')}</div>
        <label class="search-box">${icon('search')}<input id="contentSearch" type="search" placeholder="Search materials…" value="${esc(st.q)}" /></label>
      </div>
      <div class="table-wrap"><table class="tbl stack content-tbl">
        <thead><tr><th style="width:40px"><input type="checkbox" class="img-check" aria-label="Select all" id="cAll" /></th><th>Title</th><th>Type</th><th>Class</th><th>Subject</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody id="contentRows"></tbody></table></div>
    </div>`;
  }
  function renderContentRows() {
    const st = state.content, q = st.q.toLowerCase();
    const rows = DB.materials.filter((m) => { const d = describe(m); return (st.tab === 'All Materials' || m.type === st.tab) && (!q || (m.title + d.subject + d.cls + d.detail).toLowerCase().includes(q)); });
    $('#contentRows').innerHTML = rows.length ? rows.map((m) => {
      const i = DB.materials.indexOf(m), d = describe(m);
      return `<tr><td><input type="checkbox" class="img-check" aria-label="Select ${esc(m.title)}" /></td>
        <td class="name">${esc(m.title)}</td><td>${typeChip(m.type)}</td><td>${d.cls}<small class="aud-detail">${esc(d.detail)}</small></td><td>${esc(d.subject)}</td><td>${contentStatus(m.status)}</td>
        <td><div class="actions">
          <button class="act img-act" data-mview="${i}" title="Preview" aria-label="Preview">${img('clView')}</button>
          <button class="act img-act" data-medit="${i}" title="Edit" aria-label="Edit">${img('clEdit')}</button>
          <button class="act img-act" data-mmore="${i}" title="More actions" aria-label="More actions">${img('clMore')}</button></div></td></tr>`;
    }).join('') : '<tr><td colspan="7" class="empty">No materials found.</td></tr>';
  }
  function bindContent() {
    const st = state.content;
    renderContentRows();
    $$('[data-ctab]').forEach((b) => (b.onclick = () => { st.tab = b.dataset.ctab as string; render(); }));
    $('#contentSearch').oninput = (e) => { st.q = control(e).value; renderContentRows(); };
    $('#cAll').onchange = (e) => $$<HTMLInputElement>('#contentRows input[type=checkbox]').forEach((c) => (c.checked = control(e).checked));
    $('#bulkUpload').onclick = () => openModal({
      title: 'Bulk Upload', body: `<label class="dropzone" style="display:block"><input type="file" multiple hidden id="bulkFiles" />
        <div class="tile-ico t-blue">${icon('cloudUp')}</div><strong>Drop files here or click to browse</strong><small>PDF, MP4, DOCX, ZIP (SCORM) · up to 500 MB each</small></label><div id="bulkList"></div>`,
      foot: '<button class="btn btn-outline" data-close>Cancel</button><button class="btn btn-primary" id="bulkGo" disabled>Upload</button>',
      onMount: (r) => {
        let files: File[] = [];
        $('#bulkFiles', r).onchange = (e) => {
          files = [...(control(e).files as FileList)];
          $('#bulkList', r).innerHTML = files.map((f) => `<div class="file-row">${icon('file')}<div class="meta"><strong>${esc(f.name)}</strong><small>${(f.size / 1048576).toFixed(1)} MB</small></div></div>`).join('');
          $<HTMLButtonElement>('#bulkGo', r).disabled = !files.length;
        };
        $('#bulkGo', r).onclick = async () => {
          $<HTMLButtonElement>('#bulkGo', r).disabled = true;
          let invalid = 0;
          for (const f of files) {
            const ext = (f.name.split('.').pop() as string).toLowerCase();
            const type: MaterialType = ext === 'pdf' ? 'PDF' : ['mp4', 'mov', 'webm'].includes(ext) ? 'Video' : ext === 'zip' ? 'SCORM' : 'Document';
            const m: Material = { id: uid('mat'), title: f.name.replace(/\.[^.]+$/, ''), type, status: 'Draft',
              audience: { schoolId: Catalog.SCHOOL.id, academicYearId: Catalog.yearIdFromLabel(DB.academicYear), classId: 'class-12', sectionIds: [], streamId: null, subjectId: Catalog.subjectIdFor('Physics') } };
            if (type === 'SCORM') {
              const rep = await Scorm.inspectPackage(await f.arrayBuffer());
              const pid = uid('pkg');
              if (rep.ok) await Store.putPackage(pid, f); else invalid++;
              m.package = packageMeta(rep, f, rep.ok ? pid : null);
              m.tracking = { trackCompletion: DB.scormSettings.trackCompletion, syncScore: DB.scormSettings.syncScore };
            }
            DB.materials.unshift(m);
          }
          closeModal(); render();
          toast(`${files.length} file(s) uploaded as Draft${invalid ? ` · ${invalid} SCORM package(s) failed validation — open Preview for details` : ''}`, !!invalid);
        };
      },
    });
    $('#contentRows').onclick = (e) => {
      const b = closest(e, 'button'); if (!b) return;
      if (b.dataset.mview) {
        previewModal(DB.materials[Number(b.dataset.mview)]);
      } else if (b.dataset.medit) {
        materialModal(DB.materials[Number(b.dataset.medit)]);
      } else if (b.dataset.mmore) {
        e.stopPropagation();
        const i = Number(b.dataset.mmore), m = DB.materials[i];
        const pub = m.status === 'Published';
        popMenu(b, [
          { icon: pub ? 'archive' : 'check', label: pub ? 'Unpublish (Draft)' : 'Publish', run: () => {
            if (!pub) { const why = canPublish(m); if (why) return toast(why, true); }
            m.status = pub ? 'Draft' : 'Published'; persist(); renderContentRows(); toast(`${m.title} → ${m.status}`);
          } },
          { icon: 'trash', label: 'Delete', danger: true, run: () => confirmDialog('Delete material', `Delete <strong>${esc(m.title)}</strong>?`, () => {
            if (m.package?.id) Store.deletePackage(m.package.id).catch(() => {});
            DB.materials.splice(i, 1); render(); toast('Material deleted');
          }) },
        ]);
      }
    };
  }

  /* ---------- Material preview (metadata + SCORM package status + staff test launch) ---------- */
  const kv = (label: string, value: string | number) => `<div class="toggle-row"><div class="meta"><small>${label}</small><strong>${value}</strong></div></div>`;
  function previewModal(m: Material): void {
    const d = describe(m), ps = packageState(m), p = m.package;
    let pkg = '';
    if (ps) {
      const reason = ps.kind === 'ready' ? '' : ps.kind === 'unavailable'
        ? 'This record has no package file attached (demo or legacy data). To make it playable, choose <strong>Attach package</strong> (or Edit → Replace package) and upload a SCORM 1.2 or SCORM 2004 .zip. The record, its audience and its status are kept.'
        : 'The attached file failed validation, so it cannot be launched. Fix the issues below and use <strong>Replace package</strong> to upload a corrected .zip.';
      pkg = `<section class="pkg-section" aria-labelledby="pkgHead">
        <h4 id="pkgHead">SCORM package <span class="pkg-pill ${ps.kind}">${ps.label}</span></h4>
        ${p ? `<dl class="pkg-dl"><dt>Detected version</dt><dd>${esc(p.versionLabel || 'Not detected')}</dd>
          <dt>Launch file</dt><dd>${p.launchPath ? `<code>${esc(p.launchPath)}</code>` : '—'}</dd>
          <dt>File</dt><dd>${esc(p.fileName)} · ${(p.size / 1048576).toFixed(2)} MB</dd>
          <dt>Validated</dt><dd>${new Date(p.uploadedAt).toLocaleString('en-IN')}</dd></dl>` : ''}
        ${p && (p.errors.length || p.warnings.length) ? `<ul class="pkg-issues">${p.errors.map((e) => `<li class="err">${esc(e.message)}</li>`).join('')}${p.warnings.map((w) => `<li class="warn">${esc(w)}</li>`).join('')}</ul>` : ''}
        ${reason ? `<p class="pkg-reason" id="launchReason">${reason}</p>` : ''}
        ${m.tracking ? `<p class="muted" style="margin:8px 0 0;font-size:12.5px">Tracking: completion ${m.tracking.trackCompletion ? 'on' : 'off'} · score sync ${m.tracking.syncScore ? 'on' : 'off'}</p>` : ''}
      </section>`;
    }
    openModal({
      title: m.title, wide: !!ps,
      body: `<div style="display:flex;gap:14px;align-items:center;margin-bottom:10px">${typeChip(m.type)}${contentStatus(m.status)}</div>
        ${kv('Class', `${d.cls} <span class="muted" style="font-weight:500">· ${esc(d.detail)}</span>`)}${kv('Subject', esc(d.subject))}${kv('Views', fmt(120 + m.title.length * 23))}
        ${kv('Content rights', 'Owner: Learning Universe School · Licence: School use · Downloads permitted only by published status')}
        ${kv('Version history', 'v1 — Demo initial upload · Replace or roll back from Edit Material')}${pkg}`,
      foot: `<button class="btn btn-outline" data-close>Close</button>${ps && ps.kind !== 'ready' ? `<button class="btn btn-outline" id="attachPkg">${icon('upload')}${ps.kind === 'unavailable' ? 'Attach package' : 'Replace package'}</button>` : ''}
        ${ps ? `<button class="btn btn-primary" id="launchBtn" ${ps.kind === 'ready' ? '' : 'disabled aria-describedby="launchReason"'}>${icon('play')}Launch Preview</button>` : ''}`,
      onMount: (r) => {
        const a = $maybe('#attachPkg', r); if (a) a.onclick = () => materialModal(m, true);
        const l = $maybe('#launchBtn', r); if (l) l.onclick = () => launchPreview(m);
      },
    });
  }

  // Preview runs in scorm-player.html on the configured player origin. Only postMessage crosses the boundary.
  const PLAYER_ORIGIN = (window.LU_CONFIG && window.LU_CONFIG.scormPlayerOrigin) || location.origin;
  interface PreviewAttempt {
    id: string;
    materialId: string;
    startedBy: string;
    startedAt: string;
    endedAt?: string;
    tracking: Tracking | null;
    calls: number;
  }
  const previewAttempts: PreviewAttempt[] = [];   // staff test attempts: in memory only, never stored with student records
  async function launchPreview(m: Material): Promise<void> {
    const blob = m.package?.id ? await Store.getPackage(m.package.id).catch(() => null) : null;
    if (!blob) {
      if (m.package) m.package = { ...m.package, status: 'missing' };   // keep the metadata, disable launch
      persist(); renderContentRows();
      toast('Package file unavailable in this browser. Attach the .zip again to preview it.', true);
      return previewModal(m);
    }
    const attempt: PreviewAttempt = { id: uid('preview'), materialId: m.id, startedBy: 'Admin', startedAt: new Date().toISOString(), tracking: null, calls: 0 };
    previewAttempts.push(attempt);
    const isolated = PLAYER_ORIGIN !== location.origin;
    const src = new URL('scorm-player.html', PLAYER_ORIGIN + '/');
    src.searchParams.set('admin', location.origin);
    let onMsg: ((e: MessageEvent<PlayerToAdminMessage | null>) => Promise<void>) | null = null;
    openModal({
      title: `Preview — ${m.title}`, wide: 'xl',
      body: `<div class="preview-note" role="note"><strong>Staff test attempt</strong> · learner “Preview, Staff” · credit: no-credit.
          Nothing from this preview is written to student grades, completion, attempt history or enrollment.
          ${isolated ? '' : '<br/><span class="warn-text">Isolation: the player is running on the Admin origin (development fallback). Set <code>scormPlayerOrigin</code> in js/config.js to a separate origin for production.</span>'}</div>
        <div class="preview-grid">
          <iframe id="playerFrame" title="SCORM package preview: ${esc(m.title)}" src="${esc(src.href)}"
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-modals" allow="fullscreen; autoplay" referrerpolicy="no-referrer"></iframe>
          <aside class="preview-track" aria-labelledby="trkHead"><h4 id="trkHead">Preview tracking</h4>
            <dl class="pkg-dl" id="trk"><dt>Status</dt><dd id="trkState">Loading player…</dd><dt>Completion</dt><dd id="trkCompletion">—</dd>
              <dt>Success</dt><dd id="trkSuccess">—</dd><dt>Score</dt><dd id="trkScore">—</dd></dl>
            <p class="muted" id="trkWould" style="font-size:12px"></p>
            <h4>Runtime calls</h4><ol class="trk-log" id="trkLog" aria-live="off"></ol></aside>
        </div>`,
      foot: `<span class="muted" style="margin-right:auto;font-size:12.5px">${esc(m.package?.versionLabel)} · ${esc(m.package?.launchPath)}</span><button class="btn btn-primary" data-close>End preview</button>`,
      onMount: (r) => {
        const frame = $<HTMLIFrameElement>('#playerFrame', r);
        const setText = (id: string, t: string) => { const el = $maybe('#' + id, r); if (el) el.textContent = t; };
        onMsg = async (e) => {
          if (e.origin !== new URL(PLAYER_ORIGIN).origin || e.source !== frame.contentWindow) return;
          const d = (e.data || {}) as PlayerToAdminMessage;
          if (d.type === 'lu-player-ready') {
            setText('trkState', 'Sending package…');
            const buf = await blob.arrayBuffer();
            const load: AdminToPlayerMessage = { type: 'lu-preview-load', attemptId: attempt.id, zip: buf };
            frame.contentWindow?.postMessage(load, PLAYER_ORIGIN, [buf]);
          } else if (d.attemptId !== attempt.id) {
            return;
          } else if (d.type === 'lu-preview-started') setText('trkState', 'Running');
          else if (d.type === 'lu-preview-error') { setText('trkState', 'Error: ' + d.message); toast(d.message, true); }
          else if (d.type === 'lu-runtime') {
            attempt.calls++; attempt.tracking = d.tracking;
            if (d.call === 'Terminate') setText('trkState', 'Finished (Terminate/LMSFinish called)');
            const t = d.tracking;
            setText('trkCompletion', t.completion); setText('trkSuccess', t.success);
            setText('trkScore', t.score.percent === null ? `No score (${t.score.note})` : `${t.score.percent}% · ${t.score.note}`);
            const would = Scorm.gradebookUpdate(t, m.tracking || DB.scormSettings);
            setText('trkWould', `A learner attempt with these settings would record: completion ${would.completion ?? 'not tracked'}, ` +
              `result ${would.success ?? 'not tracked'}, gradebook score ${would.scorePercent === null ? 'none' : would.scorePercent + '%'}. (Not recorded — staff preview.)`);
            const li = document.createElement('li');
            li.textContent = d.element ? `${d.call} ${d.element} = ${d.value}` : d.call;
            const log = $maybe('#trkLog', r); if (log) { log.appendChild(li); log.scrollTop = log.scrollHeight; }
          }
        };
        window.addEventListener('message', onMsg);
      },
      onClose: () => {
        if (onMsg) window.removeEventListener('message', onMsg);
        const end: AdminToPlayerMessage = { type: 'lu-preview-end' };
        const f = $maybe<HTMLIFrameElement>('#playerFrame'); if (f && f.contentWindow) f.contentWindow.postMessage(end, PLAYER_ORIGIN);
        attempt.endedAt = new Date().toISOString();
      },
    });
  }

  /* ---------- Edit material ---------- */
  function materialModal(m: Material, focusPackage = false): void {
    let newPkg: { report: PackageReport; file: File } | null = null;
    const ps = () => packageState({ ...m, type: ($maybe<HTMLSelectElement>('#ed-type')?.value as MaterialType | undefined) || m.type });
    openModal({
      title: 'Edit Material', wide: true,
      body: `<form id="matForm" class="form-grid" novalidate>
        <div class="field full"><label for="ed-title">Title <span class="req" aria-hidden="true">*</span></label><input class="input" id="ed-title" name="title" required aria-required="true" aria-describedby="${errId('ed-title')}" value="${esc(m.title)}" />${errSlot('ed-title')}</div>
        <div class="field"><label for="ed-type">Material type</label><select class="select" id="ed-type" name="type">${Object.keys(TYPE).map((t) => `<option ${t === m.type ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
        <div class="field"><label for="ed-status">Status</label><select class="select" id="ed-status" name="status" aria-describedby="${errId('ed-status')}">${['Published', 'Draft'].map((s) => `<option ${s === m.status ? 'selected' : ''}>${s}</option>`).join('')}</select>${errSlot('ed-status')}</div>
        ${audienceFields('ed', m.audience)}
        <div class="field full" id="ed-scorm">
          <span class="label" id="ed-pkg-label">SCORM package</span>
          <div id="ed-pkg-current" class="muted" style="font-size:13px"></div>
          <label class="btn btn-outline file-btn" for="ed-pkg">${icon('upload')}Replace package</label>
          <input type="file" id="ed-pkg" class="sr-only" accept=".zip" aria-labelledby="ed-pkg-label" aria-describedby="ed-pkg-help ${errId('ed-pkg')}" />
          <span class="hint" id="ed-pkg-help">SCORM 1.2 or 2004 .zip with imsmanifest.xml at the root.</span>
          <div id="ed-pkg-report" role="status"></div>${errSlot('ed-pkg')}
          <fieldset class="fieldset tracking-set"><legend>Tracking</legend>
            ${switchRow('ed-track-completion', 'Track completion', 'Record completion and pass/fail reported by the module.', m.tracking ? m.tracking.trackCompletion : DB.scormSettings.trackCompletion)}
            ${switchRow('ed-track-score', 'Track score', 'Sync the normalised score (0–100%) to the gradebook when the module reports one.', m.tracking ? m.tracking.syncScore : DB.scormSettings.syncScore)}
          </fieldset>
        </div></form>`,
      foot: `<button class="btn btn-outline" data-close>Cancel</button><button class="btn btn-primary" form="matForm" type="submit">${icon('check')}Save Changes</button>`,
      onMount: (r) => {
        const aud = bindAudience(r, 'ed', m.audience);
        const sync = () => {
          $('#ed-scorm', r).hidden = $<HTMLSelectElement>('#ed-type', r).value !== 'SCORM';
          const s = ps();
          $('#ed-pkg-current', r).innerHTML = newPkg ? '' : s ? `Current: <strong>${s.label}</strong>${m.package ? ` · ${esc(m.package.fileName)}${m.package.versionLabel ? ' · ' + esc(m.package.versionLabel) : ''}` : ''}` : '';
        };
        $('#ed-type', r).onchange = sync; sync();
        $('#ed-pkg', r).onchange = async (e) => {
          const f = control(e).files?.[0]; if (!f) return;
          $('#ed-pkg-report', r).textContent = 'Validating package…';
          const report = await Scorm.inspectPackage(await f.arrayBuffer());
          newPkg = { report, file: f };
          $('#ed-pkg-report', r).innerHTML = packageReportHtml(report, f);
          setFieldError(r, 'ed-pkg', report.ok ? '' : 'Choose a valid SCORM package or keep the current one.');
          sync();
        };
        if (focusPackage) { $<HTMLSelectElement>('#ed-type', r).value = 'SCORM'; sync(); setTimeout(() => $('#ed-pkg', r).focus()); }
        $('#matForm', r).onsubmit = async (e) => {
          e.preventDefault();
          const title = $<HTMLInputElement>('#ed-title', r).value.trim(), type = $<HTMLSelectElement>('#ed-type', r).value as MaterialType, status = $<HTMLSelectElement>('#ed-status', r).value as MaterialStatus;
          const audience = aud.read();
          const errs = Catalog.validateAudience(catalogCtx(), audience);
          setFieldError(r, 'ed-title', title ? '' : 'Enter a title.');
          let focusEl = aud.showErrors(errs) || (!title ? $('#ed-title', r) : null);
          if (type === 'SCORM' && newPkg && !newPkg.report.ok) { setFieldError(r, 'ed-pkg', 'This package failed validation. Choose a corrected .zip or cancel.'); focusEl = focusEl || $('#ed-pkg', r); }
          const draft: PublishCandidate = { ...m, type, package: type === 'SCORM' && newPkg?.report.ok ? { status: 'ready' } : m.package, audience };
          const why = status === 'Published' && m.status !== 'Published' ? canPublish(draft) : '';
          setFieldError(r, 'ed-status', why && !errs.length ? why : '');
          if (why && !errs.length) focusEl = focusEl || $('#ed-status', r);
          if (!title || errs.length || focusEl) { if (focusEl) focusEl.focus(); return; }
          if (type === 'SCORM' && newPkg?.report.ok) {
            const id = uid('pkg');
            await Store.putPackage(id, newPkg.file);
            if (m.package?.id) Store.deletePackage(m.package.id).catch(() => {});
            m.package = packageMeta(newPkg.report, newPkg.file, id);
          }
          Object.assign(m, { title, type, status, audience });
          if (type === 'SCORM') m.tracking = { trackCompletion: $<HTMLInputElement>('#ed-track-completion', r).checked, syncScore: $<HTMLInputElement>('#ed-track-score', r).checked };
          closeModal(); render(); toast('Material updated');
        };
      },
    });
  }

  /* 6. Upload Material / SCORM */
  const ACCEPT: Record<MaterialType, [accept: string, hint: string]> = {
    SCORM: ['.zip', 'SCORM 1.2 or SCORM 2004 package (.zip) with imsmanifest.xml at the root · max 500 MB'],
    PDF: ['.pdf', 'PDF document · max 50 MB'], Video: ['video/*', 'MP4, MOV, WEBM · max 2 GB'],
    Document: ['.doc,.docx,.ppt,.pptx', 'Word or PowerPoint · max 50 MB'],
  };
  const defaultAudience = (): Audience => ({ schoolId: Catalog.SCHOOL.id, academicYearId: Catalog.yearIdFromLabel(DB.academicYear), classId: 'class-12', sectionIds: [], streamId: null, subjectId: Catalog.subjectIdFor('Physics') });
  function viewUpload() {
    const a = defaultAudience();
    const s = DB.scormSettings;
    return `<div class="crumbs">${crumb([['Content Library', 'content'], ['Upload Material']])}</div>
    ${pageHead('Upload SCORM Package', 'Upload interactive SCORM modules or other learning materials.', 'content')}
    <form class="split" id="uploadForm" novalidate>
      <div class="card card-pad">
        <div class="form-grid">
          <div class="field full"><label for="up-title">Title <span class="req" aria-hidden="true">*</span></label>
            <input class="input" id="up-title" name="title" value="Electric Charges – Interactive Module" required aria-required="true" aria-describedby="${errId('up-title')}" />${errSlot('up-title')}</div>
          ${audienceFields('up', a)}
          <div class="field full"><label for="up-type">Material type <span class="req" aria-hidden="true">*</span></label>
            <select class="select" id="up-type" name="type" aria-required="true"><option value="SCORM">SCORM (ZIP)</option><option value="PDF">PDF</option><option value="Video">Video</option><option value="Document">Document</option></select></div>
          <div class="field full"><span class="label"><span id="up-file-label">File</span> <span class="req" aria-hidden="true">*</span></span>
            <label class="dropzone" id="drop" for="up-file"><input type="file" id="up-file" class="sr-only" accept=".zip" aria-required="true" aria-labelledby="up-file-label" aria-describedby="up-file-hint ${errId('up-file')}" />
              <div class="tile-ico t-blue">${icon('cloudUp')}</div><strong>Drag & drop your file or click to browse</strong><small id="up-file-hint">${ACCEPT.SCORM[1]}</small></label>
            <div id="fileBox"></div><div id="pkgReport" role="status"></div>${errSlot('up-file')}</div>
          <div class="field full"><label for="up-desc">Description</label><textarea class="textarea" id="up-desc" name="desc" placeholder="What will students learn?"></textarea></div>
        </div>
      </div>
      <div class="card card-pad">
        <fieldset class="fieldset" id="vis-set"><legend class="card-legend">Visibility</legend>
        <div class="radio-list" id="vis">
          <label class="radio checked"><input type="radio" name="vis" value="Published" checked aria-describedby="vis-pub-help" /><span><strong>Publish Now</strong><small id="vis-pub-help">Visible to the selected class, sections and stream</small></span></label>
          <label class="radio"><input type="radio" name="vis" value="Draft" aria-describedby="vis-draft-help" /><span><strong>Save as Draft</strong><small id="vis-draft-help">Staff only — not visible to students</small></span></label>
          <label class="radio"><input type="radio" name="vis" value="Scheduled" aria-describedby="vis-sched-help" /><span><strong>Schedule Publish</strong><small id="vis-sched-help">Pick a date & time</small></span></label>
        </div>
        <div class="schedule-box" id="schedBox"><div class="field"><label for="up-when">Publish on</label><input class="input" id="up-when" type="datetime-local" name="when" value="2026-11-28T10:00" /></div></div>
        </fieldset>
        <fieldset class="fieldset tracking-set mt-20" id="trackingSet"><legend class="card-legend">Tracking</legend>
          ${switchRow('up-track-completion', 'Track completion', 'Record completion and pass/fail reported by the module (SCORM 1.2 and 2004).', s.trackCompletion, 'trackCompletion')}
          ${switchRow('up-track-score', 'Track score', 'Sync the normalised score (0–100%) to the gradebook when the module reports one.', s.syncScore, 'syncScore')}
        </fieldset>
        <div class="form-actions">
          <a class="btn btn-outline" href="#/content">Cancel</a>
          <button class="btn btn-primary" type="submit" id="uploadBtn">${icon('upload')}Upload</button>
        </div>
      </div>
    </form>`;
  }
  function bindUpload() {
    const root = $<HTMLFormElement>('#uploadForm');
    const aud = bindAudience(root, 'up', defaultAudience());
    let file: File | null = null, report: PackageReport | null = null, validating: Promise<void> | null = null;
    const fileIn = $<HTMLInputElement>('#up-file'), drop = $('#drop'), type = () => $<HTMLSelectElement>('#up-type').value as MaterialType;
    $('#up-type').onchange = () => {
      const [acc, hint] = ACCEPT[type()]; fileIn.accept = acc; $('#up-file-hint').textContent = hint;
      $('.page-head h1').textContent = type() === 'SCORM' ? 'Upload SCORM Package' : `Upload ${type()}`;
      $('#trackingSet').hidden = type() !== 'SCORM';
      if (file) setFile(file);   // re-check the chosen file against the new type
    };
    const validate = async (f: File): Promise<void> => {
      $('#pkgReport').innerHTML = '<p class="muted" style="margin:10px 0 0">Validating package…</p>';
      const r = await Scorm.inspectPackage(await f.arrayBuffer());
      if (file !== f) return;
      report = r;
      $('#pkgReport').innerHTML = packageReportHtml(r, null);
      setFieldError(root, 'up-file', r.ok ? '' : 'This package cannot be uploaded until the issues above are fixed.');
      $('#fileOk').innerHTML = r.ok ? icon('check', 'ok-ico') : icon('alert', 'err-ico');
    };
    function setFile(f: File): void {
      file = f; report = null;
      setFieldError(root, 'up-file', '');
      $('#pkgReport').innerHTML = '';
      $('#fileBox').innerHTML = `<div class="file-row"><span class="tile-ico t-blue" style="width:38px;height:38px">${icon(type() === 'SCORM' ? 'package' : 'file')}</span>
        <div class="meta"><strong>${esc(f.name)}</strong><small>${(f.size / 1048576).toFixed(1)} MB</small></div>
        <span id="fileOk"></span><button type="button" class="icon-btn" id="rmFile" aria-label="Remove file ${esc(f.name)}">${icon('x')}</button></div>`;
      $('#rmFile').onclick = () => { file = null; report = null; fileIn.value = ''; $('#fileBox').innerHTML = ''; $('#pkgReport').innerHTML = ''; setFieldError(root, 'up-file', ''); fileIn.focus(); };
      if (type() === 'SCORM') validating = validate(f);
      else { validating = null; $('#fileOk').innerHTML = icon('check', 'ok-ico'); }
    }
    fileIn.onchange = () => { const f = fileIn.files?.[0]; if (f) setFile(f); };
    ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('drag'); }));
    ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('drag'); }));
    drop.addEventListener('drop', (e) => { const f = e.dataTransfer?.files[0]; if (f) setFile(f); });
    $('#vis').onchange = () => {
      $$('#vis .radio').forEach((r) => r.classList.toggle('checked', $<HTMLInputElement>('input', r).checked));
      $('#schedBox').classList.toggle('show', $<HTMLInputElement>('#vis input:checked').value === 'Scheduled');
    };
    root.onsubmit = async (e) => {
      e.preventDefault();
      const title = $<HTMLInputElement>('#up-title').value.trim(), vis = $<HTMLInputElement>('#vis input:checked').value;
      const audience = aud.read();
      const errs = Catalog.validateAudience(catalogCtx(), audience);
      setFieldError(root, 'up-title', title ? '' : 'Enter a title.');
      let focusEl = !title ? $('#up-title') : null;
      const audFocus = aud.showErrors(errs); focusEl = focusEl || audFocus;
      if (!file) { setFieldError(root, 'up-file', 'Choose a file to upload.'); focusEl = focusEl || fileIn; }
      else if (type() === 'SCORM') {
        if (validating) await validating;
        if (!report || !report.ok) { setFieldError(root, 'up-file', 'This package failed validation. Fix the issues listed above or choose another .zip.'); focusEl = focusEl || fileIn; }
      }
      if (focusEl) { focusEl.focus(); return toast('Please fix the highlighted fields', true); }
      const m: Material = { id: uid('mat'), title, type: type(), status: vis === 'Published' ? 'Published' : 'Draft', audience,
        description: $<HTMLTextAreaElement>('#up-desc').value.trim(), createdAt: new Date().toISOString() };
      if (vis === 'Scheduled') m.publishAt = $<HTMLInputElement>('#up-when').value;
      if (m.type === 'SCORM') {
        const pid = uid('pkg');
        // Both were checked above: a file is chosen and its package report is ok.
        const pkgFile = file as File, pkgReport = report as PackageReport;
        try { await Store.putPackage(pid, pkgFile); } catch { return toast('Could not store the package file in this browser.', true); }
        m.package = packageMeta(pkgReport, pkgFile, pid);
        m.tracking = { trackCompletion: $<HTMLInputElement>('#up-track-completion').checked, syncScore: $<HTMLInputElement>('#up-track-score').checked };
      }
      DB.materials.unshift(m);
      persist();
      toast(vis === 'Scheduled' ? `Scheduled for ${(m.publishAt ?? '').replace('T', ' ')}` : `${title} uploaded`);
      state.content.tab = 'All Materials'; go('content');
    };
  }

  /* ==========================================================
     7. LEARNING & ACTIVITIES
     ========================================================== */
  interface LearningCard { img: ImgName; t: string; s: string; n?: number }
  const LEARNING: LearningCard[] = [
    { img: 'laAssignments', t: 'Assignments', s: 'Create & manage homework', n: 308 },
    { img: 'laQuizzes', t: 'Quizzes / Tests', s: 'Create exams & question banks', n: 156 },
    { img: 'laAssessments', t: 'Assessments', s: 'Unit, Mid-term, Final exams', n: 42 },
    { img: 'laQuestionBank', t: 'Question Bank', s: 'Manage reusable questions', n: 3820 },
    { img: 'laExamSettings', t: 'Exam Settings', s: 'Marking, time, rules' },
    { img: 'laGrading', t: 'Grading & Feedback', s: 'Evaluate & share results', n: 64 },
  ];
  function viewLearning() {
    return `${pageHead('Learning & Activities', 'Assignments, quizzes, assessments and grading in one place.', 'dashboard',
      `<button class="btn btn-primary" id="newActivity">${icon('plus')}New Activity</button>`)}
    <div class="feature-grid">${LEARNING.map((l, i) => `
      <div class="card feature" data-learn="${i}" tabindex="0" role="button">
        ${l.n ? `<span class="count">${fmt(l.n)}</span>` : ''}
        <div class="feature-img">${img(l.img, '', l.t)}</div><h3>${l.t}</h3><p>${l.s}</p></div>`).join('')}</div>
    <div class="card mt-20">
      <div class="toolbar"><h3 style="font-size:16px">Upcoming Activities</h3></div>
      <div class="table-wrap"><table class="tbl stack"><thead><tr><th>Activity</th><th>Type</th><th>Class</th><th>Due</th><th>Submissions</th><th>Status</th></tr></thead><tbody>
        <tr><td class="name">Electrostatics Worksheet</td><td>Assignment</td><td>Class 12 – A</td><td>28 Nov 2026</td><td>34 / 41</td><td>${statusPill('Published')}</td></tr>
        <tr><td class="name">Organic Chemistry Quiz</td><td>Quiz</td><td>Class 11 – B</td><td>30 Nov 2026</td><td>12 / 38</td><td>${statusPill('Published')}</td></tr>
        <tr><td class="name">Mid-term — Mathematics</td><td>Assessment</td><td>Class 10 – All</td><td>05 Dec 2026</td><td>—</td><td>${statusPill('Draft')}</td></tr>
        <tr><td class="name">Essay: Freedom Movement</td><td>Assignment</td><td>Class 8 – A</td><td>02 Dec 2026</td><td>20 / 32</td><td>${statusPill('Published')}</td></tr>
      </tbody></table></div></div>`;
  }
  function bindLearning() {
    const create = (type = 'Assignment') => openModal({
      title: `New ${type}`, body: `<form id="actForm" class="form-grid">
        <div class="field full"><label>Title <span class="req">*</span></label><input class="input" name="t" required /></div>
        <div class="field"><label>Type</label><select class="select">${['Assignment', 'Quiz', 'Assessment'].map((x) => `<option ${x === type ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
        <div class="field"><label>Class</label><select class="select">${classOpts('Class 12')}</select></div>
        <div class="field"><label>Subject</label><select class="select">${subjOpts('Physics')}</select></div>
        <div class="field"><label>Due Date</label><input class="input" type="date" value="2026-12-05" /></div>
        <div class="field full"><label>Instructions</label><textarea class="textarea"></textarea></div></form>`,
      foot: '<button class="btn btn-outline" data-close>Cancel</button><button class="btn btn-primary" form="actForm" type="submit">Create</button>',
      onMount: (r) => ($<HTMLFormElement>('#actForm', r).onsubmit = (e) => { e.preventDefault(); const t = field(e.target as HTMLFormElement, 't'); if (!t.value.trim()) return toast('Title is required', true); closeModal(); toast(`${type} “${t.value}” created`); }),
    });
    $('#newActivity').onclick = () => create();
    $$('[data-learn]').forEach((el) => {
      const open = () => {
        const l = LEARNING[Number(el.dataset.learn)];
        if (l.t === 'Assignments') create('Assignment');
        else if (l.t === 'Quizzes / Tests') create('Quiz');
        else if (l.t === 'Assessments') create('Assessment');
        else if (l.t === 'Exam Settings') settingsModal('exam');
        else toast(`${l.t} — ${l.n ? fmt(l.n) + ' items' : 'opened'}`);
      };
      el.onclick = open; el.onkeydown = (e) => e.key === 'Enter' && open();
    });
  }

  /* ==========================================================
     8. REPORTS & ANALYTICS
     ========================================================== */
  function viewReports() {
    const r = state.reports;
    const h = (r.cls + r.subject + r.range).split('').reduce((a, c) => a + c.charCodeAt(0), 0);
    const j = (n: number, spread: number) => n + ((h * 7) % spread) - spread / 2;
    const kpi: Array<[ImgName, string, string]> = [
      ['raStudents', fmt(Math.round(j(4286, 300))), 'Total Students'],
      ['raCompletion', Math.round(j(78, 10)) + '%', 'Avg. Completion'],
      ['raScore', Math.round(j(72, 12)) + '%', 'Avg. Score'],
      ['raAttendance', Math.round(j(92, 6)) + '%', 'Attendance'],
    ];
    const comp = [30, 55, 75, 90].map((v, i) => Math.min(100, Math.round(j(v, 10) + i)));
    const score = [45, 52, 68, 80].map((v) => Math.min(100, Math.round(j(v, 8))));
    const topBase: Array<[string, number]> = [['Class 12 – A', 92], ['Class 12 – B', 88], ['Class 11 – A', 81], ['Class 11 – B', 77], ['Class 10 – A', 74]];
    const top = topBase.map(([n, v]): [string, number] => [n, Math.min(99, Math.round(j(v, 6)))]).sort((a, b) => b[1] - a[1]);
    const sel = (id: string, opts: string[], v: string) => `<select class="select sm" id="${id}">${opts.map((o) => `<option ${o === v ? 'selected' : ''}>${o}</option>`).join('')}</select>`;
    return `${pageHead('Reports & Analytics', 'Track learning progress, scores and attendance.', 'dashboard',
      `${sel('rCls', Catalog.CLASSES.map((c) => c.name), r.cls)}${sel('rSub', DB.subjects.map((x) => x.name), r.subject)}${sel('rRange', ['This Week', 'This Month', 'This Term'], r.range)}
       <button class="btn btn-outline" id="exportBtn">${icon('upload')}Export</button>`)}
    <div class="kpis">${kpi.map(([ic, n, l]) => `<div class="card kpi"><div class="kpi-img">${img(ic, '', l)}</div><div><div class="num">${n}</div><div class="lbl">${l}</div></div></div>`).join('')}</div>
    <div class="dash-grid">
      <div class="card card-pad"><div class="card-head"><h3>Learning Progress</h3><span class="spacer"></span><span class="muted" style="font-size:12.5px">${r.cls} · ${r.subject}</span></div>
        ${lineChart({ labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4'], max: 100, ticks: 5, format: (v) => v + '%', label: 'Content completion and assessment score per week',
          series: [{ name: 'Content Completion', color: '#2b78f6', data: comp, area: true }, { name: 'Assessment Score', color: '#10b3a3', data: score }] })}
      </div>
      <div class="card card-pad"><div class="card-head"><h3>Top Performing Classes</h3></div>
        <div class="rank-list">${top.map(([n, v], i) => `<div class="rank"><span class="pos">${i + 1}</span><div class="body"><div class="top"><span>${n}</span><span>${v}%</span></div><div class="bar"><i style="width:${v}%"></i></div></div></div>`).join('')}</div>
      </div>
    </div>`;
  }
  function bindReports() {
    const r = state.reports;
    $('#rCls').onchange = (e) => { r.cls = control(e).value; render(); };
    $('#rSub').onchange = (e) => { r.subject = control(e).value; render(); };
    $('#rRange').onchange = (e) => { r.range = control(e).value; render(); };
    $('#exportBtn').onclick = () => {
      const rows = [['Class', 'Subject', 'Range'], [r.cls, r.subject, r.range], [], ['Metric', 'Value'],
        ...$$('.kpi').map((k) => [$('.lbl', k).textContent, $('.num', k).textContent]),
        [], ['Top Classes', 'Score'], ...$$('.rank').map((k) => [...k.querySelectorAll('.top span')].map((s) => s.textContent))];
      const csv = rows.map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
      a.download = `report-${r.cls.replace(' ', '')}-${r.subject}.csv`; a.click();
      toast('Report exported');
    };
  }

  /* ==========================================================
     9. COMMUNICATION
     ========================================================== */
  function viewCommunication() {
    const st = state.comm;
    return `${pageHead('Messages & Announcements', 'Broadcast announcements and read messages from teachers and students.', 'dashboard',
      `<button class="btn btn-primary" id="newAnn">${icon('plus')}New Announcement</button>`)}
    <div class="card">
      <div class="toolbar" style="padding-bottom:0;border:0"><div class="line-tabs" style="flex:1">
        ${['Announcements', 'Messages'].map((t) => `<button data-comm="${t}" class="${t === st.tab ? 'active' : ''}">${t}<span class="count">${t === 'Messages' ? DB.messages.filter((m) => m.unread).length + ' new' : DB.announcements.length}</span></button>`).join('')}
      </div></div>
      <div class="ann-list" id="annList">${st.tab === 'Announcements'
        ? DB.announcements.map((a, i) => `<div class="ann"><span class="ann-img t-${a.tone}">${img(ANN_IMG[a.kind] || 'cmMegaphone', '', '')}</span>
            <div class="meta"><strong>${esc(a.title)}</strong><small>${esc(a.body)}</small><small class="date-m">${a.date}</small></div><span class="date">${a.date}</span>
            <div class="menu-wrap"><button class="icon-btn" style="border:0" data-menu="${i}" aria-label="More">${icon('more')}</button>
              <div class="dropdown" id="dd${i}"><button data-aedit="${i}">${icon('edit')}Edit</button><button class="danger" data-adel="${i}">${icon('trash')}Delete</button></div></div></div>`).join('') || '<div class="empty">No announcements yet.</div>'
        : DB.messages.map((m, i) => `<div class="ann ${m.unread ? 'unread' : ''}" data-msg="${i}" style="cursor:pointer">${avatar(m.from)}
            <div class="meta"><strong>${esc(m.subject)}</strong><small>${esc(m.from)} — ${esc(m.snippet)}</small><small class="date-m">${m.date}</small></div><span class="date">${m.date}</span></div>`).join('')}
      </div>
    </div>`;
  }
  function annModal(a?: Announcement): void {
    openModal({
      title: a ? 'Edit Announcement' : 'New Announcement',
      body: `<form id="annForm" class="form-grid">
        <div class="field full"><label>Title <span class="req">*</span></label><input class="input" name="title" required value="${esc(a?.title || '')}" /></div>
        <div class="field full"><label>Message <span class="req">*</span></label><textarea class="textarea" name="body" required>${esc(a?.body || '')}</textarea></div>
        <div class="field"><label>Audience</label><select class="select" name="aud"><option>All Users</option><option>Students</option><option>Teachers</option>${Array.from({ length: 7 }, (_, i) => `<option>Class ${i + 6}</option>`).join('')}</select></div>
        <div class="field"><label>Priority</label><select class="select" name="tone"><option value="blue">Normal</option><option value="orange">Important</option><option value="red">Urgent</option></select></div>
        <div class="toggle-row full"><div class="meta"><strong>Simulate Email & SMS delivery</strong><small>Mock only; no delivery occurs without backend integrations</small></div><label class="switch"><input type="checkbox" /><span></span></label></div></form>`,
      foot: `<button class="btn btn-outline" data-close>Cancel</button><button class="btn btn-primary" form="annForm" type="submit">${icon('megaphone')}${a ? 'Save' : 'Publish'}</button>`,
      onMount: (r) => ($<HTMLFormElement>('#annForm', r).onsubmit = (e) => {
        e.preventDefault();
        const d = formValues(e.target as HTMLFormElement);
        const tone = d.tone as AnnouncementTone;   // values of the Priority <select>
        if (!d.title.trim() || !d.body.trim()) return toast('Title and message are required', true);
        if (a) Object.assign(a, { title: d.title, body: d.body, tone });
        else DB.announcements.unshift({ title: d.title, body: d.body, tone, kind: d.tone === 'red' ? 'alert' : 'megaphone',
          date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) });
        closeModal(); state.comm.tab = 'Announcements'; render(); toast(a ? 'Demo announcement updated' : 'Demo announcement published');
      }),
    });
  }
  function bindCommunication() {
    $('#newAnn').onclick = () => annModal();
    $$('[data-comm]').forEach((b) => (b.onclick = () => { state.comm.tab = b.dataset.comm as string; render(); }));
    $('#annList').onclick = (e) => {
      const b = closest(e, '[data-menu],[data-aedit],[data-adel],[data-msg]'); if (!b) return;
      if (b.dataset.menu !== undefined) {
        const dd = $('#dd' + b.dataset.menu), open = dd.classList.contains('show');
        $$('.dropdown').forEach((d) => d.classList.remove('show')); if (!open) dd.classList.add('show');
        e.stopPropagation();
      } else if (b.dataset.aedit !== undefined) annModal(DB.announcements[Number(b.dataset.aedit)]);
      else if (b.dataset.adel !== undefined) { const a = DB.announcements.splice(Number(b.dataset.adel), 1)[0]; render(); toast(`“${a.title}” deleted`); }
      else if (b.dataset.msg !== undefined) {
        const m = DB.messages[Number(b.dataset.msg)]; m.unread = false;
        openModal({ title: m.subject, body: `<div style="display:flex;gap:10px;align-items:center;margin-bottom:12px">${avatar(m.from)}<div><strong>${esc(m.from)}</strong><br/><small class="muted">${m.date}</small></div></div><p>${esc(m.snippet)}</p>
          <div class="field"><label>Reply</label><textarea class="textarea" id="replyTxt" placeholder="Type your reply…"></textarea></div>`,
          foot: `<button class="btn btn-outline" data-close>Close</button><button class="btn btn-primary" id="sendReply">${icon('mail')}Send Reply</button>`,
          onMount: (r) => ($('#sendReply', r).onclick = () => { if (!$<HTMLTextAreaElement>('#replyTxt', r).value.trim()) return toast('Reply is empty', true); closeModal(); toast(`Reply sent to ${m.from}`); }) });
        render();
      }
    };
  }

  /* ==========================================================
     10. SYSTEM SETTINGS
     ========================================================== */
  const SETTINGS: Array<{ key: string; img: ImgName; t: string; s: string }> = [
    { key: 'general', img: 'ssGeneral', t: 'General', s: 'Institute, logo, theme' },
    { key: 'roles', img: 'ssRoles', t: 'Roles & Permissions', s: 'Admin, Teacher, Student' },
    { key: 'tags', img: 'ssTags', t: 'Categories & Tags', s: 'Material organization' },
    { key: 'integrations', img: 'ssIntegrations', t: 'Integrations', s: 'SSO, Email, SMS' },
    { key: 'scorm', img: 'ssScorm', t: 'SCORM Settings', s: 'Tracking, Completion' },
    { key: 'backup', img: 'ssBackup', t: 'Backup & Maintenance', s: 'Data, restore, logs' },
  ];
  type ToggleRow = [title: string, help: string, on: number];
  const SETTING_TOGGLES: Record<string, { title: string; rows: ToggleRow[] }> = {
    roles: { title: 'Roles & Permissions', rows: [['Teachers can upload materials', 'Materials go to review before publishing', 1], ['Teachers can create quizzes', '', 1], ['Students can message teachers', '', 1], ['Students can download PDFs', '', 0]] },
    integrations: { title: 'Integrations', rows: [['Google SSO', 'Sign in with Google Workspace', 1], ['Microsoft SSO', 'Sign in with Microsoft 365', 0], ['Email (SMTP)', 'Send announcements by email', 1], ['SMS Gateway', 'Send urgent alerts by SMS', 0]] },
    backup: { title: 'Backup & Maintenance', rows: [['Automatic daily backup', 'Runs every night at 2:00 AM', 1], ['Keep audit logs', 'Retain logs for 180 days', 1], ['Maintenance mode', 'Only admins can sign in', 0]] },
    exam: { title: 'Exam Settings', rows: [['Negative marking', 'Deduct 0.25 per wrong answer', 0], ['Shuffle questions', 'Randomize order per student', 1], ['Auto-submit on timeout', '', 1], ['Show results immediately', '', 0]] },
  };
  const toggleRows = (rows: ToggleRow[], key: string) => rows.map(([t, s, on], i) => switchRow(`set-${key}-${i}`, t, s, on)).join('');
  function settingsModal(key: string): void {
    if (key === 'general') {
      return openModal({ title: 'General Settings', body: `<form class="form-grid" id="genForm">
        <div class="field full"><label>School Name</label><input class="input" value="Learning Universe School" /></div>
        <div class="field"><label>Contact Email</label><input class="input" type="email" value="admin@learninguniverse.edu" /></div>
        <div class="field"><label>Time Zone</label><select class="select"><option>Asia/Kolkata (IST)</option><option>UTC</option></select></div>
        <div class="field"><label>Logo</label><input class="input" type="file" accept="image/*" /></div>
        <div class="field"><label>Theme Color</label><input class="input" type="color" value="#1a62e8" style="height:42px;padding:4px" id="themeColor" /></div></form>`,
        foot: '<button class="btn btn-outline" data-close>Cancel</button><button class="btn btn-primary" id="saveGen">Save</button>',
        onMount: (r) => ($('#saveGen', r).onclick = () => {
          const c = $<HTMLInputElement>('#themeColor', r).value;
          document.documentElement.style.setProperty('--blue-600', c); document.documentElement.style.setProperty('--blue-500', c);
          closeModal(); toast('General settings saved');
        }) });
    }
    if (key === 'tags') {
      const tags = ['Revision', 'Exam Prep', 'Lab', 'Homework', 'Interactive', 'Notes'];
      return openModal({ title: 'Categories & Tags', body: `<div style="display:flex;flex-wrap:wrap;gap:8px" id="tagList">${tags.map((t) => `<span class="chip">${t}</span>`).join('')}</div>
        <form id="tagForm" style="display:flex;gap:10px;margin-top:16px"><input class="input" name="t" placeholder="New tag…" /><button class="btn btn-primary">${icon('plus')}Add</button></form>`,
        foot: '<button class="btn btn-primary" data-close>Done</button>',
        onMount: (r) => ($<HTMLFormElement>('#tagForm', r).onsubmit = (e) => { e.preventDefault(); const f = e.target as HTMLFormElement; const v = field(f, 't').value.trim(); if (v) { $('#tagList', r).insertAdjacentHTML('beforeend', `<span class="chip">${esc(v)}</span>`); f.reset(); } }) });
    }
    if (key === 'scorm') {
      // Version-neutral labels; persisted defaults for new SCORM uploads. Mapping: docs/scorm-tracking.md
      const s = DB.scormSettings;
      return openModal({ title: 'SCORM Settings', wide: true,
        body: `<fieldset class="fieldset"><legend class="sr-only">SCORM tracking defaults</legend>
          ${switchRow('scorm-track-completion', 'Track completion', 'Record completion and pass/fail for SCORM 1.2 and SCORM 2004 modules.', s.trackCompletion)}
          ${switchRow('scorm-sync-score', 'Sync score to gradebook', 'Send the normalised score (0–100%) when the module reports one. No score is never recorded as 0.', s.syncScore)}
          ${switchRow('scorm-reattempts', 'Allow re-attempts', 'Students can retake modules', s.allowReattempts)}
          ${switchRow('scorm-new-window', 'Open in new window', 'Launch player in a popup', s.openInNewWindow)}</fieldset>
          <details class="mapping"><summary>How these settings map to SCORM 1.2 and SCORM 2004</summary>
            <table class="tbl"><thead><tr><th>Setting</th><th>SCORM 1.2</th><th>SCORM 2004</th></tr></thead><tbody>
              <tr><td>Track completion</td><td><code>cmi.core.lesson_status</code> (passed / completed / failed → completed; incomplete / browsed → incomplete)</td><td><code>cmi.completion_status</code></td></tr>
              <tr><td>Pass / fail</td><td><code>cmi.core.lesson_status</code> (passed / failed)</td><td><code>cmi.success_status</code> (kept separate from completion)</td></tr>
              <tr><td>Sync score</td><td><code>cmi.core.score.raw</code> scaled by <code>score.min</code> / <code>score.max</code></td><td><code>cmi.score.scaled</code> × 100, else <code>cmi.score.raw</code> with <code>min</code> / <code>max</code></td></tr>
            </tbody></table>
            <p class="muted" style="font-size:12.5px">Missing values are stored as “unknown” / “no score” — never as 0% or complete.</p></details>`,
        foot: `<button class="btn btn-outline" data-close>Cancel</button><button class="btn btn-primary" id="saveT">Save</button>`,
        onMount: (r) => ($('#saveT', r).onclick = () => {
          const on = (id: string) => $<HTMLInputElement>(id, r).checked;
          DB.scormSettings = { trackCompletion: on('#scorm-track-completion'), syncScore: on('#scorm-sync-score'),
            allowReattempts: on('#scorm-reattempts'), openInNewWindow: on('#scorm-new-window') };
          persist(); closeModal(); toast('SCORM Settings saved');
        }) });
    }
    if (key === 'roles') {
      const roles = ['School Admin', 'Academic Coordinator', 'Content Manager', 'Exam Controller', 'Teacher'];
      const modules = ['Students', 'Teachers', 'Academic', 'Content Approval', 'Exams', 'Reports', 'Communication', 'Settings'];
      const matrix = modules.map((m) => {
        const allowed = m === 'Students' ? 'All school roles' : m === 'Settings' ? 'School Admin only' : m === 'Content Approval' ? 'School Admin · Content Manager' : m === 'Exams' ? 'School Admin · Exam Controller' : 'Role based';
        return `<tr><td>${m}</td><td>${allowed}</td></tr>`;
      }).join('');
      return openModal({ title: 'Roles & Permissions', wide: true,
        body: `<p class="muted">Permissions apply only within this school. Super Admin and Technical Operations permissions are not available.</p>
          <div class="chips" style="margin:10px 0 16px">${roles.map((r) => `<span class="chip">${r}</span>`).join('')}</div>
          <div class="table-wrap"><table class="tbl"><thead><tr><th>Module</th><th>Permitted school roles</th></tr></thead><tbody>${matrix}</tbody></table></div>`,
        foot: '<button class="btn btn-primary" data-close>Done</button>' });
    }
    const cfg = SETTING_TOGGLES[key];
    openModal({ title: cfg.title, body: toggleRows(cfg.rows, key),
      foot: `<button class="btn btn-outline" data-close>Cancel</button><button class="btn btn-primary" id="saveT">Save</button>`,
      onMount: (r) => ($('#saveT', r).onclick = () => {
        $$<HTMLInputElement>('input[type=checkbox]', r).forEach((c, i) => (cfg.rows[i][2] = c.checked ? 1 : 0));
        closeModal(); toast(`${cfg.title} saved`);
      }) });
  }
  function viewSettings() {
    return `${pageHead('System Settings', 'Configure your institute, permissions, integrations and maintenance.', 'dashboard')}
    <div class="feature-grid">${SETTINGS.map((s) => `
      <div class="card feature" data-set="${s.key}" tabindex="0" role="button"><div class="feature-img">${img(s.img, '', s.t)}</div><h3>${s.t}</h3><p>${s.s}</p></div>`).join('')}</div>`;
  }
  function bindSettings() {
    $$('[data-set]').forEach((el) => { const key = el.dataset.set as string; el.onclick = () => settingsModal(key); el.onkeydown = (e) => e.key === 'Enter' && settingsModal(key); });
  }

  /* ==========================================================
     11. SCHOOL-LEVEL ADMIN MODULES
     ========================================================== */
  function viewSchoolProfile() {
    const school = Catalog.SCHOOL;
    return `${pageHead('School Profile', 'View and manage this school’s permitted profile and branding.', 'dashboard',
      `<button class="btn btn-primary" id="editSchool">${icon('edit')}Edit Profile</button>`)}
    <div class="grid-2">
      <div class="card card-pad">
        <div style="display:flex;align-items:center;gap:16px;margin-bottom:18px">
          <span class="brand-logo" style="width:64px;height:64px"><img src="assert/branding/als-official-logo.png" alt="Official ALS client logo" /></span>
          <div><small class="muted">${esc(school.organisation)}</small><h2>${esc(school.name)}</h2><span class="pill ok">Active school</span></div>
        </div>
        ${kv('Address', '24, Knowledge Avenue, Chennai, Tamil Nadu')}
        ${kv('Contact', '+91 44 5555 0100 · admin@learninguniverse.edu')}
        ${kv('Academic setup', 'Classes 1–12 · Science, Commerce, Humanities')}
        ${kv('School scope', 'This school only; no cross-school records')}
      </div>
      <div class="card card-pad">
        <div class="card-head"><h3>Branding</h3></div>
        <div class="form-grid">
          <div class="field"><label>Primary colour</label><input class="input" type="color" value="#17324D" disabled /></div>
          <div class="field"><label>Accent colour</label><input class="input" type="color" value="#1265B5" disabled /></div>
          <div class="field full"><label>Official logo</label><input class="input" value="Existing ALS client logo" disabled /></div>
        </div>
        <p class="muted" style="margin-top:14px">Demo profile. Branding values are stored locally until server-side school settings are connected.</p>
      </div>
    </div>`;
  }
  function bindSchoolProfile() {
    $('#editSchool').onclick = () => openModal({
      title: 'Edit School Profile',
      body: `<form id="schoolForm" class="form-grid">
        <div class="field full"><label>School name</label><input class="input" name="name" value="${esc(Catalog.SCHOOL.name)}" /></div>
        <div class="field full"><label>Address</label><textarea class="textarea" name="address">24, Knowledge Avenue, Chennai, Tamil Nadu</textarea></div>
        <div class="field"><label>Contact email</label><input class="input" type="email" value="admin@learninguniverse.edu" /></div>
        <div class="field"><label>Phone</label><input class="input" value="+91 44 5555 0100" /></div></form>`,
      foot: '<button class="btn btn-outline" data-close>Cancel</button><button class="btn btn-primary" id="saveSchool">Save changes</button>',
      onMount: (r) => ($('#saveSchool', r).onclick = () => {
        const name = $<HTMLInputElement>('#schoolForm [name=name]', r).value.trim();
        if (!name) return toast('School name is required', true);
        Catalog.SCHOOL.name = name; persist(); closeModal(); render(); toast('Demo school profile updated');
      }),
    });
  }

  function viewParents() {
    return `${pageHead('Parent Connect', 'Manage school parent accounts and read-only child links.', 'dashboard',
      `<button class="btn btn-primary" id="linkParent">${icon('plus')}Link Parent</button>`)}
    <div class="card">
      <div class="toolbar"><label class="search-box">${icon('search')}<input id="parentSearch" type="search" placeholder="Search parents or students…" /></label><span class="spacer"></span><select class="select sm" id="parentStatus"><option>All Status</option><option>Linked</option><option>Pending</option></select></div>
      <div class="table-wrap"><table class="tbl stack"><thead><tr><th>Parent</th><th>Relationship</th><th>Linked Child</th><th>Email</th><th>Notifications</th><th>Status</th><th>Actions</th></tr></thead>
      <tbody id="parentRows">${DB.parents.map((p, i) => `<tr><td class="name">${esc(p.name)}</td><td>${esc(p.relation)}</td><td>${esc(p.child)} · ${esc(p.childId)}</td><td>${esc(p.email)}</td><td>${esc(p.notifications)}</td><td>${statusPill(p.status === 'Linked' ? 'Active' : 'Inactive')}</td><td><button class="act" data-parent="${i}" title="View linked child">${icon('eye')}</button></td></tr>`).join('')}</tbody></table></div>
    </div>
    <p class="muted" style="margin-top:12px">Parent access is limited to linked children and is read-only. Demo records only.</p>`;
  }
  function bindParents() {
    const draw = () => {
      const q = ($<HTMLInputElement>('#parentSearch').value || '').toLowerCase(), status = $<HTMLSelectElement>('#parentStatus').value;
      $('#parentRows').innerHTML = DB.parents.filter((p) => (status === 'All Status' || p.status === status) &&
        (!q || `${p.name} ${p.child} ${p.email}`.toLowerCase().includes(q))).map((p) => {
          const i = DB.parents.indexOf(p);
          return `<tr><td class="name">${esc(p.name)}</td><td>${esc(p.relation)}</td><td>${esc(p.child)} · ${esc(p.childId)}</td><td>${esc(p.email)}</td><td>${esc(p.notifications)}</td><td>${statusPill(p.status === 'Linked' ? 'Active' : 'Inactive')}</td><td><button class="act" data-parent="${i}" title="View linked child">${icon('eye')}</button></td></tr>`;
        }).join('') || '<tr><td colspan="7" class="empty">No parent records match.</td></tr>';
    };
    $('#parentSearch').oninput = draw; $('#parentStatus').onchange = draw;
    $('#parentRows').onclick = (e) => { const b = closest(e, '[data-parent]'); if (!b) return; const p = DB.parents[Number(b.dataset.parent)];
      openModal({ title: p.name, body: `${kv('Relationship', esc(p.relation))}${kv('Linked child', `${esc(p.child)} · ${esc(p.childId)}`)}${kv('Notifications', esc(p.notifications))}${kv('Access', 'Read-only; linked child only')}`, foot: '<button class="btn btn-outline" data-close>Close</button>' }); };
    $('#linkParent').onclick = () => openModal({
      title: 'Link Parent to Student',
      body: `<form id="parentForm" class="form-grid">
        <div class="field"><label>Parent name</label><input class="input" name="name" required /></div><div class="field"><label>Email</label><input class="input" type="email" name="email" required /></div>
        <div class="field"><label>Relationship</label><select class="select" name="relation"><option>Father</option><option>Mother</option><option>Guardian</option></select></div>
        <div class="field"><label>Child</label><select class="select" name="child">${DB.students.slice(0, 100).map((s) => `<option value="${s.id}|${s.name}">${esc(s.name)} · ${s.id}</option>`).join('')}</select></div></form>`,
      foot: '<button class="btn btn-outline" data-close>Cancel</button><button class="btn btn-primary" id="saveParent">Create link</button>',
      onMount: (r) => ($('#saveParent', r).onclick = () => {
        const f = $<HTMLFormElement>('#parentForm', r), d = formValues(f); if (!d.name.trim() || !d.email.trim()) return toast('Name and email are required', true);
        const [childId, child] = d.child.split('|'); DB.parents.unshift({ id: 'PAR' + (100 + DB.parents.length), name: d.name, email: d.email, relation: d.relation, child, childId, status: 'Pending', notifications: 'None' });
        closeModal(); render(); toast('Parent link created as a demo record');
      }),
    });
  }

  function viewSubscription() {
    const s = DB.subscription;
    const studentPct = Math.round(s.students / s.studentLimit * 100);
    return `${pageHead('Subscription & Payments', 'View this school’s plan, usage and billing history.', 'dashboard')}
    <div class="kpis">
      ${[['Plan', s.plan], ['Status', s.status], ['Renewal', s.renewal], ['Student Usage', `${fmt(s.students)} / ${fmt(s.studentLimit)} (${studentPct}%)`]].map(([l, v]) => `<div class="card kpi"><div><div class="lbl">${l}</div><div class="num" style="font-size:19px">${esc(v)}</div></div></div>`).join('')}
    </div>
    <div class="grid-2">
      <div class="card card-pad"><div class="card-head"><h3>Plan Limits</h3></div><div class="toggle-row"><div class="meta"><strong>Students</strong><small>${fmt(s.students)} of ${fmt(s.studentLimit)}</small></div></div><div class="bar"><i style="width:${studentPct}%"></i></div>
      <div class="toggle-row"><div class="meta"><strong>Storage</strong><small>${esc(s.storage)} of ${esc(s.storageLimit)}</small></div></div></div>
      <div class="card card-pad"><div class="card-head"><h3>Invoice History</h3></div><div class="table-wrap"><table class="tbl"><thead><tr><th>Invoice</th><th>Date</th><th>Amount</th><th>Status</th></tr></thead><tbody>${s.invoices.map((i) => `<tr><td>${i.id}</td><td>${i.date}</td><td>${i.amount}</td><td>${statusPill(i.status)}</td></tr>`).join('')}</tbody></table></div></div>
    </div>
    <p class="muted" style="margin-top:12px">Demo billing data. No payment transaction or platform-wide financial records are available.</p>`;
  }
  function bindSubscription() {}

  function viewAudit() {
    return `${pageHead('Audit History', 'School-level changes and administrative activity.', 'dashboard')}
    <div class="card"><div class="toolbar"><label class="search-box">${icon('search')}<input id="auditSearch" type="search" placeholder="Search user or action…" /></label><span class="pill warn">Demo audit records</span></div>
      <div class="table-wrap"><table class="tbl stack"><thead><tr><th>User</th><th>Role</th><th>Action</th><th>Affected record</th><th>Previous</th><th>Updated</th><th>Date & time</th></tr></thead>
      <tbody id="auditRows">${DB.audit.map((a) => `<tr><td class="name">${esc(a.user)}</td><td>${esc(a.role)}</td><td>${esc(a.action)}</td><td>${esc(a.record)}</td><td>${esc(a.previous)}</td><td>${esc(a.updated)}</td><td>${esc(a.date)}</td></tr>`).join('')}</tbody></table></div>
    </div>`;
  }
  function bindAudit() {
    $('#auditSearch').oninput = (e) => { const q = control(e).value.toLowerCase(); $('#auditRows').innerHTML = DB.audit.filter((a) => `${a.user} ${a.role} ${a.action} ${a.record}`.toLowerCase().includes(q)).map((a) => `<tr><td class="name">${esc(a.user)}</td><td>${esc(a.role)}</td><td>${esc(a.action)}</td><td>${esc(a.record)}</td><td>${esc(a.previous)}</td><td>${esc(a.updated)}</td><td>${esc(a.date)}</td></tr>`).join('') || '<tr><td colspan="7" class="empty">No audit records match.</td></tr>'; };
  }

  function viewContentApprovals() {
    const pending = DB.materials.filter((m) => m.status === 'Draft');
    return `${pageHead('Content Approvals', 'Review teacher submissions before publication.', 'content',
      `<button class="btn btn-outline" id="approvalHistory">${icon('clipboard')}Approval History</button>`)}
      <div class="card"><div class="table-wrap"><table class="tbl stack"><thead><tr><th>Title</th><th>Type</th><th>Audience</th><th>Status</th><th>Actions</th></tr></thead>
      <tbody>${pending.map((m) => { const d = describe(m); return `<tr><td class="name">${esc(m.title)}</td><td>${typeChip(m.type)}</td><td>${d.cls} · ${esc(d.subject)}</td><td>${statusPill('Draft')}</td><td><button class="btn btn-outline btn-sm" data-review="${DB.materials.indexOf(m)}">Review</button></td></tr>`; }).join('') || '<tr><td colspan="5" class="empty">No pending approvals.</td></tr>'}</tbody></table></div></div>
      <p class="muted" style="margin-top:12px">Demo approval queue; backend review and server-side audit history are pending integration.</p>`;
  }
  function bindContentApprovals() {
    $('#approvalHistory').onclick = () => toast('Demo approval history is available in Audit History');
    $$('[data-review]').forEach((b) => (b.onclick = () => {
      const m = DB.materials[Number(b.dataset.review)];
      openModal({ title: `Review — ${m.title}`, wide: true,
        body: `<p class="muted">Submission preview for ${esc(m.title)}.</p>${kv('Audience', `${describe(m).cls} · ${describe(m).subject}`)}${kv('Rights', 'Author and licence metadata pending backend integration')}<div class="field" style="margin-top:14px"><label>Reviewer comment</label><textarea class="textarea" id="reviewComment" placeholder="Comment or rejection reason…"></textarea></div>`,
        foot: '<button class="btn btn-outline" id="requestChanges">Request changes</button><button class="btn btn-outline" id="rejectContent" style="color:var(--red)">Reject</button><button class="btn btn-primary" id="approveContent">Approve & Publish</button>',
        onMount: (r) => {
          const finish = (status: MaterialStatus | '', msg: string) => { closeModal(); if (status) m.status = status; persist(); render(); toast(msg); };
          $('#approveContent', r).onclick = () => finish('Published', 'Content approved and published (demo)');
          $('#rejectContent', r).onclick = () => { if (!$<HTMLTextAreaElement>('#reviewComment', r).value.trim()) return toast('A rejection reason is required', true); finish('Draft', 'Content rejected with reason (demo)'); };
          $('#requestChanges', r).onclick = () => { if (!$<HTMLTextAreaElement>('#reviewComment', r).value.trim()) return toast('Add a change request comment', true); finish('', 'Changes requested (demo)'); };
        } });
    }));
  }

  /* ---------- Router ---------- */
  /** [render view HTML, bind its events, document title] */
  type Route = [view: () => string, bind: (() => void) | null, title: string];
  const ROUTES: Record<string, Route> = {
    dashboard: [viewDashboard, bindDashboard, 'Dashboard'],
    users: [viewUsers, bindUsers, 'Users'],
    school: [viewSchoolProfile, bindSchoolProfile, 'School Profile'],
    parents: [viewParents, bindParents, 'Parent Connect'],
    academic: [viewAcademic, bindAcademic, 'Academic Setup'],
    'academic/classes': [viewClasses, bindClasses, 'Classes'],
    'academic/create-class': [viewCreateClass, bindCreateClass, 'Create Class'],
    content: [viewContent, bindContent, 'Content Library'],
    'content/upload': [viewUpload, bindUpload, 'Upload Material'],
    'content/approvals': [viewContentApprovals, bindContentApprovals, 'Content Approvals'],
    learning: [viewLearning, bindLearning, 'Learning & Activities'],
    reports: [viewReports, bindReports, 'Reports & Analytics'],
    communication: [viewCommunication, bindCommunication, 'Communication'],
    subscription: [viewSubscription, bindSubscription, 'Subscription & Payments'],
    audit: [viewAudit, bindAudit, 'Audit History'],
    settings: [viewSettings, bindSettings, 'System Settings'],
    'settings/roles': [viewSettings, bindSettings, 'Roles & Permissions'],
  };
  /** The route in the URL; an unknown or empty one means the landing page (Dashboard, or the first page the account may open). */
  const currentRoute = () => { const r = location.hash.replace(/^#\/?/, '').split('?')[0]; return ROUTES[r] ? r : landingRoute(); };
  const landingRoute = () => (allowed('dashboard') ? 'dashboard' : AdminAccess.firstAllowed(LANDING_ORDER, access ? access.permissions : AdminAccess.readPermissions({})) ?? 'dashboard');

  /** A control that leads somewhere the account may not go: kept visible, disabled, with the reason. */
  function lockControl(el: HTMLElement, labels: string[]): void {
    const reason = `${labels.join(' or ')} is not granted for your account. Ask your Super Admin.`;
    el.setAttribute('aria-disabled', 'true');
    el.classList.add('is-locked');
    el.title = reason;
    if (el instanceof HTMLButtonElement) el.disabled = true;
    el.onclick = (e) => { e.preventDefault(); e.stopPropagation(); toast(reason, true); };
  }
  /** Locks in-page links and buttons that point to pages the account may not open. */
  function lockDeniedLinks(): void {
    $$<HTMLElement>('[data-go], a[href^="#/"]', view).forEach((el) => {
      const target = (el.dataset.go ?? (el.getAttribute('href') || '').replace(/^#\/?/, '')).split('?')[0];
      if (target && ROUTES[target] && !allowed(target)) lockControl(el, AdminAccess.labelsFor(AdminAccess.required(target)));
    });
  }

  function viewAccessDenied(route: string): string {
    const names = AdminAccess.labelsFor(AdminAccess.required(route)).join(' or ');
    const home = landingRoute();
    return `<div class="card card-pad access-denied" role="alert">
      <span class="ad-ico">${icon('alert')}</span>
      <h1>Access denied</h1>
      <p>This page needs the <strong>${esc(names)}</strong> permission, which your Super Admin has not granted to your account.</p>
      ${allowed(home) ? `<button class="btn btn-primary" data-go="${home}">Go to ${esc(ROUTES[home][2])}</button>` : ''}
    </div>`;
  }
  function viewAccountBlocked(title: string, text: string): string {
    return `<div class="card card-pad access-denied" role="alert">
      <span class="ad-ico">${icon('alert')}</span>
      <h1>${esc(title)}</h1>
      <p>${esc(text)}</p>
      <button class="btn btn-primary" id="blockedLogout">Sign out</button>
    </div>`;
  }

  let lastRoute: string | null = null;
  function render(): void {
    if (!access) {
      view.innerHTML = accessError
        ? viewAccountBlocked('Could not load your permissions', accessError)
        : '<div class="card card-pad access-loading" role="status" aria-live="polite">Loading your permissions…</div>';
      const out = $maybe('#blockedLogout', view);
      if (out) out.onclick = () => AdminSession.logout();
      return;
    }
    if (isSuspended()) {
      view.innerHTML = viewAccountBlocked('Account suspended', 'Your School Admin account is suspended. Contact your Super Admin.');
      $('#blockedLogout', view).onclick = () => AdminSession.logout();
      document.title = 'Account suspended · Learning Universe Admin';
      closeMenu();
      return;
    }
    const r = currentRoute(), [v, b, title] = ROUTES[r];
    const scroll = r === lastRoute ? window.scrollY : 0;
    const permitted = allowed(r);
    view.innerHTML = permitted ? v() : viewAccessDenied(r);
    if (permitted && b) b();
    $$('[data-go]', view).forEach((el) => (el.onclick = () => go(el.dataset.go as string)));
    lockDeniedLinks();
    const top = r.split('/')[0];
    $$('[data-nav]').forEach((a) => a.classList.toggle('active', a.dataset.nav === top));
    document.title = `${permitted ? title : 'Access denied'} · Learning Universe Admin`;
    if (r !== lastRoute) { view.style.animation = 'none'; void view.offsetWidth; view.style.animation = ''; }
    window.scrollTo(0, scroll);
    lastRoute = r;
    closeMenu();
    persist();
  }
  window.addEventListener('hashchange', render);

  /* ---------- Responsive helpers ---------- */
  // On phones, .tbl.stack tables become stacked cards; each cell shows its column name from data-label.
  function labelStackTables(root: ParentNode = view): void {
    $$('table.tbl.stack', root).forEach((t) => {
      const heads = $$('thead th', t).map((th) => (th.textContent || '').trim());
      $$('tbody tr', t).forEach((tr) => ([...tr.children] as HTMLElement[]).forEach((td, i) => {
        if (td.dataset.label !== undefined) return;
        td.dataset.label = heads[i] || '';
        if (td.querySelector('input[type=checkbox]')) td.classList.add('cell-check');
        if (td.querySelector('.actions')) td.classList.add('cell-actions');
      }));
    });
  }
  new MutationObserver(() => labelStackTables()).observe(view, { childList: true, subtree: true });

  // Charts are drawn at a compact size on small screens so their text stays readable; re-draw when crossing the breakpoint.
  let wasCompact = window.innerWidth < 640;
  let resizeT: number | undefined;
  window.addEventListener('resize', () => {
    clearTimeout(resizeT);
    resizeT = setTimeout(() => {
      const c = window.innerWidth < 640;
      if (c !== wasCompact) { wasCompact = c; if (view.querySelector('.chart')) render(); }
      if (window.innerWidth > 860) closeMenu();
    }, 150);
  });

  /** Loads (or re-reads) the account's permissions, then repaints the menu and the page if anything changed. */
  async function loadAccess(): Promise<void> {
    try {
      const next = await AdminAccess.load();
      const changed = JSON.stringify(next) !== JSON.stringify(access);
      access = next; accessError = '';
      if (changed) { paintNav(); render(); }
    } catch (e) {
      // A failed background refresh keeps the last known permissions.
      if (!access) { accessError = e instanceof Error ? e.message : 'Could not load your permissions.'; render(); }
    }
  }
  window.addEventListener('focus', () => { void loadAccess(); });

  if (!location.hash) history.replaceState(null, '', '#/dashboard');
  render();
  void loadAccess().then(() => {
    // Landing on a page this account may not open (e.g. Dashboard access off): go to the first one it may.
    const r = location.hash.replace(/^#\/?/, '').split('?')[0];
    if ((r === '' || r === 'dashboard') && !allowed('dashboard') && landingRoute() !== 'dashboard') { history.replaceState(null, '', '#/' + landingRoute()); render(); }
  });
})();
