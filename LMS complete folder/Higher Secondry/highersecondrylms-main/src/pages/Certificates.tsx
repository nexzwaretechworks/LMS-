import { BadgeCheck, Copy, Printer, QrCode, SearchCheck, ShieldX } from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlsLogo, Empty, Modal, Tabs, Title, useTab } from '../components/ui';
import { BRAND, CERTIFICATES, type Certificate } from '../data/lms';
import { fmtDate, useApp, useSession } from '../state';

/** Address a QR code points to; opens the verification screen for that certificate. */
const verifyUrl = (id: string) => `${window.location.origin}${window.location.pathname}#/verify/${id}`;

function Qr({ text, size = 148 }: { text: string; size?: number }) {
  const [src, setSrc] = useState<string | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    let live = true;
    QRCode.toDataURL(text, { width: size * 2, margin: 1, color: { dark: '#17324D', light: '#FFFFFF' } }).then((u) => live && setSrc(u)).catch(() => live && setErr(true));
    return () => { live = false; };
  }, [text, size]);
  if (err) return <p className="muted">QR code unavailable</p>;
  return src ? <img src={src} width={size} height={size} alt={`QR code to verify certificate ${text.split('/').pop()}`} className="qr" /> : <span className="qr skeleton" style={{ width: size, height: size }} />;
}

function CertificateView({ c }: { c: Certificate }) {
  const { user } = useApp();
  return (
    <div className="certificate">
      <header><AlsLogo size={54} /><div><b>{BRAND.full}</b><strong>{BRAND.level}</strong><small>{BRAND.subtitle}</small></div></header>
      <p className="cert-line">This is to certify that</p>
      <h2>{user.name}</h2>
      <p className="cert-line">has successfully completed</p>
      <h3>{c.title}</h3>
      <dl className="kv cert-kv"><div><dt>Grade</dt><dd>{c.grade}</dd></div><div><dt>Issued</dt><dd>{fmtDate(c.issued)}</dd></div><div><dt>Issued by</dt><dd>{c.by}</dd></div></dl>
      <footer><Qr text={verifyUrl(c.id)} size={110} /><span><b>Certificate ID</b>{c.id}<small>Scan the QR code or enter the ID at {BRAND.name} certificate verification.</small></span></footer>
    </div>
  );
}

const TABS = [['mine', 'My Certificates'], ['verify', 'Verify a Certificate']] as const;

export function CertificatesPage() {
  const [tab, setTab] = useTab(['mine', 'verify'] as const, 'mine');
  const { setToast } = useSession();
  const [open, setOpen] = useState<Certificate | null>(null);
  const [code, setCode] = useState('');
  const go = useNavigate();
  const check = (e: FormEvent) => { e.preventDefault(); const id = code.trim().toUpperCase(); if (id) go(`/verify/${encodeURIComponent(id)}`); };
  return (
    <>
      <Title>Certificates</Title>
      <Tabs items={TABS} value={tab} onChange={setTab} />
      {tab === 'mine' && (
        <div className="cert-grid">
          {CERTIFICATES.map((c) => (
            <article key={c.id} className="card cert-card">
              <Qr text={verifyUrl(c.id)} size={96} />
              <div className="grow"><h3>{c.title}</h3><p className="muted">{c.by} • {fmtDate(c.issued)}</p><p><span className="pill green"><BadgeCheck size={14} /> Verified</span> <span className="mono">{c.id}</span></p>
                <div className="finish left"><button className="btn sm" onClick={() => setOpen(c)}>View certificate</button><button className="btn soft sm" onClick={() => { void navigator.clipboard?.writeText(verifyUrl(c.id)); setToast('Verification link copied'); }}><Copy size={16} /> Copy link</button></div>
              </div>
            </article>
          ))}
        </div>
      )}
      {tab === 'verify' && (
        <div className="split">
          <form className="card pad form" onSubmit={check}>
            <h2><SearchCheck size={22} /> Verify a certificate</h2>
            <p className="muted">Enter the certificate ID printed below the QR code, or scan the QR code with any phone camera — it opens this verification screen directly.</p>
            <label>Certificate ID<input value={code} onChange={(e) => setCode(e.target.value)} placeholder="e.g. ALS-CERT-25-M2X8P" autoCapitalize="characters" /></label>
            <div><button className="btn" disabled={!code.trim()}>Verify</button></div>
          </form>
          <section className="card pad"><h2><QrCode size={22} /> How QR verification works</h2><ol className="rules"><li>Every ALS certificate carries a unique ID and QR code.</li><li>Scanning the code opens the ALS verification page for that ID.</li><li>The page confirms the holder, programme, grade and issue date.</li></ol></section>
        </div>
      )}
      {open && <Modal title="Certificate" onClose={() => setOpen(null)}><CertificateView c={open} /><div className="finish no-print"><button className="btn" onClick={() => window.print()}><Printer size={18} /> Print / Save as PDF</button></div></Modal>}
    </>
  );
}

export function VerifyPage() {
  const { user } = useApp();
  const id = decodeURIComponent(useParams().id ?? '').toUpperCase();
  const c = CERTIFICATES.find((x) => x.id === id);
  return (
    <>
      <Title back="/certificates?tab=verify">Certificate verification</Title>
      {c ? (
        <section className="card pad verify ok">
          <BadgeCheck size={46} />
          <div><h2>Valid certificate</h2><p>Issued by {c.by} to <b>{user.name}</b>.</p>
            <dl className="kv"><div><dt>Certificate ID</dt><dd className="mono">{c.id}</dd></div><div><dt>Programme</dt><dd>{c.title}</dd></div><div><dt>Grade</dt><dd>{c.grade}</dd></div><div><dt>Issued</dt><dd>{fmtDate(c.issued)}</dd></div></dl>
          </div>
        </section>
      ) : (
        <section className="card pad verify bad"><ShieldX size={46} /><div><h2>No certificate found</h2><p>“{id}” does not match any ALS certificate. Check the ID and try again, or contact the school office.</p><Link className="btn soft" to="/certificates?tab=verify">Try another ID</Link></div></section>
      )}
      {!CERTIFICATES.length && <Empty title="No certificates issued yet" />}
    </>
  );
}
