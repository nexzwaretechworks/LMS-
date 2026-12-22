import { zodResolver } from '@hookform/resolvers/zod';
import type { ColumnDef } from '@tanstack/react-table';
import { useEffect, useMemo, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { PageHeader, ProgressBar, StatRow, StatTile } from '@/components/common/display';
import { EmptyState, QueryView } from '@/components/common/states';
import { StatusChip } from '@/components/common/StatusChip';
import { FilterBar, FilterSelect } from '@/components/forms/Filters';
import { FormField } from '@/components/forms/FormField';
import { DataTable, NameButton, TitleCell } from '@/components/tables/DataTable';
import { Button, LinkButton } from '@/components/ui/button';
import { Checkbox, Input } from '@/components/ui/controls';
import { Tabs } from '@/components/ui/tabs';
import { useIsDesktop } from '@/hooks/useMediaQuery';
import { useMutation } from '@/hooks/useMutation';
import { usePage } from '@/hooks/usePage';
import { useQuery } from '@/hooks/useQuery';
import { useUrlState } from '@/hooks/useUrlState';
import type { Assessment, AssessmentsData, ExamSettings, Question } from '@/types';
import { CLASS_OPTIONS, formatNumber, plural, QUESTION_TYPE_LABELS, toOptions } from '@/utils/format';
import { wholeNumber } from '@/utils/validation';
import { getAssessments, saveExamSettings } from './service';

const TABS = [
  { value: 'overview', label: 'Overview' },
  { value: 'questions', label: 'Question bank' },
  { value: 'settings', label: 'Exam settings' },
];

export function AssessmentsPage() {
  usePage('Assessments');
  const query = useQuery('assessments', getAssessments);
  const [state, setState] = useUrlState({
    tab: 'overview',
    class: '',
    subject: '',
    item: '',
    type: '',
    level: '',
    page: '1',
  });
  const tab = TABS.some((t) => t.value === state.tab) ? state.tab : 'overview';
  return (
    <>
      <PageHeader
        title="Assessments"
        subtitle="Monitor quizzes and exams across the platform. Authoring belongs to authorised creators and teachers."
      />
      <Tabs
        label="Assessments"
        value={tab}
        onChange={(v) => setState({ tab: v, class: '', subject: '', item: '', type: '', level: '' })}
        items={TABS}
      >
        <QueryView query={query} what="assessments">
          {(data) => (
            <>
              {tab === 'overview' && <Overview data={data} state={state} setState={setState} />}
              {tab === 'questions' && (
                <QuestionBank questions={data.questions} state={state} setState={setState} />
              )}
              {tab === 'settings' && <SettingsForm settings={data.examSettings} />}
            </>
          )}
        </QueryView>
      </Tabs>
    </>
  );
}

type State = Record<'tab' | 'class' | 'subject' | 'item' | 'type' | 'level' | 'page', string>;
interface TabProps {
  state: State;
  setState: ReturnType<typeof useUrlState<State>>[1];
}

function Overview({ data, state, setState }: TabProps & { data: AssessmentsData }) {
  const { assessments, questions } = data;
  const rows = assessments.filter(
    (a) =>
      (!state.class || a.classNo === Number(state.class)) && (!state.subject || a.subject === state.subject),
  );
  const selected = rows.find((a) => a.id === state.item) ?? rows[0];
  const attempts = rows.reduce((n, a) => n + a.attempts, 0);
  const score = attempts
    ? `${Math.round(rows.reduce((n, a) => n + (a.averageScore ?? 0) * a.attempts, 0) / attempts)}%`
    : 'None yet';
  const subjects = [...new Set(assessments.map((a) => a.subject))].sort();

  const columns = useMemo(
    (): ColumnDef<Assessment>[] => [
      {
        header: 'Assessment',
        accessorKey: 'title',
        meta: { card: 'title' },
        cell: ({ row: { original: a } }) => (
          <TitleCell
            title={<NameButton onClick={() => setState({ item: a.id })}>{a.title}</NameButton>}
            detail={a.subject}
          />
        ),
      },
      { header: 'Class', accessorKey: 'classNo', cell: ({ row }) => `Class ${row.original.classNo}` },
      { header: 'Questions', accessorKey: 'questions' },
      {
        header: 'Status',
        accessorKey: 'status',
        meta: { card: 'status' },
        cell: ({ row }) => <StatusChip status={row.original.status} />,
      },
    ],
    [setState],
  );

  return (
    <>
      <StatRow>
        <StatTile label="Assessments" value={formatNumber(rows.length)} />
        <StatTile label="Questions in bank" value={formatNumber(questions.length)} />
        <StatTile label="Attempts this month" value={formatNumber(attempts)} />
        <StatTile label="Average score" value={score} />
      </StatRow>
      <FilterBar>
        <FilterSelect
          label="Class"
          all="All classes"
          value={state.class}
          onChange={(v) => setState({ class: v, item: '' })}
          options={CLASS_OPTIONS}
        />
        <FilterSelect
          label="Subject"
          all="All subjects"
          value={state.subject}
          onChange={(subject) => setState({ subject, item: '' })}
          options={subjects.map((s) => ({ value: s, label: s }))}
        />
      </FilterBar>
      <div className="grid items-start gap-4 lg:grid-cols-[1fr_400px]">
        <DataTable
          label="Assessments"
          data={rows}
          columns={columns}
          getRowId={(a) => a.id}
          selectedId={selected?.id}
          className="[&_table]:min-w-[520px]"
          empty={
            <EmptyState
              message="No assessments match these filters."
              action={{ label: 'Clear filters', onClick: () => setState({ class: '', subject: '' }) }}
            />
          }
        />
        {selected && <AssessmentPanel assessment={selected} chosen={Boolean(state.item)} />}
      </div>
    </>
  );
}

function AssessmentPanel({ assessment: a, chosen }: { assessment: Assessment; chosen: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const desktop = useIsDesktop();
  // The panel sits below the list on smaller screens, so bring it into view after a choice.
  useEffect(() => {
    if (chosen && !desktop) ref.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [a.id, chosen, desktop]);
  const facts: [number, string][] = [
    [a.questions, 'Questions'],
    [a.marks, 'Marks'],
    [a.minutes, 'Minutes'],
  ];
  return (
    <section ref={ref} aria-label={a.title} aria-live="polite" className="card p-[18px]">
      <h2 className="text-[17px]">{a.title}</h2>
      <p className="mb-2.5 mt-1 text-[13px] text-muted">
        {a.subject} · Class {a.classNo} · by {a.authorName}
      </p>
      <dl className="mb-3 grid grid-cols-3 gap-2">
        {facts.map(([value, label]) => (
          <div key={label} className="flex flex-col-reverse rounded-control bg-subtle py-2 text-center">
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="font-heading text-lg font-semibold leading-tight">{value}</dd>
          </div>
        ))}
      </dl>
      {a.averageScore === null ? (
        <p className="mb-3 text-[13px] text-muted">No attempts yet, so there is no average score.</p>
      ) : (
        <div className="mb-3">
          <div className="mb-1 flex justify-between text-[13px]">
            <span>Average score ({plural(a.attempts, 'attempt')})</span>
            <span className="font-semibold">{a.averageScore}%</span>
          </div>
          <ProgressBar label="Average score" value={a.averageScore} tone="success" />
        </div>
      )}
      <LinkButton
        variant="secondary"
        className="w-full"
        to={`/reports?${new URLSearchParams({ tab: 'learning', class: String(a.classNo), subject: a.subject })}`}
      >
        Open full report
      </LinkButton>
    </section>
  );
}

const questionColumns: ColumnDef<Question>[] = [
  { header: 'Question', accessorKey: 'text', meta: { card: 'title' } },
  { header: 'Subject', accessorKey: 'subject', meta: { card: 'line' } },
  {
    header: 'Type',
    id: 'type',
    accessorFn: (q) => QUESTION_TYPE_LABELS[q.type],
    meta: { card: 'line', className: 'whitespace-nowrap' },
  },
  {
    header: 'Level',
    id: 'level',
    accessorFn: (q) => ['easy', 'medium', 'hard'].indexOf(q.difficulty),
    meta: { card: 'status' },
    cell: ({ row }) => <StatusChip status={row.original.difficulty} />,
  },
  {
    header: 'Used in',
    accessorKey: 'usedIn',
    meta: { card: 'line', className: 'whitespace-nowrap' },
    cell: ({ row }) => plural(row.original.usedIn, 'test'),
  },
];

function QuestionBank({ questions, state, setState }: TabProps & { questions: Question[] }) {
  const rows = questions.filter(
    (q) => (!state.type || q.type === state.type) && (!state.level || q.difficulty === state.level),
  );
  return (
    <>
      <FilterBar>
        <FilterSelect
          label="Question type"
          all="All types"
          value={state.type}
          onChange={(type) => setState({ type })}
          options={toOptions(QUESTION_TYPE_LABELS)}
        />
        <FilterSelect
          label="Difficulty"
          all="All levels"
          value={state.level}
          onChange={(level) => setState({ level })}
          options={[
            { value: 'easy', label: 'Easy' },
            { value: 'medium', label: 'Medium' },
            { value: 'hard', label: 'Hard' },
          ]}
        />
      </FilterBar>
      <DataTable
        label="Question bank"
        noun="questions"
        data={rows}
        columns={questionColumns}
        getRowId={(q) => q.id}
        page={Number(state.page)}
        onPageChange={(p) => setState({ page: String(p) })}
        empty={
          <EmptyState
            message="No questions match these filters."
            action={{ label: 'Clear filters', onClick: () => setState({ type: '', level: '' }) }}
          />
        }
      />
    </>
  );
}

const settingsSchema = z.object({
  passPercent: wholeNumber(1, 100, 'Enter a pass mark from 1 to 100.'),
  durationMinutes: wholeNumber(5, 240, 'Enter 5 to 240 minutes.'),
  maxAttempts: wholeNumber(1, 10, 'Enter 1 to 10 attempts.'),
  shuffleQuestions: z.boolean(),
  showResults: z.boolean(),
  negativeMarking: z.boolean(),
});

function SettingsForm({ settings }: { settings: ExamSettings }) {
  const form = useForm<ExamSettings>({ resolver: zodResolver(settingsSchema), defaultValues: settings });
  const { errors } = form.formState;
  const save = useMutation(saveExamSettings, { success: 'Exam settings saved' });
  const number = { valueAsNumber: true };
  return (
    <form
      noValidate
      className="card max-w-[760px] space-y-5 p-5"
      onSubmit={form.handleSubmit((v) => save.run(v))}
    >
      <div>
        <h2 className="text-[17px]">Default exam settings</h2>
        <p className="text-muted">
          New assessments start with these values. Authors can change them per test.
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <FormField label="Pass mark (%)" required error={errors.passPercent?.message}>
          {(f) => <Input {...f} {...form.register('passPercent', number)} type="number" />}
        </FormField>
        <FormField label="Duration (minutes)" required error={errors.durationMinutes?.message}>
          {(f) => <Input {...f} {...form.register('durationMinutes', number)} type="number" />}
        </FormField>
        <FormField label="Attempts allowed" required error={errors.maxAttempts?.message}>
          {(f) => <Input {...f} {...form.register('maxAttempts', number)} type="number" />}
        </FormField>
      </div>
      <div className="space-y-1">
        {(
          [
            ['shuffleQuestions', 'Shuffle questions for each student'],
            ['showResults', 'Show results right after submission'],
            ['negativeMarking', 'Use negative marking'],
          ] as const
        ).map(([key, label]) => (
          <label key={key} className="touch flex w-fit cursor-pointer items-center gap-2.5 py-1">
            <Checkbox {...form.register(key)} /> {label}
          </label>
        ))}
      </div>
      <Button type="submit" loading={save.pending}>
        Save exam settings
      </Button>
    </form>
  );
}
