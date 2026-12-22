import { Link } from 'react-router-dom';
import type { Preferences } from '@als/api-client';
import { useSession } from '@/app/session';
import { useInstall } from '@/app/install';
import { img } from '../../assets';
import { Avatar } from '../../components/Avatar';
import { toast } from '../../state/toast';
import { usePrefs } from '../../state/usePrefs';
import { playSound } from '../../fx/sound';
import { P } from '../../paths';

type BoolPref = 'sound' | 'readAloud' | 'reducedMotion' | 'leaderboardOptOut';
const SWITCHES: [BoolPref, string, string, string][] = [
  ['sound', '🔊', 'Sound effects', 'Play little sounds when you tap and win.'],
  ['readAloud', '🗣️', 'Read answers aloud', 'Lumi reads its answers out loud.'],
  ['reducedMotion', '🐢', 'Less movement', 'Turn off confetti and bouncing.'],
  ['leaderboardOptOut', '🙈', 'Hide me on the class leaderboard', 'Classmates will not see your name or points. You still see your own rank.'],
];
const SIZES: [Preferences['textSize'], string][] = [
  ['normal', 'Normal'],
  ['large', 'Large'],
  ['extra-large', 'Extra large'],
];

/** /student/primary/profile: who I am, my settings (saved to /api/me/preferences) and my account. */
export default function ProfilePage() {
  const me = useSession((s) => s.me)!;
  const [prefs, setPrefs] = usePrefs();
  const install = useInstall();
  const u = me.user;
  const cls = [u.className ?? (me.enrolledGrade ? `Class ${me.enrolledGrade}` : null), u.section].filter(Boolean).join('');

  const flip = (k: BoolPref) => {
    const next = !prefs[k];
    setPrefs({ [k]: next });
    if (k === 'sound' && next) playSound('chime');
  };

  return (
    <section className="app-view active" id="view-profile">
      <div className="view-dashboard-card als-profile-card">
        <div className="als-profile-head">
          <Avatar url={u.avatarUrl} name={u.displayName} className="als-profile-avatar" />
          <div>
            <h1 className="section-title-bold">
              {u.firstName} {u.lastName}
            </h1>
            <p className="als-profile-meta">
              {cls && <span>{cls}</span>}
              <span>{me.tenantName}</span>
              <span>Student ID: {u.id}</span>
            </p>
          </div>
          <img src={img('characters/hedgehog-mascot.webp')} alt="" className="als-profile-fox" />
        </div>

        <div className="als-profile-grid">
          <section aria-labelledby="settings-h" className="als-profile-section">
            <h2 id="settings-h" className="chart-header-title">⚙️ My Settings</h2>
            <ul className="als-unstyled-list als-settings-list">
              {SWITCHES.map(([k, icon, label, hint]) => (
                <li key={k} className="als-setting-row">
                  <span className="als-setting-icon" aria-hidden="true">{icon}</span>
                  <span className="als-setting-text">
                    <span className="als-setting-label" id={`pref-${k}`}>{label}</span>
                    <span className="als-setting-hint" id={`pref-${k}-hint`}>{hint}</span>
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={prefs[k]}
                    aria-labelledby={`pref-${k}`}
                    aria-describedby={`pref-${k}-hint`}
                    className={`als-switch${prefs[k] ? ' on' : ''}`}
                    onClick={() => flip(k)}
                  >
                    <span className="als-switch-knob" aria-hidden="true" />
                  </button>
                </li>
              ))}
              <li className="als-setting-row">
                <span className="als-setting-icon" aria-hidden="true">🔤</span>
                <span className="als-setting-text">
                  <span className="als-setting-label" id="pref-text">Text size</span>
                  <span className="als-setting-hint">Make the words bigger and easier to read.</span>
                </span>
                <span className="report-period-pill-bar als-size-pills" role="radiogroup" aria-labelledby="pref-text">
                  {SIZES.map(([v, label]) => (
                    <button
                      key={v}
                      type="button"
                      role="radio"
                      aria-checked={prefs.textSize === v}
                      className={`period-pill${prefs.textSize === v ? ' active-period' : ''}`}
                      onClick={() => setPrefs({ textSize: v })}
                    >
                      {label}
                    </button>
                  ))}
                </span>
              </li>
            </ul>
          </section>

          <section aria-labelledby="account-h" className="als-profile-section">
            <h2 id="account-h" className="chart-header-title">👤 My Account</h2>
            <ul className="als-unstyled-list als-account-links">
              <li>
                <Link className="als-account-link" to={P.portfolio}>🗂️ My Portfolio <span aria-hidden="true">›</span></Link>
              </li>
              <li>
                <Link className="als-account-link" to={P.notifications}>🔔 Notifications <span aria-hidden="true">›</span></Link>
              </li>
              <li>
                <Link className="als-account-link" to="/change-password">🔑 Change my password <span aria-hidden="true">›</span></Link>
              </li>
              {!install.installed && install.event && (
                <li>
                  <button
                    type="button"
                    className="als-account-link"
                    onClick={async () => {
                      const r = await install.install();
                      if (r === 'accepted') toast('ALS Learning is on your home screen!');
                    }}
                  >
                    📲 Add ALS Learning to my home screen <span aria-hidden="true">›</span>
                  </button>
                </li>
              )}
            </ul>
          </section>
        </div>
      </div>
    </section>
  );
}
