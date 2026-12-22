import type {
  ContentStatus,
  DashboardData,
  DateRange,
  DemoDb,
  Report,
  ReportFilters,
  ReportTab,
  School,
} from '@/types';
import { addDays, parseDate, shortDate, today, toISODate } from '@/utils/dates';
import { CONTENT_TYPE_LABELS, formatNumber, plural, rangePhrase } from '@/utils/format';
import {
  accountCounts,
  boardName,
  clampPercent,
  schoolAdminView,
  schoolView,
  studentsInClass,
  subscriptionView,
  wobble,
} from './selectors';

export const rangeStart = (range: DateRange) =>
  range === 'year'
    ? `${today().slice(0, 4)}-01-01`
    : addDays(today(), -{ '7d': 7, '30d': 30, '90d': 90 }[range]);

/** Seeded views are a 30-day figure. These scale it to the other ranges. */
const VIEW_SCALE: Record<DateRange, number> = { '7d': 0.24, '30d': 1, '90d': 2.8, year: 9.6 };
const COMPLETION_SHIFT: Record<DateRange, number> = { '7d': -3, '30d': 0, '90d': 2, year: 4 };

const average = (pairs: [value: number, weight: number][]) => {
  const total = pairs.reduce((n, [, w]) => n + w, 0);
  return total === 0 ? 0 : Math.round(pairs.reduce((n, [v, w]) => n + v * w, 0) / total);
};
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

function subjectsFor(db: DemoDb, school: School, classNo: number | null) {
  const board = db.boards.find((b) => b.id === school.boardId);
  return (board?.subjects ?? []).filter((s) =>
    classNo ? s.classes.includes(classNo) : s.classes.some((c) => school.classes.includes(c)),
  );
}

/** One school's figures for the chosen class, subject and range. */
function schoolMetrics(db: DemoDb, school: School, f: ReportFilters) {
  const classNo = f.classNo ? Number(f.classNo) : null;
  const subjects = subjectsFor(db, school, classNo);
  const key = `${school.id}|${f.classNo}|${f.subject}`;
  const narrowed = Boolean(classNo || f.subject);
  const studying = f.subject ? subjects.find((s) => s.name === f.subject) : null;
  const classes = classNo
    ? [classNo]
    : school.classes.filter((c) => !studying || studying.classes.includes(c));
  const students = sum(classes.map((c) => studentsInClass(school, c)));
  const share =
    (school.studentCount ? students / school.studentCount : 0) /
    (f.subject ? Math.max(1, subjects.length) : 1);
  const hasData = school.studentCount > 0;
  return {
    students,
    completion: hasData
      ? clampPercent(school.metrics.completion + COMPLETION_SHIFT[f.range] + (narrowed ? wobble(key, 8) : 0))
      : 0,
    quiz: hasData ? clampPercent(school.metrics.quiz + (narrowed ? wobble(`${key}q`, 7) : 0)) : 0,
    views: Math.round(school.metrics.views * VIEW_SCALE[f.range] * share),
  };
}

function matchingSchools(db: DemoDb, f: ReportFilters) {
  const classNo = f.classNo ? Number(f.classNo) : null;
  return db.schools
    .map((s) => schoolView(db, s))
    .filter(
      (s) =>
        (!f.board || s.boardId === f.board) &&
        (!classNo || s.classes.includes(classNo)) &&
        (!f.subject || subjectsFor(db, s, classNo).some((x) => x.name === f.subject)) &&
        (!f.status || s.status === f.status),
    );
}

function growthReport(db: DemoDb, f: ReportFilters): Report {
  const rows = matchingSchools(db, f).map((s) => ({ school: s, ...schoolMetrics(db, s, f) }));
  return {
    noun: ['school', 'schools'],
    kpis: [
      { label: 'Schools', value: formatNumber(rows.length) },
      { label: 'Students', value: formatNumber(sum(rows.map((r) => r.students))) },
      { label: 'Avg. completion', value: `${average(rows.map((r) => [r.completion, r.students]))}%` },
      { label: 'Avg. quiz score', value: `${average(rows.map((r) => [r.quiz, r.students]))}%` },
    ],
    chart: {
      title: 'Students by school',
      unit: '',
      rows: rows.map((r) => ({ label: r.school.name, value: r.students })),
    },
    columns: [
      { key: 'school', label: 'School' },
      { key: 'board', label: 'Board' },
      { key: 'students', label: 'Students', format: 'number' },
      { key: 'completion', label: 'Completion', format: 'percent' },
      { key: 'quiz', label: 'Avg. quiz', format: 'percent' },
      { key: 'views', label: 'Content views', format: 'number' },
      { key: 'joined', label: 'Joined', format: 'date' },
    ],
    rows: rows.map(({ school, students, completion, quiz, views }) => ({
      school: school.name,
      board: school.boardName,
      students,
      completion,
      quiz,
      views,
      joined: school.createdAt,
    })),
  };
}

function contentReport(db: DemoDb, f: ReportFilters): Report {
  const start = rangeStart(f.range);
  const items = db.content.filter(
    (c) =>
      (!f.board || c.boardId === f.board) &&
      (!f.classNo || c.classNo === Number(f.classNo)) &&
      (!f.subject || c.subject === f.subject) &&
      (!f.status || c.status === (f.status as ContentStatus)) &&
      toISODate(new Date(c.updatedAt)) >= start,
  );
  const byType = new Map<string, number>();
  items.forEach((c) => {
    const label = CONTENT_TYPE_LABELS[c.type];
    byType.set(label, (byType.get(label) ?? 0) + 1);
  });
  return {
    noun: ['item', 'items'],
    kpis: [
      { label: 'Items updated', value: formatNumber(items.length) },
      { label: 'Published', value: formatNumber(items.filter((c) => c.status === 'published').length) },
      { label: 'In review', value: formatNumber(items.filter((c) => c.status === 'in_review').length) },
      { label: 'Total views', value: formatNumber(sum(items.map((c) => c.views))) },
    ],
    chart: {
      title: 'Items by type',
      unit: '',
      rows: [...byType].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value),
    },
    columns: [
      { key: 'title', label: 'Title' },
      { key: 'type', label: 'Type' },
      { key: 'board', label: 'Board' },
      { key: 'classNo', label: 'Class', format: 'number' },
      { key: 'subject', label: 'Subject' },
      { key: 'status', label: 'Status', format: 'status' },
      { key: 'views', label: 'Views', format: 'number' },
      { key: 'updated', label: 'Updated', format: 'date' },
    ],
    rows: items.map((c) => ({
      title: c.title,
      type: CONTENT_TYPE_LABELS[c.type],
      board: boardName(db, c.boardId),
      classNo: c.classNo,
      subject: c.subject,
      status: c.status,
      views: c.views,
      updated: toISODate(new Date(c.updatedAt)),
    })),
  };
}

function learningReport(db: DemoDb, f: ReportFilters): Report {
  const schools = matchingSchools(db, f).filter((s) => s.studentCount > 0);
  const classes = f.classNo ? [Number(f.classNo)] : Array.from({ length: 12 }, (_, i) => i + 1);
  const rows = classes
    .map((classNo) => {
      const parts = schools
        .filter(
          (s) =>
            s.classes.includes(classNo) &&
            (!f.subject || subjectsFor(db, s, classNo).some((x) => x.name === f.subject)),
        )
        .map((s) => schoolMetrics(db, s, { ...f, classNo: String(classNo) }));
      const students = sum(parts.map((p) => p.students));
      const views = sum(parts.map((p) => p.views));
      return {
        className: `Class ${classNo}`,
        students,
        completion: average(parts.map((p) => [p.completion, p.students])),
        quiz: average(parts.map((p) => [p.quiz, p.students])),
        lessons: Math.round(views * 0.38),
        games: Math.round(views * (classNo <= 8 ? 0.2 : 0.06)),
      };
    })
    .filter((r) => r.students > 0);
  return {
    noun: ['class', 'classes'],
    kpis: [
      { label: 'Students', value: formatNumber(sum(rows.map((r) => r.students))) },
      { label: 'Lessons completed', value: formatNumber(sum(rows.map((r) => r.lessons))) },
      { label: 'Avg. completion', value: `${average(rows.map((r) => [r.completion, r.students]))}%` },
      { label: 'Avg. quiz score', value: `${average(rows.map((r) => [r.quiz, r.students]))}%` },
    ],
    chart: {
      title: 'Completion by class',
      unit: '%',
      max: 100,
      rows: rows.map((r) => ({ label: r.className, value: r.completion })),
    },
    columns: [
      { key: 'className', label: 'Class' },
      { key: 'students', label: 'Students', format: 'number' },
      { key: 'completion', label: 'Completion', format: 'percent' },
      { key: 'quiz', label: 'Avg. quiz', format: 'percent' },
      { key: 'lessons', label: 'Lessons completed', format: 'number' },
      { key: 'games', label: 'Games played', format: 'number' },
    ],
    rows,
  };
}

function subscriptionsReport(db: DemoDb, f: ReportFilters): Report {
  const start = rangeStart(f.range);
  const rows = db.subscriptions
    .map((s) => subscriptionView(db, s))
    .filter((s) => {
      const school = db.schools.find((x) => x.id === s.schoolId);
      // Plans that were running at any time in the range.
      const running = s.startsAt <= today() && s.endsAt >= start;
      return running && (!f.board || school?.boardId === f.board) && (!f.status || s.status === f.status);
    });
  const used = sum(rows.map((r) => r.seatsUsed));
  const limit = sum(rows.map((r) => r.seatLimit));
  return {
    noun: ['plan', 'plans'],
    kpis: [
      { label: 'Plans', value: formatNumber(rows.length) },
      { label: 'Seats in use', value: formatNumber(used) },
      { label: 'Seat usage', value: `${limit ? Math.round((used / limit) * 100) : 0}%` },
      { label: 'Revenue', value: 'Pending' },
    ],
    chart: {
      title: 'Seats used by school',
      unit: '',
      rows: rows.map((r) => ({ label: r.schoolName, value: r.seatsUsed })),
    },
    columns: [
      { key: 'school', label: 'School' },
      { key: 'packages', label: 'Package' },
      { key: 'status', label: 'Status', format: 'status' },
      { key: 'starts', label: 'Starts', format: 'date' },
      { key: 'ends', label: 'Ends', format: 'date' },
      { key: 'used', label: 'Seats used', format: 'number' },
      { key: 'limit', label: 'Seat limit', format: 'number' },
      { key: 'payment', label: 'Payment (mock)', format: 'status' },
      { key: 'amount', label: 'Amount' },
    ],
    rows: rows.map((r) => ({
      school: r.schoolName,
      packages: r.packageNames.join(' + '),
      status: r.status,
      starts: r.startsAt,
      ends: r.endsAt,
      used: r.seatsUsed,
      limit: r.seatLimit,
      payment: r.payment,
      amount: db.settings.policies.pricePlaceholder,
    })),
  };
}

export function buildReport(db: DemoDb, tab: ReportTab, f: ReportFilters): Report {
  return {
    growth: growthReport,
    content: contentReport,
    learning: learningReport,
    subscriptions: subscriptionsReport,
  }[tab](db, f);
}

/* ---------- Dashboard ---------- */

/** School growth buckets: weeks, months or quarters, depending on the range. */
function growthBuckets(db: DemoDb, range: DateRange) {
  const now = parseDate(today());
  const month = (offset: number) => new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const monthLabel = (d: Date) => shortDate(d, { month: 'short' });
  let starts: { from: Date; label: string }[];
  if (range === '7d') {
    starts = Array.from({ length: 6 }, (_, i) => {
      const from = parseDate(addDays(today(), -6 - (5 - i) * 7));
      return { from, label: shortDate(from, { day: 'numeric', month: 'short' }) };
    });
  } else if (range === '90d') {
    const quarter = Math.floor(now.getMonth() / 3);
    starts = Array.from({ length: 4 }, (_, i) => {
      const from = new Date(now.getFullYear(), (quarter - 3 + i) * 3, 1);
      return { from, label: `Q${Math.floor(from.getMonth() / 3) + 1} ${from.getFullYear()}` };
    });
  } else {
    const count = range === 'year' ? now.getMonth() + 1 : 6;
    starts = Array.from({ length: count }, (_, i) => {
      const from = month(i - count + 1);
      return { from, label: monthLabel(from) };
    });
  }
  return starts.map(({ from, label }, i) => {
    const start = toISODate(from);
    const end = starts[i + 1] ? toISODate(starts[i + 1].from) : '9999-12-31';
    return { label, value: db.schools.filter((s) => s.createdAt >= start && s.createdAt < end).length };
  });
}

const GROWTH_CAPTION: Record<DateRange, string> = {
  '7d': 'New schools by week, last 6 weeks',
  '30d': 'New schools by month, last 6 months',
  '90d': 'New schools by quarter, last 4 quarters',
  year: 'New schools by month, this year',
};

/** Mock platform activity. 30-day figures come from the approved design. */
const ENGAGEMENT: [string, number][] = [
  ['Lessons completed', 18400],
  ['Videos watched', 12650],
  ['Games played', 9800],
  ['Quizzes attempted', 7300],
  ['Assessments taken', 2100],
];

export function buildDashboard(db: DemoDb, range: DateRange): DashboardData {
  const start = rangeStart(range);
  const phrase = rangePhrase(range);
  const schools = db.schools.map((s) => schoolView(db, s));
  const subscriptions = db.subscriptions.map((s) => subscriptionView(db, s));
  const joined = schools.filter((s) => s.createdAt >= start);
  const inReview = db.content.filter((c) => c.status === 'in_review');
  const published = db.content.filter((c) => c.status === 'published');
  const since = (value: string | null) => value !== null && toISODate(new Date(value)) >= start;
  const expiring = subscriptions.filter((s) => s.status === 'expiring');
  const invited = db.creators.filter((c) => c.status === 'invited').length;
  const up = (n: number) =>
    ({ delta: `+${formatNumber(n)} · ${phrase}`, tone: n > 0 ? 'success' : 'neutral' }) as const;

  return {
    kpis: [
      { key: 'schools', label: 'Total schools', value: schools.length, ...up(joined.length), to: '/schools' },
      {
        key: 'active',
        label: 'Active schools',
        value: schools.filter((s) => s.status === 'active').length,
        ...up(joined.filter((s) => s.status === 'active').length),
        to: '/schools?status=active',
      },
      {
        key: 'teachers',
        label: 'Teachers',
        value: sum(schools.map((s) => s.teacherCount)),
        ...up(sum(joined.map((s) => s.teacherCount))),
        to: '/users?tab=teacher',
      },
      {
        key: 'students',
        label: 'Students',
        value: sum(schools.map((s) => s.studentCount)),
        ...up(sum(joined.map((s) => s.studentCount))),
        to: '/users?tab=student',
      },
      {
        key: 'creators',
        label: 'Content creators',
        value: db.creators.length,
        delta: invited ? `${plural(invited, 'invitation')} open` : 'All invitations accepted',
        tone: invited ? 'warning' : 'success',
        to: '/creators',
      },
      {
        key: 'courses',
        label: 'Published courses',
        value: published.length,
        ...up(published.filter((c) => since(c.publishedAt)).length),
        to: '/library?tab=published',
      },
      {
        key: 'approvals',
        label: 'Pending approvals',
        value: inReview.length,
        delta: `${inReview.filter((c) => since(c.updatedAt)).length} new · ${phrase}`,
        tone: inReview.length ? 'warning' : 'neutral',
        to: '/library?tab=review',
      },
      {
        key: 'subscriptions',
        label: 'Active subscriptions',
        value: subscriptions.filter((s) => s.status === 'active').length,
        delta: `${expiring.length} more expiring soon`,
        tone: expiring.length ? 'warning' : 'neutral',
        to: '/subscriptions',
      },
    ],
    growthCaption: GROWTH_CAPTION[range],
    growth: growthBuckets(db, range),
    engagement: ENGAGEMENT.map(([label, value]) => ({
      label,
      value: Math.round((value * VIEW_SCALE[range]) / 10) * 10,
    })),
    recentSchools: [...schools].sort((a, b) => b.id.localeCompare(a.id)).slice(0, 4),
    reviews: inReview.slice(0, 4),
    expiring: subscriptions
      .filter((s) => s.status === 'expiring' || s.status === 'expired')
      .sort((a, b) => Number(a.daysLeft < 0) - Number(b.daysLeft < 0) || a.daysLeft - b.daysLeft)
      .slice(0, 4),
    activity: db.activity.slice(0, 5),
    accounts: {
      schoolAdmins: accountCounts(db.schoolAdmins.map((a) => schoolAdminView(db, a))),
      creators: accountCounts(db.creators),
      recent: db.activity.filter((a) => a.account).slice(0, 6),
    },
  };
}
