import { useMemo } from 'react';
import { PageHeader } from '@/components/common/display';
import { CardsSkeleton, EmptyState, QueryView } from '@/components/common/states';
import { Chip, StatusChip } from '@/components/common/StatusChip';
import { FilterBar, FilterSelect, SearchInput } from '@/components/forms/Filters';
import { Tabs } from '@/components/ui/tabs';
import { usePage } from '@/hooks/usePage';
import { useQuery } from '@/hooks/useQuery';
import { useUrlState } from '@/hooks/useUrlState';
import { listBoards } from '@/modules/curriculum/service';
import type { ContentItem, ContentType } from '@/types';
import { cn } from '@/utils/cn';
import { CLASS_OPTIONS, CONTENT_TYPE_LABELS, toOptions } from '@/utils/format';
import { ContentDrawer } from './ContentDrawer';
import { listContent } from './service';

const TAB_TEST: Record<string, (c: ContentItem) => boolean> = {
  all: () => true,
  // Items sent back with changes are the creator's drafts again.
  draft: (c) => c.status === 'draft' || c.status === 'changes_requested',
  review: (c) => c.status === 'in_review',
  published: (c) => c.status === 'published',
};

export const TYPE_COLOURS: Record<ContentType, string> = {
  theory: 'bg-[#E9F0FF]',
  video: 'bg-[#DDE6FA]',
  game: 'bg-[#FFF3DC]',
  quiz: 'bg-[#E5F6EE]',
  assessment: 'bg-[#E5F6EE]',
  pdf: 'bg-[#ECF0F8]',
  word: 'bg-[#ECF0F8]',
  ppt: 'bg-[#FDECEC]',
  scorm: 'bg-[#F0EBFB]',
  audio: 'bg-[#F0EBFB]',
};

export function LibraryPage() {
  usePage('Content Library');
  const [state, setState] = useUrlState({
    tab: 'all',
    q: '',
    board: '',
    class: '',
    subject: '',
    type: '',
    item: '',
  });
  const tab = state.tab in TAB_TEST ? state.tab : 'all';
  const query = useQuery('library', async () => {
    const [content, boards] = await Promise.all([listContent(), listBoards()]);
    return { content, boards };
  });
  const content = query.data?.content;
  const boards = query.data?.boards ?? [];
  const selected = content?.find((c) => c.id === state.item);
  const boardName = (id: string) => boards.find((b) => b.id === id)?.name ?? id;

  const subjects = useMemo(() => {
    const list = (query.data?.boards ?? []).filter((b) => !state.board || b.id === state.board);
    return [...new Set(list.flatMap((b) => b.subjects.map((s) => s.name)))].sort();
  }, [query.data, state.board]);

  const q = state.q.trim().toLowerCase();
  const filtered = (content ?? []).filter(
    (c) =>
      (!q || c.title.toLowerCase().includes(q)) &&
      (!state.board || c.boardId === state.board) &&
      (!state.class || c.classNo === Number(state.class)) &&
      (!state.subject || c.subject === state.subject) &&
      (!state.type || c.type === state.type),
  );
  const rows = filtered.filter(TAB_TEST[tab]);
  const count = (t: string) => (content ? filtered.filter(TAB_TEST[t]).length : undefined);
  const clear = { q: '', board: '', class: '', subject: '', type: '' };

  return (
    <>
      <PageHeader
        title="Content Library"
        subtitle="Every course, video, resource, game and quiz. Review submissions before they reach packages."
        actions={
          <Chip tone="warning" className="h-auto min-h-6 whitespace-normal py-0.5">
            Review flow: draft → submit → approve or request changes → publish
          </Chip>
        }
      />
      <Tabs
        label="Content status"
        value={tab}
        onChange={(v) => setState({ tab: v })}
        items={[
          { value: 'all', label: 'All', count: count('all') },
          { value: 'draft', label: 'Draft', count: count('draft') },
          { value: 'review', label: 'In Review', count: count('review') },
          { value: 'published', label: 'Published', count: count('published') },
        ]}
      >
        <FilterBar>
          <SearchInput
            value={state.q}
            placeholder="Search titles"
            onChange={(v) => setState({ q: v }, { replace: true })}
          />
          <FilterSelect
            label="Board"
            all="All boards"
            value={state.board}
            onChange={(board) => setState({ board, subject: '' })}
            options={boards.map((b) => ({ value: b.id, label: b.name }))}
          />
          <FilterSelect
            label="Class"
            all="All classes"
            value={state.class}
            onChange={(v) => setState({ class: v })}
            options={CLASS_OPTIONS}
          />
          <FilterSelect
            label="Subject"
            all="All subjects"
            value={state.subject}
            onChange={(subject) => setState({ subject })}
            options={subjects.map((s) => ({ value: s, label: s }))}
          />
          <FilterSelect
            label="Type"
            all="All types"
            value={state.type}
            onChange={(type) => setState({ type })}
            options={toOptions(CONTENT_TYPE_LABELS)}
          />
        </FilterBar>
        <QueryView query={query} what="the library" skeleton={<CardsSkeleton cards={8} />}>
          {() =>
            rows.length === 0 ? (
              <EmptyState
                message="No content matches these filters."
                action={{ label: 'Clear filters', onClick: () => setState(clear) }}
              />
            ) : (
              <ul className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                {rows.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      className="card flex h-full w-full flex-col overflow-hidden text-left transition-colors duration-hover hover:border-primary"
                      onClick={() => setState({ item: c.id })}
                    >
                      <span
                        className={cn(
                          'flex h-24 w-full shrink-0 items-end justify-between gap-2 px-3 pb-2',
                          TYPE_COLOURS[c.type],
                        )}
                      >
                        <span className="rounded-md bg-white px-2 py-0.5 text-xs font-semibold text-navy">
                          {CONTENT_TYPE_LABELS[c.type]}
                        </span>
                        <StatusChip status={c.status} className="bg-white" />
                      </span>
                      <span className="block px-3.5 py-3 text-xs leading-relaxed text-muted">
                        <span className="block font-heading text-[15px] font-semibold text-ink">
                          {c.title}
                        </span>
                        <span className="block">
                          {boardName(c.boardId)} · Class {c.classNo} · {c.subject}
                        </span>
                        <span className="block">
                          {c.authorName} · v{c.versions[0].version}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )
          }
        </QueryView>
      </Tabs>
      {selected && (
        <ContentDrawer
          key={selected.id}
          item={selected}
          boardName={boardName(selected.boardId)}
          onClose={() => setState({ item: '' })}
        />
      )}
    </>
  );
}
