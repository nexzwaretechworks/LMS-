import { CalendarClock, Hourglass, Plus, Sparkles, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { SubjectIcon } from '../components/Art';
import { Bar, Box, Empty, Modal, Stat, Tabs, Title, useTab } from '../components/ui';
import { examCatalog } from '../data/lms';
import { SUBJECT_NAMES, type SubjectId } from '../data/subjects';
import { dayPlus, fmtDate, fmtMin, today, toDate, useApp, useSession, type Task } from '../state';

const TABS = [['my', 'My Plan'], ['week', 'Weekly Plan'], ['month', 'Monthly Plan'], ['goals', 'Subject Goals'], ['exams', 'Exam Prep'], ['custom', 'Custom Plan']] as const;
const daysTo = (d: string) => Math.round((toDate(d).getTime() - toDate(today()).getTime()) / 86400000);

function TaskRow({ t, remove, showDate }: { t: Task; remove?: boolean; showDate?: boolean }) {
  const app = useApp();
  const late = !t.done && t.date < today();
  return (
    <div className={`task${t.done ? ' done' : ''}`}>
      <Box on={t.done} label={t.title} onClick={() => app.editTask(t.id, { done: !t.done })} />
      <span className="grow">{t.title}{(t.sid || showDate || t.kind === 'revision') && <small className="task-meta">{t.sid ? SUBJECT_NAMES[t.sid] : ''}{t.kind === 'revision' ? ' • Exam revision' : ''}{showDate ? ` • ${late ? 'was due' : 'due'} ${fmtDate(t.date)}` : ''}</small>}</span>
      {late && <span className="pill red">Overdue</span>}
      <span className="num">{t.minutes} min</span>
      {remove && <button onClick={() => app.removeTask(t.id)} aria-label={`Remove ${t.title}`}><Trash2 size={18} /></button>}
    </div>
  );
}

function NewTask() {
  const app = useApp();
  const { setToast } = useSession();
  const [title, setTitle] = useState('');
  const [sid, setSid] = useState<SubjectId | ''>('');
  const [date, setDate] = useState(today());
  const [minutes, setMinutes] = useState(60);
  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) { setToast('Write what you will study'); return; }
    app.addTask({ date, title: `${sid ? `${SUBJECT_NAMES[sid]}: ` : ''}${title.trim()}`, minutes, sid: sid || undefined, kind: 'study' });
    setTitle('');
    setToast(`Task added for ${fmtDate(date)}`);
  };
  return (
    <form className="card pad new-task" onSubmit={add}>
      <h3><Plus size={18} /> New task</h3>
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="What will you study?" aria-label="Task" maxLength={80} />
      <select value={sid} onChange={(e) => setSid(e.target.value as SubjectId | '')} aria-label="Subject"><option value="">No subject</option>{app.subjects.map((s) => <option key={s} value={s}>{SUBJECT_NAMES[s]}</option>)}</select>
      <input type="date" value={date} min={today()} onChange={(e) => setDate(e.target.value || today())} aria-label="Deadline" />
      <select value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} aria-label="Time">{[15, 30, 45, 60, 90, 120, 180].map((m) => <option key={m} value={m}>{m} min</option>)}</select>
      <button className="btn">Add Task</button>
    </form>
  );
}

function SubjectGoals() {
  const app = useApp();
  const { patch } = useSession();
  const since = dayPlus(-((new Date().getDay() + 6) % 7)); // Monday
  return (
    <section className="card pad">
      <h2>Weekly hours by subject</h2>
      <p className="muted">Set a weekly target for each subject. Finished planner tasks tagged with the subject count towards it (week from {fmtDate(since)}).</p>
      <div className="goal-rows">{app.subjects.map((s) => {
        const goal = app.data.subjectGoals[s] ?? 4;
        const mins = app.data.tasks.filter((t) => t.sid === s && t.done && t.date >= since && t.date <= dayPlus(6, toDate(since))).reduce((n, t) => n + t.minutes, 0);
        const pct = Math.min(100, Math.round((mins / (goal * 60)) * 100));
        return (
          <div className="goal-row2" key={s}>
            <SubjectIcon id={s} size={26} /><b>{SUBJECT_NAMES[s]}</b>
            <Bar value={pct} tone={pct >= 100 ? 'b-green' : 'b-brand'} />
            <span className="num">{fmtMin(mins)} / {goal}h</span>
            <label className="goal-input">Target<input type="number" min={1} max={30} value={goal} onChange={(e) => { const v = Math.min(30, Math.max(1, Number(e.target.value) || 1)); patch((d) => ({ subjectGoals: { ...d.subjectGoals, [s]: v } })); }} aria-label={`${SUBJECT_NAMES[s]} weekly hours`} />h</label>
          </div>
        );
      })}</div>
    </section>
  );
}

function ExamPrep() {
  const app = useApp();
  const { setToast } = useSession();
  const exams = examCatalog(app.cls, app.stream, app.subjects).filter((e) => e.type === 'scheduled' && e.opens && e.closes! >= today());
  const build = (id: string) => {
    const e = exams.find((x) => x.id === id)!;
    const days = Math.max(1, daysTo(e.opens!));
    const chapters = e.sids.flatMap((s) => app.chapters(s).map((c, i) => ({ s, c, p: app.chapterPct(s, i + 1) }))).sort((a, b) => a.p - b.p);
    const plan = Array.from({ length: Math.min(days, 10) }, (_, i) => { const c = chapters[i % chapters.length]; return { date: dayPlus(i), title: `Revise for ${e.title.split(' – ')[0]}: ${SUBJECT_NAMES[c.s]} – ${c.c}`, minutes: 45, sid: c.s, kind: 'revision' as const }; });
    const fresh = plan.filter((p) => !app.data.tasks.some((t) => t.date === p.date && t.title === p.title));
    fresh.forEach(app.addTask);
    setToast(fresh.length ? `${fresh.length} revision tasks added` : 'This schedule is already in your plan');
  };
  const rev = app.data.tasks.filter((t) => t.kind === 'revision' && t.date >= today()).sort((a, b) => a.date.localeCompare(b.date));
  return (
    <div className="split">
      <div className="rows">
        {exams.map((e) => { const n = daysTo(e.opens!); return (
          <div className="row-card" key={e.id}>
            <CalendarClock size={26} className="t-blue" />
            <span className="grow"><b>{e.title}</b><small>{n <= 0 ? `Open now • closes ${fmtDate(e.closes!)}` : `Opens ${fmtDate(e.opens!)} • ${n} day${n > 1 ? 's' : ''} to go`} • {e.sids.map((s) => SUBJECT_NAMES[s]).join(', ')}</small></span>
            <button className="chip" onClick={() => build(e.id)}><Sparkles size={16} /><span>Build revision plan</span></button>
          </div>
        ); })}
        {!exams.length && <Empty title="No upcoming exams" />}
      </div>
      <section className="card pad"><h2>Revision schedule</h2>{rev.map((t) => <TaskRow key={t.id} t={t} showDate remove />)}{!rev.length && <p className="muted">Build a plan from an upcoming exam to see it here.</p>}</section>
    </div>
  );
}

function AddTask({ date }: { date: string }) {
  const app = useApp();
  const [title, setTitle] = useState('');
  const [minutes, setMinutes] = useState(60);
  const add = (e: FormEvent) => { e.preventDefault(); if (!title.trim()) return; app.addTask({ date, title: title.trim(), minutes }); setTitle(''); };
  return (
    <form className="add-task" onSubmit={add}>
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Add a task" aria-label="Task" maxLength={80} />
      <select value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} aria-label="Time">{[15, 30, 45, 60, 90, 120, 180].map((m) => <option key={m} value={m}>{m} min</option>)}</select>
      <button className="btn soft" aria-label="Add task"><Plus size={20} /> Add</button>
    </form>
  );
}

function EditPlan({ onClose }: { onClose: () => void }) {
  const app = useApp();
  const { patch } = useSession();
  const { week } = app.data;
  return (
    <Modal title="Edit Plan" onClose={onClose}>
      <h3>Today</h3>
      {app.todayTasks.map((t) => <div className="edit-task" key={t.id}><input value={t.title} aria-label="Task" maxLength={80} onChange={(e) => app.editTask(t.id, { title: e.target.value })} /><input type="number" min={5} max={480} step={5} value={t.minutes} aria-label="Minutes" onChange={(e) => app.editTask(t.id, { minutes: Math.min(480, Math.max(0, Number(e.target.value))) })} /><button onClick={() => app.removeTask(t.id)} aria-label={`Remove ${t.title}`}><Trash2 size={20} /></button></div>)}
      <AddTask date={today()} />
      <h3>Weekly goal</h3>
      <div className="two">
        <label>Chapters<input type="number" min={1} max={20} value={week.chapters} onChange={(e) => { const chapters = Math.min(20, Math.max(1, Number(e.target.value))); patch((d) => ({ week: { ...d.week, chapters } })); }} /></label>
        <label>Practice tests<input type="number" min={1} max={20} value={week.tests} onChange={(e) => { const tests = Math.min(20, Math.max(1, Number(e.target.value))); patch((d) => ({ week: { ...d.week, tests } })); }} /></label>
      </div>
      <div className="finish"><button className="btn" onClick={onClose}>Done</button></div>
    </Modal>
  );
}

function Month() {
  const app = useApp();
  const [offset, setOffset] = useState(0);
  const [day, setDay] = useState(today());
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7;
  const tasks = app.data.tasks.filter((t) => t.date === day);
  return (
    <div className="month">
      <section className="card pad">
        <header><button className="chip" onClick={() => setOffset(offset - 1)}>Previous</button><h2>{first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</h2><button className="chip" onClick={() => setOffset(offset + 1)}>Next</button></header>
        <div className="cal">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <b key={d}>{d}</b>)}
          {Array.from({ length: lead }, (_, i) => <span key={`e${i}`} />)}
          {Array.from({ length: days }, (_, i) => { const d = dayPlus(i, first); const n = app.data.tasks.filter((t) => t.date === d).length; return <button key={d} className={`${d === day ? 'on ' : ''}${d === today() ? 'today' : ''}`} onClick={() => setDay(d)} aria-label={`${fmtDate(d)}, ${n} tasks`}>{i + 1}{n > 0 && <i>{n}</i>}</button>; })}
        </div>
      </section>
      <section className="card pad"><h2>{fmtDate(day)}</h2>{tasks.map((t) => <TaskRow key={t.id} t={t} />)}{!tasks.length && <p className="muted">No tasks for this day.</p>}<AddTask date={day} /></section>
    </div>
  );
}

function Custom() {
  const app = useApp();
  const { setToast } = useSession();
  const [picked, setPicked] = useState(app.subjects.slice(0, 2));
  const [days, setDays] = useState(7);
  const [minutes, setMinutes] = useState(60);
  // Unfinished chapters of the chosen subjects, taken in turn so subjects alternate.
  const lists = picked.map((s) => app.chapters(s).map((name, i) => ({ s, name, p: app.chapterPct(s, i + 1) })).filter((c) => c.p < 100));
  const order = Array.from({ length: Math.max(0, ...lists.map((l) => l.length)) }, (_, i) => lists.map((l) => l[i])).flat().filter((x) => !!x);
  const plan = order.slice(0, days * 2).map((c, i) => ({ date: dayPlus(1 + (i % days)), title: `${SUBJECT_NAMES[c.s]}: ${c.name}`, minutes }));
  const save = () => {
    const fresh = plan.filter((p) => !app.data.tasks.some((t) => t.date === p.date && t.title === p.title));
    fresh.forEach(app.addTask);
    setToast(fresh.length ? `${fresh.length} tasks added to your plan` : 'These tasks are already in your plan');
  };
  return (
    <section className="card pad custom">
      <h2>Build a plan</h2>
      <fieldset><legend>Subjects</legend>{app.subjects.map((s) => <label key={s}><input type="checkbox" checked={picked.includes(s)} onChange={(e) => setPicked(e.target.checked ? [...picked, s] : picked.filter((x) => x !== s))} /> {SUBJECT_NAMES[s]}</label>)}</fieldset>
      <div className="two"><label>Days<select value={days} onChange={(e) => setDays(Number(e.target.value))}>{[3, 5, 7, 14].map((d) => <option key={d} value={d}>{d} days</option>)}</select></label><label>Time per chapter<select value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>{[30, 45, 60, 90].map((d) => <option key={d} value={d}>{d} min</option>)}</select></label></div>
      {plan.length ? <><h3>Preview</h3><ul className="preview">{[...plan].sort((a, b) => a.date.localeCompare(b.date)).map((p) => <li key={p.date + p.title}><span>{fmtDate(p.date)}</span>{p.title}</li>)}</ul><button className="btn" onClick={save}>Add to My Plan</button></> : <p className="muted">Choose a subject with unfinished chapters.</p>}
    </section>
  );
}

export function PlannerPage() {
  const app = useApp();
  const [tab, setTab] = useTab(['my', 'week', 'month', 'goals', 'exams', 'custom'] as const, 'my');
  const [edit, setEdit] = useState(false);
  const total = app.todayTasks.reduce((s, t) => s + t.minutes, 0);
  const { week } = app.data;
  const overdue = app.data.tasks.filter((t) => !t.done && t.date < today()).sort((a, b) => b.date.localeCompare(a.date));
  const upcoming = app.data.tasks.filter((t) => !t.done && t.date > today()).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6);
  const doneToday = app.todayTasks.filter((t) => t.done).length;
  const weekList = app.data.tasks.filter((t) => t.date >= dayPlus(-6) && t.date <= today());
  return (
    <>
      <Title>Study Planner</Title>
      <Tabs items={TABS} value={tab} onChange={setTab} />
      {tab === 'my' && (
        <>
          <div className="stat-row four">
            <Stat label="Done today" value={`${doneToday} / ${app.todayTasks.length}`} tone="blue" />
            <Stat label="Last 7 days completed" value={`${weekList.length ? Math.round((weekList.filter((t) => t.done).length / weekList.length) * 100) : 0}%`} tone="green" />
            <Stat label="Overdue" value={overdue.length} tone={overdue.length ? 'red' : 'navy'} />
            <Stat label="Planned today" value={fmtMin(total)} tone="orange" />
          </div>
          <section className="card plan"><header><h2>Today’s Plan – {fmtDate(today())}</h2>{total > 0 && <span className="time"><Hourglass size={20} /> {fmtMin(total)}</span>}</header>{app.todayTasks.map((t) => <TaskRow key={t.id} t={t} remove />)}{!app.todayTasks.length && <Empty title="Nothing planned for today" />}</section>
          <NewTask />
          {overdue.length > 0 && <section className="card plan mt-s"><header><h2>Overdue</h2><span className="pill red">{overdue.length}</span></header>{overdue.map((t) => <TaskRow key={t.id} t={t} showDate remove />)}</section>}
          {upcoming.length > 0 && <section className="card plan mt-s"><header><h2>Upcoming deadlines</h2></header>{upcoming.map((t) => <TaskRow key={t.id} t={t} showDate remove />)}</section>}
          <section className="card goal-bar"><div><h3>This Week’s Goal</h3><p>Complete {week.chapters} chapters &amp; {week.tests} practice tests</p><Bar value={app.weekPct} tone="b-green" /></div><b>{app.weekPct}%</b><button className="btn" onClick={() => setEdit(true)}>Edit Plan</button></section>
        </>
      )}
      {tab === 'week' && <div className="week">{Array.from({ length: 7 }, (_, i) => dayPlus(i)).map((d) => { const list = app.data.tasks.filter((t) => t.date === d); return <section className="card pad" key={d}><h2>{d === today() ? 'Today' : toDate(d).toLocaleDateString('en-GB', { weekday: 'long' })}<small>{toDate(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</small></h2>{list.map((t) => <TaskRow key={t.id} t={t} />)}{!list.length && <p className="muted">Free day</p>}</section>; })}</div>}
      {tab === 'month' && <Month />}
      {tab === 'goals' && <SubjectGoals />}
      {tab === 'exams' && <ExamPrep />}
      {tab === 'custom' && <Custom />}
      {edit && <EditPlan onClose={() => setEdit(false)} />}
    </>
  );
}
