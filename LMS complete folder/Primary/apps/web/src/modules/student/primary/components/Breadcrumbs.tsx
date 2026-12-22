import { Fragment } from 'react';
import { Link } from 'react-router-dom';

export interface Crumb {
  label: string;
  to?: string;
}

/** The demo's breadcrumb bar, as a labelled nav. The last crumb is the current page. */
export function Breadcrumbs({ items, className = '' }: { items: Crumb[]; className?: string }) {
  return (
    <nav className={`breadcrumbs-bar ${className}`.trim()} aria-label="Breadcrumb">
      {items.map((c, i) => (
        <Fragment key={`${c.label}-${i}`}>
          {i > 0 && (
            <>
              {' '}
              <span className="bc-sep" aria-hidden="true">{'>'}</span>{' '}
            </>
          )}
          {c.to && i < items.length - 1 ? (
            <Link to={c.to} className="breadcrumb-link">{c.label}</Link>
          ) : (
            <span className="bc-curr" aria-current="page">{c.label}</span>
          )}
        </Fragment>
      ))}
    </nav>
  );
}
