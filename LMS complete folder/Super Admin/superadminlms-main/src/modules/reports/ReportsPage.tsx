import type { ColumnDef } from '@tanstack/react-table';
import { useMemo } from 'react';
import { BarRows, ChartCard } from '@/components/charts/charts';
import { Note, PageHeader, StatRow, StatTile } from '@/components/common/display';
import { CardsSkeleton, EmptyState, QueryView, TableSkeleton } from '@/components/common/states';
import { StatusChip, statusLabel } from '@/components/common/StatusChip';
import { FilterBar, FilterSelect } from '@/components/forms/Filters';
import { DataTable } from '@/components/tables/DataTable';
import { Button } from '@/components/ui/button';
import { Tabs } from '@/components/ui/tabs';
import { usePage } from '@/hooks/usePage';
import { useQuery } from '@/hooks/useQuery';
import { useUrlState } from '@/hooks/useUrlState';
import { listBoards } from '@/modules/curriculum/service';
import { toast } from '@/store/ui';
import type { DateRange, Report, ReportCell, ReportColumn, ReportTab } from '@/types';
import { downloadCsv, toCsv } from '@/utils/csv';
import { formatDate, today } from '@/utils/dates';
import { CLASS_OPTIONS, formatNumber, RANGE_LABELS, toOptions } from '@/utils/format';
import { getReport } from './service';

const TABS: { value: ReportTab; label: string }[] = [
  { value: 'growth', label: 'School growth' },
  { value: 'content', label: 'Content' },
  { value: 'learning', label: 'Learning' },
  { value: 'subscriptions', label: 'Subscriptions and revenue' },
];
const STATUSES: Record<ReportTab, string[]> = {
  growth: ['active', 'expiring', 'expired', 'setup', 'suspended'],
  content: ['draft', 'in_review', 'changes_requested', 'published'],
  learning: ['active', 'expiring', 'expired', 'suspended'],
  subscriptions: ['active', 'expiring', 'expired', 'suspended'],
};
const rangeLabel = (r: DateRange) => (r === 'year' ? RANGE_LABELS.year : `Last ${RANGE_LABELS[r]}`);

function cellText(column: ReportColumn, value: ReportCell) {
  if (column.format === 'number' && column.key !== 'classNo') return formatNumber(Number(value));
  if (column.format === 'percent') return `${value}%`;
  if (column.format === 'date') return formatDate(String(value));
  return String(value);
}

function exportCsv(report: Report, tab: ReportTab, range: DateRange) {
  const columns = report.columns.map((c) => ({
    ...c,
    label: c.format === 'percent' ? `${c.label} (%)` : c.label,
  }));
  const rows = report.rows.map((row) =>
    Object.fromEntries(
      report.columns.map((c) => [
        c.key,
        c.format === 'status' ? statusLabel(String(row[c.key])) : row[c.key],
      ]),
    ),
  );
  const name = `als-${tab}-${range}-${today()}.csv`;
  downloadCsv(name, toCsv(columns, rows));
  toast(`${name} exported from demo data`);
}

export function ReportsPage() {
  usePage('Reports and Analytics');
  const [state, setState] = useUrlState({
    tab: 'growth',
    range: '30d',
    board: '',
    class: '',
    subject: '',
    status: '',
    page: '1',
  });
  const tab = (TABS.some((t) => t.value === state.tab) ? state.tab : 'growth') as ReportTab;
  const range = (state.range in RANGE_LABELS ? state.range : '30d') as DateRange;
  const boards = useQuery('boards', listBoards);
  const planTab = tab === 'subscriptions';
  const filters = {
    range,
    board: state.board,
    classNo: planTab ? '' : state.class,
    subject: planTab ? '' : state.subject,
    status: STATUSES[tab].includes(state.status) ? state.status : '',
  };
  const query = useQuery(`report:${tab}:${JSON.stringify(filters)}`, () => getReport(tab, filters));
  const report = query.data;
  const subjects = useMemo(
    () =>
      [
        ...new Set(
          (boards.data ?? [])
            .filter((b) => !state.board || b.id === state.board)
            .flatMap((b) => b.subjects.map((s) => s.name)),
        ),
      ].sort(),
    [boards.data, state.board],
  );
  const notForPlans = planTab ? 'Plans cover whole schools, so this filter does not apply here.' : undefined;

  return (
    <>
      <PageHeader
        title="Reports and Analytics"
        subtitle="Filters update the figures, the chart and the table together."
        actions={
          <>
            <Button
              variant="secondary"
              disabled={!report}
              disabledReason={report?.rows.length === 0 ? 'There are no rows to export.' : undefined}
              onClick={() => report && exportCsv(report, tab, range)}
            >
              Export CSV
            </Button>
            <Button variant="secondary" disabledReason="PDF export is unavailable in the demo. Use CSV.">
              PDF (unavailable in demo)
            </Button>
          </>
        }
      />
      <Tabs label="Reports" value={tab} onChange={(v) => setState({ tab: v, status: '' })} items={TABS}>
        <FilterBar>
          <FilterSelect
            label="Date range"
            value={range}
            onChange={(v) => setState({ range: v })}
            options={toOptions(RANGE_LABELS).map((o) => ({ ...o, label: rangeLabel(o.value) }))}
          />
          <FilterSelect
            label="Board"
            all="All boards"
            value={state.board}
            onChange={(board) => setState({ board, subject: '' })}
            options={(boards.data ?? []).map((b) => ({ value: b.id, label: b.name }))}
          />
          <FilterSelect
            label="Class"
            all="All classes"
            value={filters.classNo}
            disabled={planTab}
            title={notForPlans}
            onChange={(v) => setState({ class: v })}
            options={CLASS_OPTIONS}
          />
          <FilterSelect
            label="Subject"
            all="All subjects"
            value={filters.subject}
            disabled={planTab}
            title={notForPlans}
            onChange={(subject) => setState({ subject })}
            options={subjects.map((s) => ({ value: s, label: s }))}
          />
          <FilterSelect
            label="Status"
            all="All statuses"
            value={filters.status}
            onChange={(status) => setState({ status })}
            options={STATUSES[tab].map((s) => ({ value: s, label: statusLabel(s) }))}
          />
        </FilterBar>
        {planTab && (
          <Note className="mb-5">
            Class and subject do not apply to plans. Revenue stays empty until pricing is approved.
          </Note>
        )}
        <QueryView
          query={query}
          what="this report"
          skeleton={
            <div className="space-y-5">
              <CardsSkeleton />
              <TableSkeleton />
            </div>
          }
        >
          {(data) => (
            <ReportView
              report={data}
              range={range}
              page={Number(state.page)}
              onPage={(p) => setState({ page: String(p) })}
              onClear={() => setState({ range: '', board: '', class: '', subject: '', status: '' })}
            />
          )}
        </QueryView>
      </Tabs>
    </>
  );
}

function ReportView({
  report,
  range,
  page,
  onPage,
  onClear,
}: {
  report: Report;
  range: DateRange;
  page: number;
  onPage: (p: number) => void;
  onClear: () => void;
}) {
  const columns = useMemo(
    () =>
      report.columns.map((c, i): ColumnDef<Record<string, ReportCell>> => ({
        header: c.label,
        accessorKey: c.key,
        meta: {
          card: i === 0 ? 'title' : undefined,
          className: i === 0 ? 'font-semibold' : 'whitespace-nowrap tabular-nums',
        },
        cell: ({ row }) =>
          c.format === 'status' ? (
            <StatusChip status={String(row.original[c.key])} />
          ) : (
            cellText(c, row.original[c.key])
          ),
      })),
    [report.columns],
  );
  if (report.rows.length === 0) {
    return (
      <EmptyState
        message="No data matches these filters."
        action={{ label: 'Clear filters', onClick: onClear }}
      />
    );
  }
  const [one, many] = report.noun;
  const { chart } = report;
  return (
    <>
      <StatRow>
        {report.kpis.map((k) => (
          <StatTile key={k.label} {...k} />
        ))}
      </StatRow>
      <ChartCard
        title={chart.title}
        caption={`${rangeLabel(range)} · ${report.rows.length} ${report.rows.length === 1 ? one : many}`}
        className="mb-5"
      >
        <BarRows data={chart.rows} max={chart.max} unit={chart.unit} />
      </ChartCard>
      <DataTable
        label={chart.title}
        noun={many}
        data={report.rows}
        columns={columns}
        getRowId={(r) => String(r[report.columns[0].key])}
        page={page}
        onPageChange={onPage}
        empty="No data."
      />
    </>
  );
}
