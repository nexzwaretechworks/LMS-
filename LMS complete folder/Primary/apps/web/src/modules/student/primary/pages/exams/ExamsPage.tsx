import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMyExams, type ExamSummary } from '@als/api-client';
import { img } from '../../assets';
import { P } from '../../paths';
import { EmptyState, ErrorState, Skeleton } from '../../components/QueryState';
import { EXAM_STATUS, when } from './common';

const TABS = [
  { id: 'now', label: 'Open now', match: (e: ExamSummary) => e.status === 'open' || e.status === 'in_progress' },
  { id: 'upcoming', label: 'Upcoming', match: (e: ExamSummary) => e.status === 'upcoming' },
  { id: 'done', label: 'Finished', match: (e: ExamSummary) => e.status === 'submitted' || e.status === 'result_published' || e.status === 'missed' },
] as const;

export default function ExamsPage() {
  const q = useMyExams();
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('now');
  const current = TABS.find((t) => t.id === tab)!;
  const rows = (q.data ?? []).filter(current.match);
  return (
    <section className="app-view active" id="view-exams" aria-labelledby="exams-h">
      <div className="qz-card als-page-card">
        <div className="als-page-head">
          <img src={img('icons/quiz-clipboard-3d.webp')} alt="" className="als-page-head-icon" />
          <div>
            <h1 className="qz-heading" id="exams-h">My Exams</h1>
            <p className="qz-tagline">Tests set by your teacher. Take your time and do your best!</p>
          </div>
        </div>
        <div className="als-tabs" role="tablist" aria-label="Exam groups">
          {TABS.map((t) => (
            <button key={t.id} type="button" role="tab" className="als-tab" aria-selected={tab === t.id} aria-controls="exam-panel" onClick={() => setTab(t.id)}>
              {t.label}
              {q.data && ` (${q.data.filter(t.match).length})`}
            </button>
          ))}
        </div>
        <div id="exam-panel" role="tabpanel" aria-label={current.label}>
          {q.isError ? (
            <ErrorState error={q.error} onRetry={() => q.refetch()} />
          ) : !q.data ? (
            <Skeleton rows={3} />
          ) : rows.length === 0 ? (
            <EmptyState title={tab === 'now' ? 'No exams open right now' : tab === 'upcoming' ? 'No upcoming exams' : 'No finished exams yet'} body="When your teacher sets an exam, it will show up here." />
          ) : (
            <ul className="als-list">
              {rows.map((e) => {
                const st = EXAM_STATUS[e.status];
                const sub =
                  e.status === 'upcoming' ? `Opens ${when(e.opensAt)}` : e.status === 'open' || e.status === 'in_progress' ? `Closes ${when(e.closesAt)}` : `${e.subjectName}`;
                return (
                  <li key={e.id} className="als-list-row">
                    <img src={img('icons/quiz-clipboard-3d.webp')} alt="" className="als-row-icon" />
                    <div className="als-row-main">
                      <strong>{e.title}</strong>
                      <span className="als-row-sub">
                        {e.subjectName} · {e.questionCount} questions · {Math.round(e.durationSec / 60)} min · {sub}
                      </span>
                    </div>
                    <span className={`als-pill ${st.tone}`}>{st.label}</span>
                    <Link className="qz-btn qz-btn-green" to={P.exam(e.id)} aria-label={`Open ${e.title}`}>
                      {e.status === 'in_progress' ? 'Resume ›' : e.status === 'open' ? 'Start ›' : 'View ›'}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
