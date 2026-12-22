import { Fragment } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useLumiStudyPlan } from '@als/api-client';
import { useSession } from '@/app/session';
import { FLAGS } from '@/app/env';
import { P } from '../../paths';

const L = P.askLumi;
export const lumiPath = {
  hub: L,
  help: `${L}/help`,
  chat: (mode: 'doubt' | 'explain' = 'doubt') => `${L}/chat${mode === 'explain' ? '?mode=explain' : ''}`,
  conversation: (id: string) => `${L}/chat/${id}`,
  practice: (lessonId?: string | null) => `${L}/practice${lessonId ? `?lesson=${encodeURIComponent(lessonId)}` : ''}`,
  notes: (lessonId?: string | null) => `${L}/notes${lessonId ? `?lesson=${encodeURIComponent(lessonId)}` : ''}`,
  plan: `${L}/plan`,
  history: `${L}/history`,
  insights: `${L}/insights`,
};

export function LumiCrumbs({ current, root = 'help' }: { current: string; root?: 'hub' | 'help' }) {
  const items = [{ label: 'Ask Lumi', to: root === 'hub' ? lumiPath.hub : lumiPath.help }, { label: current }];
  return (
    <nav className="flow-breadcrumbs-bar" aria-label="Breadcrumb">
      {items.map((c, i) => (
        <Fragment key={i}>
          {i > 0 && <span className="bc-sep" aria-hidden="true">{'>'}</span>}
          {c.to ? (
            <Link className="bc-link" to={c.to}>{c.label}</Link>
          ) : (
            <span className="bc-curr" aria-current="page">{c.label}</span>
          )}
        </Fragment>
      ))}
    </nav>
  );
}

/** Voice and photo questions need both the school's entitlement (from the session) and the build flag. */
export function useLumiFeatures() {
  const f = useSession((s) => s.me?.features);
  return { voice: !!f?.lumiVoice && FLAGS.lumiVoice, photo: !!f?.lumiPhoto && FLAGS.lumiPhoto };
}

/** ?lesson= if given, otherwise the lesson Lumi's study plan suggests for this kind of activity. */
export function useLessonParam(kind: 'practice' | 'learn'): { lessonId: string; loading: boolean; error: unknown } {
  const [sp] = useSearchParams();
  const fromUrl = sp.get('lesson') ?? '';
  const plan = useLumiStudyPlan();
  if (fromUrl) return { lessonId: fromUrl, loading: false, error: null };
  const items = plan.data?.items ?? [];
  const pick = items.find((i) => i.kind === kind && i.lessonId) ?? items.find((i) => i.lessonId);
  return { lessonId: pick?.lessonId ?? '', loading: plan.isPending, error: plan.error };
}

/* ---------------------------------------------------------------- read aloud */
export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

export function speak(text: string, onEnd?: () => void): boolean {
  if (!canSpeak()) return false;
  window.speechSynthesis.cancel();
  // Emoji are read out by name ("cloud with rain"), which confuses young children.
  const u = new SpeechSynthesisUtterance(text.replace(/\p{Extended_Pictographic}/gu, ''));
  u.lang = 'en-IN';
  u.rate = 0.95;
  u.onend = () => onEnd?.();
  u.onerror = () => onEnd?.();
  window.speechSynthesis.speak(u);
  return true;
}

export const stopSpeaking = () => {
  if (canSpeak()) window.speechSynthesis.cancel();
};
