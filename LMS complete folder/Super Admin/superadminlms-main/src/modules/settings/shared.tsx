import type { FormEventHandler, ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import type { Settings } from '@/types';

export interface SectionProps {
  settings: Settings;
}

export function SectionCard({
  title,
  description,
  onSubmit,
  saving,
  children,
}: {
  title: string;
  description?: string;
  /** Adds the "Save changes" footer. */
  onSubmit?: FormEventHandler<HTMLFormElement>;
  saving?: boolean;
  children: ReactNode;
}) {
  const body = (
    <>
      <h2 className="text-[17px]">{title}</h2>
      {description && <p className="mt-0.5 text-muted">{description}</p>}
      <div className="mt-4 space-y-4">{children}</div>
    </>
  );
  const style = 'card p-5 md:p-6';
  if (!onSubmit) {
    return (
      <section aria-label={title} className={style}>
        {body}
      </section>
    );
  }
  return (
    <form noValidate aria-label={title} className={style} onSubmit={onSubmit}>
      {body}
      <div className="mt-4 flex justify-end border-t border-line pt-4">
        <Button type="submit" loading={saving}>
          Save changes
        </Button>
      </div>
    </form>
  );
}
