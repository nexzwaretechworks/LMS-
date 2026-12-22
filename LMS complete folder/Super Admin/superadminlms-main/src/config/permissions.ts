/*
 * Shape of a permission catalog. Each managed role has one:
 *   School Admin     -> modules/school-admins/permissions.ts
 *   Content Creator  -> modules/content-creators/permissions.ts
 * The keys are the contract with the future ALS backend, which stores them per account and must
 * enforce them. Switching a permission off here only changes demo data; nothing is enforced yet.
 */

export interface PermissionDef<K extends string> {
  key: K;
  /** Column heading and chip text. */
  short: string;
  title: string;
  detail: string;
  group: string;
}

/** The catalog's groups, in order, with their permissions. */
export function groupPermissions<K extends string>(defs: PermissionDef<K>[]) {
  const groups: { group: string; items: PermissionDef<K>[] }[] = [];
  for (const def of defs) {
    const found = groups.find((g) => g.group === def.group);
    if (found) found.items.push(def);
    else groups.push({ group: def.group, items: [def] });
  }
  return groups;
}

export const countGranted = <K extends string>(defs: PermissionDef<K>[], value: Record<K, boolean>) =>
  defs.filter((d) => value[d.key]).length;
