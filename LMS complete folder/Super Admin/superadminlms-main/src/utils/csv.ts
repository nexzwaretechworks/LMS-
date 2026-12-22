type Cell = string | number;

function escapeCell(value: Cell): string {
  let text = String(value);
  // Stop spreadsheets from running text cells as formulas.
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(columns: { key: string; label: string }[], rows: Record<string, Cell>[]): string {
  const lines = [
    columns.map((c) => escapeCell(c.label)),
    ...rows.map((r) => columns.map((c) => escapeCell(r[c.key] ?? ''))),
  ];
  return lines.map((l) => l.join(',')).join('\r\n');
}

export function downloadCsv(filename: string, csv: string) {
  // The byte order mark lets Excel read UTF-8 correctly.
  const url = URL.createObjectURL(new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
