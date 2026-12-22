import { zodResolver } from '@hookform/resolvers/zod';
import type { ColumnDef } from '@tanstack/react-table';
import { useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { PageHeader } from '@/components/common/display';
import { QueryView, TableSkeleton } from '@/components/common/states';
import { StatusChip } from '@/components/common/StatusChip';
import { FieldGroup, FormError, FormField } from '@/components/forms/FormField';
import { ClassChips } from '@/components/forms/ToggleChips';
import { DataTable } from '@/components/tables/DataTable';
import { Button, LinkButton } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/controls';
import { Drawer } from '@/components/ui/dialog';
import { ACADEMIC_YEARS } from '@/config/policies';
import { useMutation } from '@/hooks/useMutation';
import { usePage } from '@/hooks/usePage';
import { useQuery } from '@/hooks/useQuery';
import { useSettings } from '@/hooks/useSettings';
import { useUrlState } from '@/hooks/useUrlState';
import type { Board, Chapter, Subject, SyllabusVersion } from '@/types';
import { cn } from '@/utils/cn';
import { ALL_CLASSES, bandLabel, plural } from '@/utils/format';
import { requiredText } from '@/utils/validation';
import { addBoard, addChapter, addSubject, listBoards, listChapters } from './service';

type Panel = 'board' | 'subject' | 'chapter' | null;

export function CurriculumPage() {
  usePage('Curriculum');
  const boards = useQuery('boards', listBoards);
  const [panel, setPanel] = useState<Panel>(null);
  return (
    <>
      <PageHeader
        title="Curriculum"
        subtitle="Define board → syllabus version → class → subject. Creators author lessons inside this structure."
        actions={
          <>
            <Button variant="secondary" disabled={!boards.data} onClick={() => setPanel('board')}>
              Add board
            </Button>
            <Button disabled={!boards.data} onClick={() => setPanel('subject')}>
              Add subject
            </Button>
          </>
        }
      />
      <QueryView query={boards} what="the curriculum">
        {(data) => <Structure boards={data} panel={panel} setPanel={setPanel} />}
      </QueryView>
    </>
  );
}

function Structure({
  boards,
  panel,
  setPanel,
}: {
  boards: Board[];
  panel: Panel;
  setPanel: (p: Panel) => void;
}) {
  const [state, setState] = useUrlState({ board: 'cbse', version: '', class: '4', subject: '' });
  const board = boards.find((b) => b.id === state.board) ?? boards[0];
  const version = board.versions.find((v) => v.id === state.version) ?? board.versions[0];
  const classNo = ALL_CLASSES.includes(Number(state.class)) ? Number(state.class) : 4;
  const subjects = board.subjects.filter((s) => s.classes.includes(classNo));
  const subject: Subject | undefined =
    subjects.find((s) => s.id === state.subject) ??
    subjects.find((s) => s.name === 'Mathematics') ??
    subjects[0];
  const close = () => setPanel(null);

  return (
    <>
      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Column title="Board">
          {boards.map((b) => (
            <Choice
              key={b.id}
              selected={b === board}
              note={`${b.versions.length} ver.`}
              onClick={() => setState({ board: b.id, version: '', subject: '' })}
            >
              {b.fullName}
            </Choice>
          ))}
        </Column>
        <Column title="Syllabus version">
          {board.versions.map((v) => (
            <Choice key={v.id} selected={v === version} onClick={() => setState({ version: v.id })}>
              {v.label}
            </Choice>
          ))}
        </Column>
        <Column title="Class">
          {ALL_CLASSES.map((n) => (
            <Choice
              key={n}
              selected={n === classNo}
              note={bandLabel(n)}
              onClick={() =>
                setState({ class: String(n), subject: subject?.classes.includes(n) ? subject.id : '' })
              }
            >
              Class {n}
            </Choice>
          ))}
        </Column>
        <Column title="Subject">
          {subjects.map((s) => (
            <Choice key={s.id} selected={s === subject} onClick={() => setState({ subject: s.id })}>
              {s.name}
            </Choice>
          ))}
          {subjects.length === 0 && (
            <p className="px-3 py-2 text-muted">
              No subjects for Class {classNo}. Use “Add subject” to create the first one.
            </p>
          )}
        </Column>
      </div>
      {subject && <Chapters {...{ board, version, classNo, subject }} onAdd={() => setPanel('chapter')} />}
      {panel === 'board' && (
        <BoardDrawer
          onClose={close}
          onAdded={(b) => {
            close();
            setState({ board: b.id, version: '', subject: '' });
          }}
        />
      )}
      {panel === 'subject' && (
        <SubjectDrawer
          board={board}
          classNo={classNo}
          onClose={close}
          onAdded={(s) => {
            close();
            setState({ subject: s.id, class: String(s.classes.includes(classNo) ? classNo : s.classes[0]) });
          }}
        />
      )}
      {panel === 'chapter' && subject && (
        <ChapterDrawer {...{ board, version, classNo, subject }} onClose={close} />
      )}
    </>
  );
}

function Column({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="card overflow-hidden">
      <h2 className="border-b border-line bg-subtle px-3.5 py-2.5 font-sans text-[13px] uppercase tracking-wide text-muted">
        {title}
      </h2>
      <div className="max-h-[260px] space-y-0.5 overflow-y-auto p-1.5 lg:h-[432px] lg:max-h-none">
        {children}
      </div>
    </section>
  );
}

function Choice({
  selected,
  note,
  onClick,
  children,
}: {
  selected: boolean;
  note?: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        'touch flex min-h-[37px] w-full items-center justify-between gap-2 rounded-lg px-3 text-left font-medium transition-colors duration-hover focus-visible:-outline-offset-2',
        selected ? 'bg-primary text-white' : 'hover:bg-info-soft',
      )}
    >
      {children}
      {note && <span className={cn('shrink-0 text-xs', !selected && 'text-muted')}>{note}</span>}
    </button>
  );
}

interface Selection {
  board: Board;
  version: SyllabusVersion;
  classNo: number;
  subject: Subject;
}

type Row = Chapter & { number: number };
const columns: ColumnDef<Row>[] = [
  { header: 'No.', accessorKey: 'number', meta: { card: 'hide' } },
  {
    header: 'Chapter',
    accessorKey: 'title',
    meta: { card: 'title' },
    cell: ({ row }) => <span className="font-semibold">{row.original.title}</span>,
  },
  { header: 'Lessons', accessorKey: 'lessons' },
  {
    header: 'Content status',
    accessorKey: 'status',
    meta: { card: 'status' },
    cell: ({ row }) => <StatusChip status={row.original.status} />,
  },
];

function Chapters({ board, version, classNo, subject, onAdd }: Selection & { onAdd: () => void }) {
  const query = useQuery(`chapters:${version.id}:${classNo}:${subject.id}`, () =>
    listChapters(version.id, classNo, subject.id),
  );
  return (
    <section aria-label="Chapters" className="card p-4 md:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[17px]">
            {subject.name} · Class {classNo}
          </h2>
          <p className="text-muted">
            {board.name} · {version.label}
            {query.data && ` · ${plural(query.data.length, 'chapter')} mapped`}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={onAdd}>
            Add chapter
          </Button>
          <LinkButton
            variant="secondary"
            to={`/library?${new URLSearchParams({ board: board.id, class: String(classNo), subject: subject.name })}`}
          >
            View content
          </LinkButton>
        </div>
      </div>
      <QueryView query={query} what="chapters" skeleton={<TableSkeleton rows={4} />}>
        {(data) => (
          <DataTable
            label="Chapters"
            data={data.map((c, i) => ({ ...c, number: i + 1 }))}
            columns={columns}
            getRowId={(c) => c.id}
            empty="No chapters mapped yet. Add the first one."
            className="md:rounded-none md:border-0"
          />
        )}
      </QueryView>
    </section>
  );
}

const PANEL_FORM = 'curriculum-form';

function PanelDrawer({
  title,
  pending,
  onClose,
  children,
}: {
  title: string;
  pending: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Drawer
      title={title}
      onClose={onClose}
      footer={
        <div className="flex gap-2.5">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={PANEL_FORM} loading={pending} className="flex-1">
            Save
          </Button>
        </div>
      }
    >
      {children}
    </Drawer>
  );
}

const boardSchema = z.object({ name: requiredText('board name'), version: z.string().min(1) });

function BoardDrawer({ onClose, onAdded }: { onClose: () => void; onAdded: (b: Board) => void }) {
  const year = useSettings()?.academic.academicYear ?? ACADEMIC_YEARS[0];
  const form = useForm({ resolver: zodResolver(boardSchema), defaultValues: { name: '', version: year } });
  const save = useMutation(addBoard, {
    inlineError: true,
    success: (b) => `${b.name} added`,
    onSuccess: onAdded,
  });
  return (
    <PanelDrawer title="Add board" pending={save.pending} onClose={onClose}>
      <form id={PANEL_FORM} noValidate className="space-y-4" onSubmit={form.handleSubmit((v) => save.run(v))}>
        <FormError message={save.error} />
        <FormField label="Board name" required error={form.formState.errors.name?.message}>
          {(f) => <Input {...f} {...form.register('name')} placeholder="e.g. Cambridge" autoComplete="off" />}
        </FormField>
        <FormField label="First syllabus year">
          {(f) => (
            <Select
              {...f}
              {...form.register('version')}
              options={ACADEMIC_YEARS.map((y) => ({ value: y, label: y }))}
            />
          )}
        </FormField>
        <p className="text-[13px] text-muted">
          The board starts with version 1 and no subjects. Add its subjects next.
        </p>
      </form>
    </PanelDrawer>
  );
}

const subjectSchema = z.object({
  name: requiredText('subject name'),
  classes: z.array(z.number()).min(1, 'Select at least one class.'),
});

function SubjectDrawer({
  board,
  classNo,
  onClose,
  onAdded,
}: {
  board: Board;
  classNo: number;
  onClose: () => void;
  onAdded: (s: Subject) => void;
}) {
  const form = useForm({
    resolver: zodResolver(subjectSchema),
    defaultValues: { name: '', classes: [classNo] },
  });
  const { errors, isSubmitted } = form.formState;
  const save = useMutation(addSubject, {
    inlineError: true,
    success: (s) => `${s.name} added to ${board.name}`,
    onSuccess: onAdded,
  });
  return (
    <PanelDrawer title="Add subject" pending={save.pending} onClose={onClose}>
      <form
        id={PANEL_FORM}
        noValidate
        className="space-y-4"
        onSubmit={form.handleSubmit((v) => save.run(board.id, v))}
      >
        <FormError message={save.error} />
        <FormField label="Subject name" required error={errors.name?.message}>
          {(f) => (
            <Input
              {...f}
              {...form.register('name')}
              placeholder="e.g. Environmental Science"
              autoComplete="off"
            />
          )}
        </FormField>
        <FieldGroup label="Classes" required error={errors.classes?.message}>
          <ClassChips
            value={form.watch('classes')}
            onChange={(v) => form.setValue('classes', v, { shouldValidate: isSubmitted })}
          />
        </FieldGroup>
        <p className="text-[13px] text-muted">
          Adds to {board.name}. Subjects follow the approved syllabus, not a fixed list.
        </p>
      </form>
    </PanelDrawer>
  );
}

const chapterSchema = z.object({ title: requiredText('chapter name') });

function ChapterDrawer({ board, version, classNo, subject, onClose }: Selection & { onClose: () => void }) {
  const form = useForm({ resolver: zodResolver(chapterSchema), defaultValues: { title: '' } });
  const save = useMutation(addChapter, {
    inlineError: true,
    success: (c) => `${c.title} added`,
    onSuccess: onClose,
  });
  return (
    <PanelDrawer title="Add chapter" pending={save.pending} onClose={onClose}>
      <form
        id={PANEL_FORM}
        noValidate
        className="space-y-4"
        onSubmit={form.handleSubmit((v) =>
          save.run({
            boardId: board.id,
            versionId: version.id,
            classNo,
            subjectId: subject.id,
            title: v.title,
          }),
        )}
      >
        <FormError message={save.error} />
        <FormField label="Chapter name" required error={form.formState.errors.title?.message}>
          {(f) => (
            <Input {...f} {...form.register('title')} placeholder="e.g. Fractions" autoComplete="off" />
          )}
        </FormField>
        <p className="text-[13px] text-muted">
          Adds to {board.name} · {version.label} · Class {classNo} · {subject.name}.
        </p>
      </form>
    </PanelDrawer>
  );
}
