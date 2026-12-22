import { Link } from 'react-router-dom';
import { useSubjects } from '@als/api-client';
import { img } from '../../assets';
import { P } from '../../paths';
import { subjectArt } from '../../theme/art';
import { EmptyState, ErrorState, Skeleton } from '../../components/QueryState';
import { playSound } from '../../fx/sound';

export default function SubjectsPage() {
  const q = useSubjects();
  return (
    <section className="app-view active" id="view-learning-subjects" aria-labelledby="learning-h">
      <div className="hub-screen">
        <div className="qz-card qz-dashboard hub-card">
          <div className="qz-dash-head">
            <h1 id="learning-h" className="als-visually-hidden">My Learning</h1>
            <img src={img('signs/my-learning-sign.webp')} alt="" className="qz-wood-sign" />
            <p className="qz-tagline">Choose a subject and start your learning adventure!</p>
          </div>
          <div className="qz-dash-body">
            <img src={img('characters/hedgehog-mascot.webp')} alt="" className="qz-fox qz-fox-dash" />
            {q.isError ? (
              <ErrorState error={q.error} onRetry={() => q.refetch()} />
            ) : !q.data ? (
              <Skeleton rows={3} label="Loading subjects" />
            ) : q.data.length === 0 ? (
              <EmptyState title="No subjects yet" body="Your teacher hasn't added any subjects for your class yet." />
            ) : (
              <div className="qz-mode-grid hub-grid-3">
                {q.data.map((s) => (
                  <Link key={s.id} to={P.subject(s.id)} className="qz-mode-card" onClick={() => playSound('pop')}>
                    <img src={img(subjectArt(s.theme))} alt="" className="qz-mode-icon" />{' '}
                    <span className="qz-mode-title">{s.displayName}</span>{' '}
                    <span className="qz-mode-desc">{s.description}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
