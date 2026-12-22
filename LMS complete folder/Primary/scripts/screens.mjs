// Canonical list of every screen in the original Primary demo.
// `orig` is evaluated in the original page (global functions from js/app.js).
// `route` is the equivalent route in the new build (used by visual regression).
const sub = (view, setter, prefix, route, n = 9) =>
  Array.from({ length: n }, (_, i) => ({
    id: `${prefix}-${i + 1}`,
    orig: `switchView('${view}'); ${setter}(${i + 1});`,
    route: `${route}?screen=${i + 1}`,
  }));

export const SCREENS = [
  { id: 'home', orig: "switchView('home')", route: '/student/primary' },
  { id: 'learning', orig: "switchView('learning-subjects')", route: '/student/primary/learning' },
  { id: 'chapter-list', orig: "switchView('chapter-list')", route: '/student/primary/learning/maths' },
  ...[1, 3, 5, 7, 9].map((s) => ({
    id: `journey-${s}`,
    orig: `setJourneyStage(${s})`,
    route: `/student/primary/learning/maths/addition?stage=${s}`,
  })),
  { id: 'theory', orig: 'setJourneyStage(2)', route: '/student/primary/lesson/addition-1/theory' },
  { id: 'video', orig: 'setJourneyStage(4)', route: '/student/primary/lesson/addition-1/video' },
  { id: 'game', orig: 'setJourneyStage(6)', route: '/student/primary/lesson/addition-1/game' },
  { id: 'challenge', orig: 'setJourneyStage(8)', route: '/student/primary/lesson/addition-1/challenge' },
  ...sub('quiz', 'setQuizScreen', 'quiz', '/student/primary/quizzes').map((s) =>
    s.id === 'quiz-5'
      ? { ...s, orig: "switchView('quiz'); qzPrepareQuiz('addition'); qzStartQuiz(); qzStopTimer();" }
      : s.id === 'quiz-9'
        ? { ...s, orig: "switchView('quiz'); qzRenderHistory(); setQuizScreen(9);" }
        : s,
  ),
  ...sub('assignments', 'setAssignmentsScreen', 'assignments', '/student/primary/assignments'),
  ...sub('live-classes', 'setLiveClassesScreen', 'live', '/student/primary/live'),
  ...sub('progress', 'setProgressScreen', 'progress', '/student/primary/progress'),
  ...sub('achievements', 'setAchievementsScreen', 'achievements', '/student/primary/achievements'),
  ...sub('ai-buddy', 'setAiBuddyScreen', 'ask-lumi', '/student/primary/ask-lumi'),
];

export const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 1024, height: 768 },
  { name: 'mobile', width: 390, height: 844 },
];
