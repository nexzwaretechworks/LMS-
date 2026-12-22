/** Builds a small text-only PDF in the browser, used for the sample chapter notes. */

const clean = (s: string) =>
  s.replace(/\$/g, '').replace(/\^2/g, '²').replace(/\^3/g, '³').replace(/[−–]/g, '-').replace(/×/g, 'x').replace(/÷/g, '/')
    .replace(/[αβ√≤≥±]/g, (c) => ({ α: 'alpha', β: 'beta', '√': 'sqrt ', '≤': '<=', '≥': '>=', '±': '+/-' })[c] ?? c)
    // The standard PDF fonts only cover Latin-1.
    .replace(/[^\x20-\x7e\xa0-\xff]/g, '');
const escape = (s: string) => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');

function wrap(text: string, width = 78): string[] {
  const out: string[] = [];
  for (const para of clean(text).split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/)) {
      if (line && (line + ' ' + word).length > width) { out.push(line); line = word; } else line = line ? `${line} ${word}` : word;
    }
    out.push(line);
  }
  return out;
}

/** Each page is a title and a list of paragraphs. Returns the PDF and the plain text of each page. */
export function makePdf(pages: { title: string; lines: string[] }[]): { blob: Blob; text: string[] } {
  const objects: string[] = [];
  const add = (body: string) => { objects.push(body); return objects.length; };
  const font = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const bold = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const pagesId = objects.length + 1 + pages.length * 2;
  const kids: number[] = [];
  const text: string[] = [];
  for (const [i, p] of pages.entries()) {
    const lines = p.lines.flatMap((l) => [...wrap(l), '']);
    text.push([p.title, ...p.lines].map(clean).join('\n'));
    const ops = [`BT /F2 20 Tf 56 780 Td (${escape(clean(p.title))}) Tj ET`, 'BT /F1 12 Tf 56 744 Td 16 TL'];
    for (const l of lines.slice(0, 42)) ops.push(`(${escape(l)}) Tj T*`);
    ops.push('ET', `BT /F1 9 Tf 56 40 Td (Page ${i + 1} of ${pages.length}) Tj ET`);
    const stream = ops.join('\n');
    const content = add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    kids.push(add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 595 842] /Contents ${content} 0 R /Resources << /Font << /F1 ${font} 0 R /F2 ${bold} 0 R >> >> >>`));
  }
  add(`<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] /Count ${kids.length} >>`);
  const catalog = add(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);

  // Byte offsets: every character used is one byte in Latin-1.
  let out = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((body, i) => { offsets.push(out.length); out += `${i + 1} 0 obj\n${body}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root ${catalog} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  const bytes = new Uint8Array(out.length);
  for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xff;
  return { blob: new Blob([bytes], { type: 'application/pdf' }), text };
}
