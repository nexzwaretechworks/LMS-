// Writes apps/web/public/mock-media/worksheet.pdf: a one-page sample worksheet (hand-built PDF, no dependencies).
import fs from 'node:fs';
const lines = ['ALS sample worksheet - Addition', '', '1)  23 + 14 = ____', '2)  45 + 32 = ____', '3)  56 + 21 = ____', '4)  34 + 52 = ____', '5)  61 + 27 = ____', '', 'Name: ______________________   Class: ______'];
const text = lines.map((l, i) => `BT /F1 ${i === 0 ? 22 : 16} Tf 72 ${740 - i * 34} Td (${l.replace(/[()\\]/g, '\\$&')}) Tj ET`).join('\n');
const objs = [
  '<< /Type /Catalog /Pages 2 0 R >>',
  '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
  '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
  `<< /Length ${Buffer.byteLength(text)} >>\nstream\n${text}\nendstream`,
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
];
let pdf = '%PDF-1.4\n';
const offsets = [];
objs.forEach((o, i) => {
  offsets.push(Buffer.byteLength(pdf));
  pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
});
const xref = Buffer.byteLength(pdf);
pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
fs.writeFileSync('apps/web/public/mock-media/worksheet.pdf', pdf);
console.log('wrote worksheet.pdf', pdf.length, 'bytes');
