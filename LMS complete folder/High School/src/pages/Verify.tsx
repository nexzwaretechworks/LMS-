import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Logo } from '../components/Art';
import { Field, Loading, Notice, Problem } from '../components/ui';
import { fullDate, useLoad } from '../state';

type Check = { result: 'valid'; id: string; holder: string; title: string; date: string; school: string } | { result: 'withdrawn'; on: string } | { result: 'not_found' };

/** Public page behind the QR code on every certificate. */
export function VerifyPage() {
  const { id = '' } = useParams();
  const go = useNavigate();
  const [code, setCode] = useState(id);
  useEffect(() => setCode(id), [id]);
  const { data: r, error, reload } = useLoad<Check>(id ? `/public/certificates/${encodeURIComponent(id)}` : null);
  const send = (e: FormEvent) => { e.preventDefault(); const c = code.trim().toUpperCase(); if (!c) return; if (c === id) void reload(); else go(`/verify/${encodeURIComponent(c)}`); };
  return (
    <main className="bare">
      <Logo />
      <h1>Certificate check</h1>
      {id && !r && !error && <Loading />}
      {error && !r && <Problem text={error} retry={reload} />}
      {r?.result === 'valid' && (
        <>
          <Notice kind="good"><b>This certificate is genuine.</b> It was issued by {r.school} and has not been changed or withdrawn.</Notice>
          <dl className="card facts">{[['Awarded to', r.holder], ['For', r.title], ['Date', fullDate(r.date)], ['Issued by', r.school], ['Certificate ID', r.id]].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          <p>Compare these details with the certificate you were shown.</p>
        </>
      )}
      {r?.result === 'withdrawn' && <Notice kind="warn"><b>This certificate was withdrawn on {fullDate(r.on)}.</b> It is no longer valid. Contact the school that issued it.</Notice>}
      {r?.result === 'not_found' && <Notice kind="bad"><b>We could not find this certificate.</b> Check the ID for typing mistakes. If it still fails, do not accept the certificate until the school confirms it.</Notice>}
      <form className="card pad form" onSubmit={send}>
        <Field label={id ? 'Check another certificate ID' : 'Certificate ID'}><input value={code} placeholder="LU-XXXX-XXXX-XXXX" autoCapitalize="characters" spellCheck={false} onChange={(e) => setCode(e.target.value)} /></Field>
        <button className="btn">Check</button>
      </form>
      <p className="muted">To protect students, this page does not show class, school ID, contact details or marks.</p>
    </main>
  );
}
