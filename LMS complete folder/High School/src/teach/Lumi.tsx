import { useState } from 'react';
import { call } from '../api';
import { Chips, Empty, Field, Rich, Wait } from '../components/ui';
import { useAction, useLoad, when } from '../state';

interface Item { id: string; kind: 'help' | 'report' | 'wellbeing'; question: string; answer: string | null; reply: string | null; at: string; replied_at: string | null; replied_by: string | null; student: string; class: string; subject: string | null }
const KIND = { help: ['violet-pill', 'Wants help'], report: ['amber', 'Reported answer'], wellbeing: ['red', 'May need support'] } as const;

/** Questions students sent on from Ask Lumi. Wellbeing concerns reach only the school's wellbeing lead. */
export function LumiTeach() {
  const { data, error, reload } = useLoad<Item[]>('/teach/lumi');
  const [show, setShow] = useState<'open' | 'done'>('open');
  const list = (data ?? []).filter((q) => (show === 'done') === !!q.replied_at);
  const open = (data ?? []).filter((q) => !q.replied_at).length;
  return (
    <>
      <h1>Lumi Questions</h1>
      <Chips label="Show" value={show} onChange={setShow} items={[['open', `Waiting (${open})`], ['done', 'Answered']]} />
      {!data ? <Wait error={error} retry={reload} /> : list.length ? list.map((q) => <Card key={q.id} q={q} done={reload} />) : <Empty title={show === 'open' ? 'Nothing is waiting' : 'Nothing answered yet'} />}
    </>
  );
}

function Card({ q, done }: { q: Item; done: () => Promise<void> }) {
  const a = useAction();
  const [reply, setReply] = useState('');
  const help = q.kind === 'help';
  return (
    <section className="card pad">
      <header className="head"><h2>{q.student}, {q.class}</h2><span className={`pill ${KIND[q.kind][0]}`}>{KIND[q.kind][1]}</span></header>
      <p className="muted">{q.subject ? `${q.subject} • ` : ''}{when(q.at)}</p>
      <div className="bub-q"><b>Student:</b> <Rich text={q.question} /></div>
      {q.answer && <div className="bub-q pre"><b>Lumi:</b> <Rich text={q.answer} /></div>}
      {q.reply ? <p className="gap pre"><b>{q.replied_by}, {when(q.replied_at!)}:</b> {q.reply}</p> : (
        <form className="form gap" onSubmit={(e) => { e.preventDefault(); void a.run(async () => { await call('POST', `/teach/lumi/${q.id}/reply`, { reply }); await done(); }, help ? 'Reply sent to the student.' : 'Saved.'); }}>
          <Field label={help ? `Your reply to ${q.student}` : 'What was done'} hint={help ? undefined : 'This is the school’s own record. The student does not see it.'}><textarea rows={3} maxLength={4000} value={reply} onChange={(e) => setReply(e.target.value)} /></Field>
          {a.error && <p className="form-error" role="alert">{a.error}</p>}
          <button className="btn sm" disabled={a.busy}>{help ? 'Send reply' : 'Save and close'}</button>
        </form>
      )}
    </section>
  );
}
