import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowRight,
  Award,
  BookOpen,
  CircleHelp,
  Grid2x2,
  Move,
  Plus,
  Type,
  type LucideIcon,
} from 'lucide-react';
import { Fragment, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Note, PageHeader } from '@/components/common/display';
import { CardsSkeleton, QueryView } from '@/components/common/states';
import { StatusChip } from '@/components/common/StatusChip';
import { FormField } from '@/components/forms/FormField';
import { Button } from '@/components/ui/button';
import { Input, Select, Switch } from '@/components/ui/controls';
import { Tabs } from '@/components/ui/tabs';
import { useMutation } from '@/hooks/useMutation';
import { usePage } from '@/hooks/usePage';
import { useQuery } from '@/hooks/useQuery';
import { useUrlState } from '@/hooks/useUrlState';
import type { Badge, Competition, GameTemplate, Gamification, Level, Treasure, XpRule } from '@/types';
import { cn } from '@/utils/cn';
import { formatDate } from '@/utils/dates';
import { requiredText, wholeNumber } from '@/utils/validation';
import { GamePreview } from './GamePreview';
import { getGamification, saveGamification } from './service';

const TABS = [
  { value: 'templates', label: 'Game templates' },
  { value: 'xp', label: 'XP rules' },
  { value: 'badges', label: 'Badges and levels' },
  { value: 'competitions', label: 'Competitions' },
  { value: 'treasure', label: 'Virtual treasure' },
];

export function GamificationPage() {
  usePage('Gamification');
  const query = useQuery('gamification', getGamification);
  const [state, setState] = useUrlState({ tab: 'templates' });
  const tab = TABS.some((t) => t.value === state.tab) ? state.tab : 'templates';
  return (
    <>
      <PageHeader
        title="Gamification"
        subtitle="Turn reusable game templates on or off and set platform-wide reward rules. Creators fill templates with syllabus questions."
      />
      <section
        aria-label="Primary learning journey"
        className="card mb-5 flex flex-wrap items-center gap-x-4 gap-y-2.5 px-[18px] py-4"
      >
        <h2 className="font-sans text-sm">Primary learning journey</h2>
        <ol className="flex flex-wrap items-center gap-2">
          {['Theory', 'Video', 'Practice game', 'Competition', 'Treasure'].map((x, i) => (
            <Fragment key={x}>
              {i > 0 && (
                <li aria-hidden>
                  <ArrowRight className="size-3.5 text-muted" />
                </li>
              )}
              <li className="rounded-full bg-info-soft px-3 py-1 text-[13px] font-semibold text-navy">{x}</li>
            </Fragment>
          ))}
        </ol>
        <p className="text-[13px] text-muted lg:ml-auto">Classes 9–12 use a calmer, less playful style.</p>
      </section>
      <Tabs label="Gamification" value={tab} onChange={(v) => setState({ tab: v })} items={TABS}>
        <QueryView query={query} what="gamification settings" skeleton={<CardsSkeleton />}>
          {(data: Gamification) => (
            <>
              {tab === 'templates' && <Templates templates={data.templates} />}
              {tab === 'xp' && <XpRules rules={data.xpRules} />}
              {tab === 'badges' && <BadgesAndLevels badges={data.badges} levels={data.levels} />}
              {tab === 'competitions' && <Competitions competitions={data.competitions} />}
              {tab === 'treasure' && <TreasureSettings treasure={data.treasure} />}
            </>
          )}
        </QueryView>
      </Tabs>
    </>
  );
}

const LOOK: Record<string, [icon: LucideIcon, colour: string]> = {
  match: [Grid2x2, 'bg-[#E9F0FF]'],
  drag: [Move, 'bg-[#FFF3DC]'],
  memory: [BookOpen, 'bg-[#E5F6EE]'],
  math: [Plus, 'bg-[#F0EBFB]'],
  word: [Type, 'bg-[#FDECEC]'],
  quiz: [CircleHelp, 'bg-[#DDE6FA]'],
};
const AGE_GROUPS = [
  { value: '1-5', label: 'Classes 1–5' },
  { value: '6-8', label: 'Classes 6–8' },
  { value: '9-10', label: 'Classes 9–10' },
  { value: '11-12', label: 'Classes 11–12' },
  { value: 'all', label: 'All classes' },
];

function Templates({ templates }: { templates: GameTemplate[] }) {
  const [preview, setPreview] = useState<GameTemplate | null>(null);
  const [busy, setBusy] = useState('');
  const save = useMutation(
    (changed: GameTemplate, _message: string) =>
      saveGamification({ templates: templates.map((t) => (t.id === changed.id ? changed : t)) }),
    { success: (_, __, message) => message },
  );
  const update = (changed: GameTemplate, message: string) => {
    setBusy(changed.id);
    void save.run(changed, message);
  };
  return (
    <>
      <ul className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {templates.map((t) => {
          const [Icon, colour] = LOOK[t.id];
          return (
            <li key={t.id} className="card flex flex-col p-[18px]">
              <span
                className={cn(
                  'mb-2.5 flex h-[84px] items-center justify-center rounded-control text-navy',
                  colour,
                )}
              >
                <Icon className="size-8" strokeWidth={1.8} aria-hidden />
              </span>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base">{t.name}</h3>
                <StatusChip status={t.enabled ? 'enabled' : 'disabled'} />
              </div>
              <p className="mb-2 mt-1.5 flex-1 text-[13px] text-muted">{t.description}</p>
              <FormField
                label={
                  <>
                    Age group<span className="sr-only"> for {t.name}</span>
                  </>
                }
              >
                {(f) => (
                  <Select
                    {...f}
                    value={t.ageGroup}
                    disabled={save.pending}
                    options={AGE_GROUPS}
                    onChange={(e) =>
                      update({ ...t, ageGroup: e.target.value }, `Age group for ${t.name} saved`)
                    }
                  />
                )}
              </FormField>
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                <Button variant="secondary" aria-label={`Preview ${t.name}`} onClick={() => setPreview(t)}>
                  Preview
                </Button>
                <Button
                  variant={t.enabled ? 'secondary' : 'primary'}
                  aria-label={`${t.enabled ? 'Disable' : 'Enable'} ${t.name}`}
                  loading={save.pending && busy === t.id}
                  disabled={save.pending}
                  onClick={() =>
                    update({ ...t, enabled: !t.enabled }, `${t.name} ${t.enabled ? 'disabled' : 'enabled'}`)
                  }
                >
                  {t.enabled ? 'Disable' : 'Enable'}
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
      {preview && <GamePreview template={preview} onClose={() => setPreview(null)} />}
    </>
  );
}

const xpSchema = z.object({
  rules: z.array(
    z
      .object({
        id: z.string(),
        activity: z.string(),
        xp: wholeNumber(0, 1000, 'Enter 0 to 1,000.'),
        dailyCap: z
          .string()
          .refine(
            (v) => v === '' || (/^\d+$/.test(v) && Number(v) <= 10_000),
            'Enter 0 to 10,000, or leave it empty.',
          ),
      })
      .refine((r) => r.dailyCap === '' || Number(r.dailyCap) >= r.xp, {
        path: ['dailyCap'],
        message: 'The cap must cover one activity.',
      }),
  ),
});

function XpRules({ rules }: { rules: XpRule[] }) {
  const form = useForm({
    resolver: zodResolver(xpSchema),
    defaultValues: {
      rules: rules.map((r) => ({ ...r, dailyCap: r.dailyCap === null ? '' : String(r.dailyCap) })),
    },
  });
  const save = useMutation(saveGamification, {
    success: 'XP rules saved',
    onSuccess: () => form.reset(form.getValues()),
  });
  const errors = form.formState.errors.rules;
  return (
    <form
      noValidate
      onSubmit={form.handleSubmit((v) =>
        save.run({
          xpRules: v.rules.map((r) => ({ ...r, dailyCap: r.dailyCap === '' ? null : Number(r.dailyCap) })),
        }),
      )}
    >
      <div className="card max-w-[760px] overflow-hidden">
        <div
          aria-hidden
          className="hidden h-9 grid-cols-[1fr_190px_190px] items-center gap-3 border-b border-line bg-subtle px-3.5 text-xs font-semibold uppercase tracking-wide text-muted md:grid"
        >
          <span>Activity</span>
          <span>XP awarded</span>
          <span>Daily cap</span>
        </div>
        {rules.map((r, i) => {
          const error = errors?.[i]?.xp?.message ?? errors?.[i]?.dailyCap?.message;
          return (
            <div
              key={r.id}
              role="group"
              aria-label={r.activity}
              className="grid grid-cols-2 items-center gap-3 border-b border-line px-3.5 py-3 last:border-0 md:grid-cols-[1fr_190px_190px]"
            >
              <span className="col-span-2 font-semibold md:col-span-1">{r.activity}</span>
              <label>
                <span className="mb-1 block text-xs text-muted md:sr-only">XP awarded</span>
                <Input
                  type="number"
                  min={0}
                  className="max-w-[120px]"
                  aria-invalid={Boolean(errors?.[i]?.xp)}
                  aria-describedby={error ? `xp-error-${i}` : undefined}
                  {...form.register(`rules.${i}.xp`, { valueAsNumber: true })}
                />
              </label>
              <label>
                <span className="mb-1 block text-xs text-muted md:sr-only">Daily cap</span>
                <Input
                  inputMode="numeric"
                  placeholder="No cap"
                  className="max-w-[120px]"
                  aria-invalid={Boolean(errors?.[i]?.dailyCap)}
                  aria-describedby={error ? `xp-error-${i}` : undefined}
                  {...form.register(`rules.${i}.dailyCap`)}
                />
              </label>
              {error && (
                <p id={`xp-error-${i}`} className="col-span-full text-xs font-medium text-error">
                  {error}
                </p>
              )}
            </div>
          );
        })}
      </div>
      <p className="my-3 text-[13px] text-muted">Leave a daily cap empty for no limit.</p>
      <Button type="submit" loading={save.pending}>
        Save XP rules
      </Button>
    </form>
  );
}

const levelsSchema = z
  .object({
    levels: z.array(
      z.object({
        level: z.number(),
        name: requiredText('level name'),
        minXp: wholeNumber(0, 1_000_000, 'Enter a whole number.'),
      }),
    ),
  })
  .superRefine(({ levels }, ctx) =>
    levels.forEach((l, i) => {
      if (i > 0 && l.minXp <= levels[i - 1].minXp) {
        ctx.addIssue({
          code: 'custom',
          path: ['levels', i, 'minXp'],
          message: `Level ${l.level} must need more XP than level ${l.level - 1}.`,
        });
      }
    }),
  );

function BadgesAndLevels({ badges, levels }: { badges: Badge[]; levels: Level[] }) {
  const saveBadge = useMutation(
    (badge: Badge) => saveGamification({ badges: badges.map((b) => (b.id === badge.id ? badge : b)) }),
    { success: (_, b) => `${b.name} ${b.enabled ? 'enabled' : 'disabled'}` },
  );
  const form = useForm({ resolver: zodResolver(levelsSchema), defaultValues: { levels } });
  const saveLevels = useMutation(saveGamification, { success: 'Levels saved' });
  const errors = form.formState.errors.levels;
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <section aria-label="Badges" className="card p-5">
        <h2 className="mb-2 text-[17px]">Badges</h2>
        <ul className="divide-y divide-line">
          {badges.map((b) => (
            <li key={b.id} className="flex items-center gap-3 py-3 last:pb-0">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent/20 text-warning">
                <Award className="size-5" aria-hidden />
              </span>
              <span className="min-w-0 flex-1 leading-snug">
                <span className="block font-semibold">{b.name}</span>
                <span className="text-[13px] text-muted">{b.rule}</span>
              </span>
              <span className="text-[13px] text-muted">{b.enabled ? 'On' : 'Off'}</span>
              <Switch
                aria-label={`${b.name} badge`}
                checked={b.enabled}
                disabled={saveBadge.pending}
                onCheckedChange={(enabled) => saveBadge.run({ ...b, enabled })}
              />
            </li>
          ))}
        </ul>
      </section>
      <form
        noValidate
        aria-label="Levels"
        className="card p-5"
        onSubmit={form.handleSubmit((v) => saveLevels.run({ levels: v.levels }))}
      >
        <h2 className="mb-3 text-[17px]">Levels</h2>
        <div className="space-y-3">
          {levels.map((l, i) => {
            const error = errors?.[i]?.name?.message ?? errors?.[i]?.minXp?.message;
            return (
              <div key={l.level} role="group" aria-label={`Level ${l.level}`}>
                <div className="flex items-end gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-control bg-info-soft font-heading font-semibold text-info">
                    {l.level}
                  </span>
                  <label className="min-w-0 flex-1 text-xs text-muted">
                    Name
                    <Input
                      className="mt-1"
                      aria-invalid={Boolean(errors?.[i]?.name)}
                      {...form.register(`levels.${i}.name`)}
                    />
                  </label>
                  <label className="w-28 text-xs text-muted">
                    From XP
                    <Input
                      type="number"
                      min={0}
                      className="mt-1"
                      readOnly={i === 0}
                      title={i === 0 ? 'The first level always starts at 0 XP.' : undefined}
                      aria-invalid={Boolean(errors?.[i]?.minXp)}
                      {...form.register(`levels.${i}.minXp`, { valueAsNumber: true })}
                    />
                  </label>
                </div>
                {error && (
                  <p role="alert" className="mt-1 text-xs font-medium text-error">
                    {error}
                  </p>
                )}
              </div>
            );
          })}
        </div>
        <Button type="submit" className="mt-4" loading={saveLevels.pending}>
          Save levels
        </Button>
      </form>
    </div>
  );
}

function Competitions({ competitions }: { competitions: Competition[] }) {
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Note tone="warning">Competition rules are pending approval. These entries are examples.</Note>
        <Button disabledReason="Competition rules are pending approval, so new competitions cannot be added yet.">
          New competition
        </Button>
      </div>
      <ul className="grid gap-4 md:grid-cols-2">
        {competitions.map((c) => (
          <li key={c.id} className="card p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[17px]">{c.name}</h2>
              <StatusChip status={c.status} />
            </div>
            <p className="mt-1 text-muted">
              {c.classes} · {c.format}
            </p>
            <p className="mt-1 text-[13px] text-muted">Starts {formatDate(c.startsAt)}</p>
          </li>
        ))}
      </ul>
    </>
  );
}

const UNLOCK_RULES = [
  { value: 'competition', label: 'After taking part in a competition' },
  { value: 'chapter', label: 'After finishing every activity in a chapter' },
  { value: 'level', label: 'After reaching a new level' },
];

function TreasureSettings({ treasure }: { treasure: Treasure }) {
  const [value, setValue] = useState(treasure);
  const save = useMutation(saveGamification, { success: 'Virtual treasure settings saved' });
  return (
    <form
      className="card max-w-[640px] space-y-4 p-5"
      onSubmit={(e) => {
        e.preventDefault();
        void save.run({ treasure: value });
      }}
    >
      <div className="flex items-center justify-between gap-4 rounded-card border border-line px-4 py-3">
        <span className="leading-snug">
          <span className="block font-semibold">Virtual treasure</span>
          <span className="text-[13px] text-muted">Show a treasure at the end of the learning journey</span>
        </span>
        <Switch
          aria-label="Virtual treasure"
          checked={value.enabled}
          onCheckedChange={(enabled) => setValue({ ...value, enabled })}
        />
      </div>
      <FormField
        label="Unlock rule"
        hint={value.enabled ? undefined : 'Turn on virtual treasure to choose a rule.'}
      >
        {(f) => (
          <Select
            {...f}
            disabled={!value.enabled}
            value={value.unlockRule}
            options={UNLOCK_RULES}
            onChange={(e) => setValue({ ...value, unlockRule: e.target.value as Treasure['unlockRule'] })}
          />
        )}
      </FormField>
      <Note>Treasures are pictures only. Reward redemption and avatars are planned for Phase 2.</Note>
      <Button type="submit" loading={save.pending}>
        Save
      </Button>
    </form>
  );
}
