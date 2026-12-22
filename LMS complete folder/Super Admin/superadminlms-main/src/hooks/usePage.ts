import { useEffect } from 'react';
import { useUi, type Crumb } from '@/store/ui';

/** Sets the browser title, the phone top bar title and the breadcrumbs. */
export function usePage(title: string, crumbs: Crumb[] = [{ label: title }]) {
  const setPage = useUi((s) => s.setPage);
  const key = JSON.stringify(crumbs);
  useEffect(() => {
    setPage(title, JSON.parse(key) as Crumb[]);
    document.title = `${title} · ALS Super Admin`;
  }, [title, key, setPage]);
}
