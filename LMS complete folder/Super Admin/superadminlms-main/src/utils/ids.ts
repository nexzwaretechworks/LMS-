/** Next ID after the highest existing one, so deleted or skipped numbers are never reused. */
export function nextId(prefix: string, existing: string[], width: number): string {
  const highest = existing.reduce((max, id) => {
    if (!id.startsWith(prefix)) return max;
    const rest = id.slice(prefix.length);
    return /^\d+$/.test(rest) ? Math.max(max, Number(rest)) : max;
  }, 0);
  return `${prefix}${String(highest + 1).padStart(width, '0')}`;
}

export const nextSchoolId = (ids: string[]) => nextId('ALS-SCH-', ids, 4);
export const nextAdminId = (schoolId: string, ids: string[]) => nextId(`${schoolId}-ADM`, ids, 2);
export const nextCreatorId = (ids: string[]) => nextId('ALS-CC-', ids, 3);

/** Demo only. A real backend must issue a one-time password that expires. */
export function temporaryPassword(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  return `Tmp-${[...bytes].map((b) => alphabet[b % alphabet.length]).join('')}-${new Date().getFullYear()}`;
}
