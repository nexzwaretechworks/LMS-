import { expect, test, type Page } from '@playwright/test';
import { login } from '../e2e/helpers';

/*
 * Visual regression for every Primary screen at 1440×900, 1024×768 and 390×844.
 * - Clock frozen at 2026-11-20 10:00 IST, so mock dates, countdowns and greetings never change.
 * - The mock panel is hidden, animations are stopped, and ~2% of pixels may differ (font anti-aliasing).
 * - Baselines live next to this file (screens.spec.ts-snapshots). After an approved visual change:
 *     npx playwright test tests/visual --update-snapshots
 * The approved demo's screenshots are in tests/visual/reference (compare one pair with scripts/side-by-side.mjs).
 */

const R = '/student/primary';
const FROZEN = new Date('2026-11-20T10:00:00+05:30');

type Go = string | ((page: Page) => Promise<void>);
/** Opens a list page, then the first link matching `link`, optionally appending a sub-path. */
const via = (list: string, link: RegExp | string, suffix = ''): Go => async (page) => {
  await page.goto(R + list);
  const a = page.locator(`#main-content a[href*="${typeof link === 'string' ? link : ''}"]`).filter(typeof link === 'string' ? {} : { hasText: link }).first();
  const href = await a.getAttribute('href');
  if (!href) throw new Error(`No link ${link} on ${list}`);
  await page.goto(href + suffix);
};

const SCREENS: [name: string, go: Go][] = [
  ['home', ''],
  ['learning', '/learning'],
  ['chapter-list', '/learning/maths'],
  ['journey', '/learning/maths/addition'],
  ['theory', '/lesson/addition-1/theory'],
  ['video', '/lesson/addition-1/video'],
  ['game', '/lesson/addition-1/game'],
  ['challenge', '/lesson/addition-1/challenge'],
  ['quiz-hub', '/quizzes'],
  ['quiz-subjects', '/quizzes/subjects'],
  ['quiz-chapters', '/quizzes/subjects/maths'],
  ['quiz-instructions', '/quizzes/addition-chapter'],
  ['quiz-history', '/quizzes/results'],
  ['quiz-result', via('/quizzes/results', '/quizzes/attempts/')],
  ['exams', '/exams'],
  ['exam-detail', via('/exams', '/exams/')],
  ['assignments-hub', '/assignments'],
  ['assignments-subjects', '/assignments/subjects'],
  ['assignments-list', '/assignments/status/todo'],
  ['assignments-mine', '/assignments/mine'],
  ['assignment-detail', via('/assignments/status/todo', '/assignments/als001')],
  ['assignment-work', via('/assignments/status/todo', '/assignments/als001', '/work')],
  ['live-hub', '/live'],
  ['live-upcoming', '/live/upcoming'],
  ['live-classes', '/live/classes'],
  ['live-session', via('/live/upcoming', '/live/als001')],
  ['live-recording', via('/live/classes', '/live/recordings/')],
  ['progress-hub', '/progress'],
  ['progress-overall', '/progress/overall'],
  ['progress-subjects', '/progress/subjects'],
  ['progress-subject', '/progress/subjects/maths'],
  ['progress-report', '/progress/report'],
  ['progress-streak', '/progress/streak'],
  ['progress-activity', '/progress/activity'],
  ['progress-insights', '/progress/insights'],
  ['progress-milestone', '/progress/milestone'],
  ['achievements-hub', '/achievements'],
  ['achievements-categories', '/achievements/categories'],
  ['achievements-badges', '/achievements/badges?cat=all'],
  ['achievements-badge', '/achievements/badges/quick-learner'],
  ['achievements-points', '/achievements/points'],
  ['achievements-certificates', '/achievements/certificates'],
  ['achievements-leaderboard', '/achievements/leaderboard'],
  ['achievements-rewards', '/achievements/rewards'],
  ['achievements-summary', '/achievements/summary'],
  ['lumi-hub', '/ask-lumi'],
  ['lumi-help', '/ask-lumi/help'],
  ['lumi-chat', '/ask-lumi/chat'],
  ['lumi-conversation', '/ask-lumi/chat/conv-1'],
  ['lumi-practice', '/ask-lumi/practice'],
  ['lumi-notes', '/ask-lumi/notes'],
  ['lumi-plan', '/ask-lumi/plan'],
  ['lumi-history', '/ask-lumi/history'],
  ['lumi-insights', '/ask-lumi/insights'],
  ['notifications', '/notifications'],
  ['profile', '/profile'],
  ['portfolio', '/portfolio'],
];

const VIEWPORTS = [
  ['desktop', { width: 1440, height: 900 }],
  ['tablet', { width: 1024, height: 768 }],
  ['mobile', { width: 390, height: 844 }],
] as const;

/** Waits until loading skeletons are gone and every visible image has decoded. */
async function settled(page: Page) {
  await expect(page.locator('#main-content')).toBeVisible();
  await expect(page.locator('[aria-busy="true"], .als-boot')).toHaveCount(0, { timeout: 15_000 });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      [...document.images]
        .filter((i) => !i.complete)
        .map(
          (i) =>
            new Promise((r) => {
              i.addEventListener('load', r, { once: true });
              i.addEventListener('error', r, { once: true });
            }),
        ),
    );
  });
}

for (const [device, viewport] of VIEWPORTS) {
  test.describe(`${device} ${viewport.width}×${viewport.height}`, () => {
    test.use({ viewport });

    test(`all screens (${device})`, async ({ page }) => {
      test.setTimeout(6 * 60_000);
      await page.clock.setFixedTime(FROZEN);
      await login(page, 'aarav');
      const failures: string[] = [];
      for (const [name, go] of SCREENS) {
        await test.step(name, async () => {
          if (typeof go === 'string') await page.goto(R + go);
          else await go(page);
          await settled(page);
          try {
            await expect(page).toHaveScreenshot(`${device}-${name}.png`, {
              maxDiffPixelRatio: 0.02,
              animations: 'disabled',
              caret: 'hide',
              stylePath: 'tests/visual/screenshot.css',
              timeout: 15_000,
            });
          } catch (e) {
            failures.push(`${name}: ${(e as Error).message.split('\n')[0]}`);
          }
        });
      }
      expect(failures, failures.join('\n')).toEqual([]);
    });
  });
}
