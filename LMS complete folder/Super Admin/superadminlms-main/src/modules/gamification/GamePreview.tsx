import type { ReactNode } from 'react';
import { Modal } from '@/components/ui/dialog';
import type { GameTemplate } from '@/types';
import { cn } from '@/utils/cn';

const BLUE = 'bg-primary';
const NAVY = 'bg-navy';
const GREEN = 'bg-success';
const BROWN = 'bg-warning';
const HIDDEN = 'bg-[#7484A8]';

function Tiles({ items, columns }: { items: [text: string, colour: string][]; columns: string }) {
  return (
    <div className={cn('grid gap-2', columns)}>
      {items.map(([text, colour], i) => (
        <span
          key={i}
          className={cn(
            'flex aspect-square items-center justify-center rounded-control px-1 text-center font-heading text-lg font-semibold text-white',
            colour,
          )}
        >
          {text}
        </span>
      ))}
    </div>
  );
}

const Box = ({ children, className }: { children: ReactNode; className?: string }) => (
  <span
    className={cn(
      'rounded-control border border-line bg-surface px-3 py-2.5 text-center font-semibold',
      className,
    )}
  >
    {children}
  </span>
);

const SAMPLES: Record<string, ReactNode> = {
  match: (
    <Tiles
      columns="grid-cols-4"
      items={[['3', BLUE], ['×', NAVY], ['7', GREEN], ['?', HIDDEN], ['?', HIDDEN], ['3', NAVY], ['?', HIDDEN], ['7', BROWN]]} // prettier-ignore
    />
  ),
  drag: (
    <div className="space-y-3">
      <div className="flex flex-wrap justify-center gap-2">
        {['Rose', 'Sparrow', 'Mango tree', 'Goat'].map((x) => (
          <Box key={x}>{x}</Box>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        {['Plants', 'Animals'].map((x) => (
          <span
            key={x}
            className="flex h-28 items-start justify-center rounded-control border-2 border-dashed border-primary/50 pt-3 font-semibold text-primary"
          >
            {x}
          </span>
        ))}
      </div>
    </div>
  ),
  memory: (
    <Tiles
      columns="grid-cols-4"
      items={[['cat', GREEN], ['?', HIDDEN], ['?', HIDDEN], ['sun', BLUE], ['?', HIDDEN], ['hat', GREEN], ['?', HIDDEN], ['?', HIDDEN]]} // prettier-ignore
    />
  ),
  math: (
    <div className="space-y-4 text-center">
      <p className="text-[13px] font-semibold text-muted">Round 3 of 10 · 12 seconds left</p>
      <p className="font-heading text-4xl font-semibold">8 × 7 = ?</p>
      <div className="grid grid-cols-4 gap-2">
        {['54', '56', '63', '48'].map((x) => (
          <Box key={x} className={x === '56' ? 'border-success text-success' : ''}>
            {x}
          </Box>
        ))}
      </div>
    </div>
  ),
  word: (
    <Tiles
      columns="grid-cols-5"
      items={[...'PLANTOEXURWAFTEQKTMR'].map((c, i): [string, string] => [c, i < 5 ? BLUE : HIDDEN])}
    />
  ),
  quiz: (
    <div className="space-y-3">
      <p className="text-[13px] font-semibold text-muted">Streak: 4 correct answers</p>
      <p className="font-heading text-lg font-semibold">Which planet is the largest?</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {['Mars', 'Jupiter', 'Venus', 'Earth'].map((x) => (
          <Box key={x} className={x === 'Jupiter' ? 'border-success text-success' : ''}>
            {x}
          </Box>
        ))}
      </div>
    </div>
  ),
};

export function GamePreview({ template, onClose }: { template: GameTemplate; onClose: () => void }) {
  return (
    <Modal title={`Preview: ${template.name}`} closable wide onClose={onClose}>
      <div className="rounded-card bg-subtle p-4">{SAMPLES[template.id]}</div>
      <p className="mt-3 text-[13px] text-muted">
        Sample picture, not a playable game. Creators supply real questions and assets per lesson.
      </p>
    </Modal>
  );
}
