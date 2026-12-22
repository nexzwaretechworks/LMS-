import { useId, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';

const MAX_BYTES = 2 * 1024 * 1024;

/** Checks the file and keeps its name only. Nothing is uploaded in this phase. */
export function FileUpload({
  label,
  fileName,
  onChange,
}: {
  label: string;
  fileName?: string;
  onChange: (name: string | undefined) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const id = useId();

  const pick = (file: File | undefined) => {
    if (!file) return;
    if (!/\.(png|svg)$/i.test(file.name)) return setError('Choose a PNG or SVG file.');
    if (file.size > MAX_BYTES) return setError('Choose a file of 2 MB or less.');
    setError('');
    onChange(file.name);
  };

  return (
    <div>
      <p className="mb-1.5 text-[13px] font-semibold text-ink/90">{label}</p>
      <div className="flex min-h-[42px] flex-wrap items-center gap-2.5 rounded-control border border-dashed border-control bg-subtle px-3 py-1.5">
        <input
          ref={input}
          id={id}
          type="file"
          accept=".png,.svg"
          aria-label={label}
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => {
            pick(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <Button variant="secondary" size="sm" onClick={() => input.current?.click()}>
          {fileName ? 'Replace file' : 'Choose file'}
        </Button>
        <span className="min-w-0 truncate text-[13px] text-muted">
          {fileName ?? 'PNG or SVG, up to 2 MB'}
        </span>
        {fileName && (
          <Button variant="ghost" size="sm" onClick={() => onChange(undefined)}>
            Remove
          </Button>
        )}
      </div>
      <p className="mt-1.5 text-xs text-muted">Simulated upload: only the file name is kept.</p>
      {error && (
        <p role="alert" className="mt-1 text-xs font-medium text-error">
          {error}
        </p>
      )}
    </div>
  );
}
