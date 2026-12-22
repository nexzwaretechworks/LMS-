import type { ReactNode } from 'react';
import { Bar, BarChart, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ProgressBar } from '@/components/common/display';
import { useReducedMotion } from '@/hooks/useMediaQuery';
import { cn } from '@/utils/cn';
import { formatNumber } from '@/utils/format';

export function ChartCard({
  title,
  caption,
  action,
  className,
  children,
}: {
  title: string;
  caption?: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn('card min-w-0 p-5', className)} aria-label={title}>
      <div className="mb-3.5 flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 className="text-[17px]">{title}</h2>
        {caption && <span className="text-[13px] text-muted">{caption}</span>}
        {action}
      </div>
      {children}
    </section>
  );
}

interface Point {
  label: string;
  value: number;
}

function ChartTip({ active, payload }: { active?: boolean; payload?: { payload: Point }[] }) {
  if (!active || !payload?.[0]) return null;
  const { label, value } = payload[0].payload;
  return (
    <div className="rounded-lg bg-ink px-3 py-2 text-xs text-white shadow-pop">
      <strong className="font-semibold">{formatNumber(value)}</strong> · {label}
    </div>
  );
}

/** Vertical bars for a count over time, with a table for screen readers. */
export function ColumnChart({ data, label }: { data: Point[]; label: string }) {
  const reduced = useReducedMotion();
  return (
    <>
      <div className="h-[224px]" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 22, right: 0, bottom: 0, left: 0 }} accessibilityLayer={false}>
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={{ stroke: 'rgb(var(--line))' }}
              tick={{ fill: 'rgb(var(--muted))', fontSize: 12 }}
              tickMargin={10}
              height={34}
            />
            <YAxis hide allowDecimals={false} domain={[0, (max: number) => Math.max(max, 2)]} />
            <Tooltip content={<ChartTip />} cursor={{ fill: 'rgb(var(--info-soft))', opacity: 0.6 }} />
            <Bar
              dataKey="value"
              fill="rgb(var(--primary))"
              radius={[4, 4, 0, 0]}
              maxBarSize={44}
              isAnimationActive={!reduced}
              animationDuration={600}
            >
              <LabelList
                dataKey="value"
                position="top"
                fontSize={12}
                fontWeight={600}
                fill="rgb(var(--ink))"
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <table className="sr-only">
        <caption>{label}</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.label}>
              <th scope="row">{d.label}</th>
              <td>{d.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

/** Horizontal bars with the value written next to each one. */
export function BarRows({
  data,
  max,
  unit = '',
  tone = 'primary',
  layout = 'inline',
}: {
  data: Point[];
  max?: number;
  unit?: '' | '%';
  tone?: 'primary' | 'navy';
  layout?: 'inline' | 'stacked';
}) {
  const top = max ?? Math.max(1, ...data.map((d) => d.value));
  return (
    <ul className={layout === 'stacked' ? 'space-y-3' : 'space-y-2.5'}>
      {data.map((d) => {
        const value = `${formatNumber(d.value)}${unit}`;
        const bar = (
          <ProgressBar
            value={d.value}
            max={top}
            tone={tone}
            label={`${d.label}: ${value}`}
            className="h-2.5"
          />
        );
        return layout === 'stacked' ? (
          <li key={d.label}>
            <div className="mb-1 flex justify-between gap-4 text-[13px]">
              <span>{d.label}</span>
              <span className="font-semibold tabular-nums">{value}</span>
            </div>
            {bar}
          </li>
        ) : (
          <li
            key={d.label}
            className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 text-[13px] md:grid-cols-[216px_1fr_76px]"
          >
            <span className="truncate" title={d.label}>
              {d.label}
            </span>
            <span className="text-right font-semibold tabular-nums md:order-3">{value}</span>
            <div className="col-span-2 md:order-2 md:col-span-1">{bar}</div>
          </li>
        );
      })}
    </ul>
  );
}
