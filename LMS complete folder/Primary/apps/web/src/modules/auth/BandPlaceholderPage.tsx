import { Navigate, useParams } from 'react-router-dom';
import { usePortfolio } from '@als/api-client';
import { bandForGrade, BAND_LABEL, type Band } from '@als/shared-types';
import { useSession } from '@/app/session';
import { formatDate } from '@/modules/student/common/format';
import { AuthShell } from './AuthShell';
import { NoAccessPage } from './BlockedPages';
import { useSignOut } from './useSignOut';

/** Other bands (Classes 6–12) are built by other modules; this keeps routing honest until they exist. */
export default function BandPlaceholderPage() {
  const { band } = useParams();
  const me = useSession((s) => s.me)!;
  const { signOut } = useSignOut();
  const mine = bandForGrade(me.enrolledGrade);
  if (me.role !== 'student' || !mine) return <NoAccessPage />;
  if (band !== mine) return <Navigate to={`/student/${mine}`} replace />;
  return (
    <AuthShell title={`Hi ${me.user.firstName}!`} lead={`Your ${BAND_LABEL[mine as Band]} portal is coming soon.`}>
      <p>You're in Class {me.enrolledGrade}. This portal is for Classes 1–5, so your own space will open here when it is ready.</p>
      {mine !== 'primary' && <PrimaryHistory />}
      <div className="als-auth-row">
        <button type="button" className="als-auth-btn secondary" onClick={signOut}>Log out</button>
      </div>
    </AuthShell>
  );
}

/** Promotion (M15): a promoted student keeps read-only access to their Primary work, from the Portfolio API. */
function PrimaryHistory() {
  const q = usePortfolio();
  if (q.isError) return <p className="als-auth-alert" role="alert">We could not load your Primary work. <button type="button" className="als-auth-link" onClick={() => q.refetch()}>Try again</button></p>;
  if (!q.data) return <p className="als-auth-note" role="status">Loading your Primary work…</p>;
  const lessons = q.data.completedLessons.filter((l) => l.grade <= 5);
  const work = q.data.submissions.filter((s) => s.grade <= 5);
  if (!lessons.length && !work.length) return null;
  const grades = [...new Set([...lessons, ...work].map((x) => x.grade))].sort((a, b) => b - a);
  return (
    <section className="als-history" aria-labelledby="hist-h">
      <h2 id="hist-h">My Primary work (Classes 1–5)</h2>
      <p className="als-auth-hint">You can look back at it here. It can't be changed.</p>
      {grades.map((g) => (
        <div key={g}>
          <h3>Class {g}</h3>
          <ul>
            {lessons.filter((l) => l.grade === g).map((l) => (
              <li key={`${l.lessonId}-${l.completedAt}`}>
                <span>✓ {l.title} <small>· {l.subjectName}</small></span>
                <time dateTime={l.completedAt}>{formatDate(l.completedAt)}</time>
              </li>
            ))}
            {work.filter((s) => s.grade === g).map((s) => (
              <li key={s.id}>
                <span>📝 {s.title} <small>· {s.subjectName}</small></span>
                <span>{s.status === 'graded' && s.marks !== null ? `${s.marks} / ${s.maxMarks}` : 'In review'}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
