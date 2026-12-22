import { SCHOOL_LEVELS } from '@als/content';
import { useEffect } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { z } from 'zod';
import { FieldGroup, FormField } from '@/components/forms/FormField';
import { ClassChips, PillChips } from '@/components/forms/ToggleChips';
import { Select } from '@/components/ui/controls';
import type { Allocation, Board } from '@/types';
import { cn } from '@/utils/cn';
import { levelClasses, levelCoverage } from './levels';

export const allocationSchema = z.object({
  boardId: z.string().min(1, 'Choose a board.'),
  classes: z.array(z.number()).min(1, 'Select at least one class.'),
  subjects: z.array(z.string()).min(1, 'Select at least one subject.'),
});

/**
 * Board, school levels, classes and the subjects that board offers for those classes.
 * A level is a shortcut for its classes, so the stored allocation stays board, classes and subjects.
 */
export function AllocationFields({ form, boards }: { form: UseFormReturn<Allocation>; boards: Board[] }) {
  const { errors, isSubmitted } = form.formState;
  const { boardId, classes, subjects } = form.watch();
  const board = boards.find((b) => b.id === boardId);
  const offered = (board?.subjects ?? []).filter((s) => s.classes.some((c) => classes.includes(c)));
  const kept = subjects.filter((name) => offered.some((s) => s.name === name));
  const { setValue } = form;

  // Drop subjects that the new board or classes do not offer.
  useEffect(() => {
    if (kept.length !== subjects.length) setValue('subjects', kept, { shouldDirty: true });
  });

  return (
    <div className="space-y-5">
      <FormField label="Board" required className="max-w-[320px]" error={errors.boardId?.message}>
        {(f) => (
          <Select
            {...f}
            {...form.register('boardId')}
            options={boards.map((b) => ({ value: b.id, label: b.fullName }))}
          />
        )}
      </FormField>
      <FieldGroup
        label="School levels"
        hint="Choosing a level selects all of its classes. Fine-tune them below."
      >
        <div className="flex flex-wrap gap-2">
          {SCHOOL_LEVELS.map((level) => {
            const coverage = levelCoverage(level.id, classes);
            const own = levelClasses(level.id);
            return (
              <button
                key={level.id}
                type="button"
                aria-pressed={coverage === 'all' ? true : coverage === 'some' ? 'mixed' : false}
                className={cn(
                  'touch h-10 rounded-full border px-3.5 font-semibold transition-colors duration-hover',
                  coverage === 'all'
                    ? 'border-primary bg-primary text-white'
                    : coverage === 'some'
                      ? 'border-primary bg-info-soft text-primary'
                      : 'border-control bg-surface text-ink hover:border-primary/60 hover:bg-info-soft',
                )}
                onClick={() => {
                  const next =
                    coverage === 'all'
                      ? classes.filter((n) => !own.includes(n))
                      : [...new Set([...classes, ...own])].sort((a, b) => a - b);
                  setValue('classes', next, { shouldDirty: true, shouldValidate: isSubmitted });
                }}
              >
                {level.label}
                <span className="ml-1.5 text-xs font-normal opacity-80">
                  {level.fromClass}–{level.toClass}
                </span>
              </button>
            );
          })}
        </div>
      </FieldGroup>
      <FieldGroup label="Classes" required error={errors.classes?.message}>
        <ClassChips
          value={classes}
          onChange={(v) => setValue('classes', v, { shouldDirty: true, shouldValidate: isSubmitted })}
        />
      </FieldGroup>
      <FieldGroup
        label="Subjects"
        required
        hint={`From the approved ${board?.name ?? ''} syllabus in Curriculum`}
        error={errors.subjects?.message}
      >
        {offered.length > 0 ? (
          <PillChips
            options={offered.map((s) => ({ value: s.name, label: s.name }))}
            value={subjects}
            onChange={(v) => setValue('subjects', v, { shouldDirty: true, shouldValidate: isSubmitted })}
          />
        ) : (
          <p className="rounded-control border border-dashed border-control px-3 py-2.5 text-[13px] text-muted">
            {classes.length === 0
              ? 'Select classes to see their subjects.'
              : 'This board has no subjects for these classes. Add them in Curriculum.'}
          </p>
        )}
      </FieldGroup>
    </div>
  );
}
