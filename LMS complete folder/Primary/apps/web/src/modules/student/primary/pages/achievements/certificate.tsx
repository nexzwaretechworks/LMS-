import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import type { Certificate } from '@als/api-client';
import { formatDate } from '@/modules/student/common/format';

/** The public page the QR code opens. It shows only what the verify API returns (valid / revoked / not found). */
export const verifyUrl = (code: string) => `${window.location.origin}/certificates/verify/${encodeURIComponent(code)}`;

const qrOf = (code: string, width: number) => QRCode.toDataURL(verifyUrl(code), { margin: 1, width, errorCorrectionLevel: 'M', color: { dark: '#2b1055', light: '#ffffff' } });

function useQr(code: string) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    qrOf(code, 220).then((s) => live && setSrc(s)).catch(() => live && setSrc(null));
    return () => {
      live = false;
    };
  }, [code]);
  return src;
}

/** Certificate shown in the modal. Text comes from the API and is rendered as text. */
export function CertificateCard({ cert }: { cert: Certificate }) {
  const qr = useQr(cert.verifyCode);
  return (
    <figure className="als-cert" aria-label={`${cert.title} certificate`}>
      <div className="als-cert-inner">
        <p className="als-cert-kicker">Certificate of Achievement</p>
        <p className="als-cert-title">{cert.title}</p>
        <p className="als-cert-small">This certificate is proudly presented to</p>
        <p className="als-cert-name">{cert.studentName}</p>
        <p className="als-cert-small">{cert.detail}</p>
        <p className="als-cert-small">
          Issued on {formatDate(cert.issuedAt)} • {cert.schoolName} • ALS
        </p>
        <div className="als-cert-verify">
          {qr ? <img src={qr} alt={`QR code to check this certificate, code ${cert.verifyCode}`} width={110} height={110} /> : <span className="als-cert-qr-wait">QR…</span>}
          <span>
            Scan to check it is real
            <br />
            <a href={verifyUrl(cert.verifyCode)} target="_blank" rel="noopener noreferrer">
              Code: {cert.verifyCode}
            </a>
          </span>
        </div>
      </div>
    </figure>
  );
}

/** PNG download: the demo's canvas certificate, now with the student's real name, school and the QR code. */
export async function downloadCertificate(cert: Certificate) {
  const c = document.createElement('canvas');
  c.width = 1400;
  c.height = 990;
  const g = c.getContext('2d');
  if (!g) return;
  g.fillStyle = '#fffaf0';
  g.fillRect(0, 0, c.width, c.height);
  g.lineWidth = 28;
  g.strokeStyle = '#7c3aed';
  g.strokeRect(30, 30, c.width - 60, c.height - 60);
  g.lineWidth = 6;
  g.strokeStyle = '#f5b301';
  g.strokeRect(70, 70, c.width - 140, c.height - 140);
  g.textAlign = 'center';
  const text = (t: string, y: number, font: string, color: string) => {
    g.fillStyle = color;
    g.font = font;
    g.fillText(t, c.width / 2, y, c.width - 220);
  };
  text('Certificate of Achievement', 220, 'bold 84px Fredoka, Nunito, Arial, sans-serif', '#2b1055');
  text(cert.title, 315, 'bold 54px Fredoka, Nunito, Arial, sans-serif', '#7c3aed');
  text('This certificate is proudly presented to', 415, '36px Nunito, Arial, sans-serif', '#475569');
  text(cert.studentName, 525, 'bold 88px Fredoka, Nunito, Arial, sans-serif', '#1e144a');
  text(cert.detail, 600, '36px Nunito, Arial, sans-serif', '#475569');
  text(`Issued on ${formatDate(cert.issuedAt)}  •  ${cert.schoolName}  •  ALS`, 680, '32px Nunito, Arial, sans-serif', '#475569');
  const qr = new Image();
  qr.src = await qrOf(cert.verifyCode, 200);
  await qr.decode();
  g.drawImage(qr, c.width / 2 - 100, 710, 200, 200);
  text(`Check at ${verifyUrl(cert.verifyCode).replace(/^https?:\/\//, '')}`, 945, '24px Nunito, Arial, sans-serif', '#64748b');
  const a = document.createElement('a');
  a.download = `Certificate - ${cert.title.replace(/\s*–\s*/g, ' - ').replace(/[^\w\s-]/g, '')}.png`;
  a.href = c.toDataURL('image/png');
  document.body.appendChild(a);
  a.click();
  a.remove();
}
