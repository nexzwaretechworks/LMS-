// Inline line icons (24px grid, stroke = currentColor).
const wrap = (d) =>
  `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

export const ICONS = {
  shield: wrap('<path d="M12 3l7 3v5c0 4.6-3 8.4-7 10-4-1.6-7-5.4-7-10V6l7-3z"/><path d="M9 12l2 2 4-4"/>'),
  school: wrap('<path d="M3 21h18"/><path d="M5 21V10l7-5 7 5v11"/><path d="M10 21v-5h4v5"/><path d="M12 5V2l3 1.5L12 5"/>'),
  teacher: wrap('<rect x="3" y="4" width="13" height="10" rx="1.5"/><path d="M7 18l2.5-4M13 18l-2.5-4"/><circle cx="19" cy="9" r="2"/><path d="M16.5 20c.4-2.3 1.3-4 2.5-4s2.1 1.7 2.5 4"/>'),
  student: wrap('<path d="M2 9l10-5 10 5-10 5-10-5z"/><path d="M6 11v5c3 2.5 9 2.5 12 0v-5"/><path d="M22 9v6"/>'),
  parent: wrap('<circle cx="8" cy="7" r="3"/><circle cx="17" cy="9" r="2.2"/><path d="M2.5 20c.6-3.6 2.8-6 5.5-6s4.9 2.4 5.5 6"/><path d="M14.3 15.2c.8-.8 1.7-1.2 2.7-1.2 2.1 0 3.7 2 4.1 5"/>'),
  pen: wrap('<path d="M4 20l4-1 11-11-3-3L5 16l-1 4z"/><path d="M14 6l3 3"/><path d="M18 14l1.2 2.4L22 17.5l-2.8 1.1L18 21l-1.2-2.4-2.3-1.1 2.3-1.1z"/>'),
  login: wrap('<path d="M15 3h3a2 2 0 012 2v14a2 2 0 01-2 2h-3"/><path d="M10 17l5-5-5-5"/><path d="M15 12H3"/>'),
  chevron: wrap('<path d="M6 9l6 6 6-6"/>'),
  arrow: wrap('<path d="M5 12h14"/><path d="M13 6l6 6-6 6"/>'),
  plug: wrap('<path d="M9 2v5M15 2v5"/><path d="M6 7h12v4a6 6 0 01-12 0V7z"/><path d="M12 17v5"/>'),
  menu: wrap('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  close: wrap('<path d="M6 6l12 12M18 6L6 18"/>'),
  // feature icons
  ai: wrap('<rect x="5" y="7" width="14" height="12" rx="3"/><path d="M12 3v4"/><circle cx="9.5" cy="13" r="1"/><circle cx="14.5" cy="13" r="1"/><path d="M2 12v3M22 12v3"/>'),
  live: wrap('<rect x="2" y="6" width="14" height="12" rx="2"/><path d="M16 10l6-3v10l-6-3"/>'),
  quiz: wrap('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 114 2c-.9.6-1.5 1.2-1.5 2.2"/><path d="M12 17h.01"/>'),
  chart: wrap('<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>'),
  trophy: wrap('<path d="M8 4h8v5a4 4 0 01-8 0V4z"/><path d="M8 6H4v1a4 4 0 004 4M16 6h4v1a4 4 0 01-4 4"/><path d="M12 13v4M8 21h8M9 17h6"/>'),
  layers: wrap('<path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 13l9 5 9-5"/>'),
  check: wrap('<path d="M20 6L9 17l-5-5"/>'),
  link: wrap('<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/>'),
  certificate: wrap('<rect x="3" y="4" width="18" height="12" rx="2"/><circle cx="12" cy="17" r="3"/><path d="M10.5 19.5L10 23l2-1 2 1-.5-3.5"/><path d="M7 8h10M7 11h6"/>'),
  lang: wrap('<path d="M4 5h8M8 3v2M6 5c0 4 2 7 6 8"/><path d="M10 5c-.5 3-2.5 6-6 8"/><path d="M13 21l4-9 4 9M14.5 18h5"/>'),
  mail: wrap('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>'),
  phone: wrap('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z"/>'),
  pin: wrap('<path d="M12 21s7-6.2 7-12a7 7 0 10-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/>'),
};
