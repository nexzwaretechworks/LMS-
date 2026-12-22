import { useRouteError } from 'react-router-dom';
import { Button, LinkButton } from '@/components/ui/button';
import { usePage } from '@/hooks/usePage';

export function NotFoundPage() {
  usePage('Page not found');
  return (
    <div className="card mx-auto mt-10 max-w-lg p-8 text-center">
      <p className="font-heading text-5xl font-semibold text-primary">404</p>
      <h1 className="mt-3 text-2xl">Page not found</h1>
      <p className="mb-6 mt-2 text-muted">The address may be wrong, or the page may have moved.</p>
      <LinkButton to="/dashboard">Go to the dashboard</LinkButton>
    </div>
  );
}

export function CrashPage() {
  const error = useRouteError();
  return (
    <div role="alert" className="card mx-auto mt-10 max-w-lg p-8 text-center">
      <h1 className="text-2xl">This page stopped working</h1>
      <p className="mt-2 text-muted">
        {error instanceof Error ? error.message : 'An unexpected error occurred.'}
      </p>
      <div className="mt-6 flex justify-center gap-2.5">
        <Button onClick={() => window.location.reload()}>Reload</Button>
        <LinkButton variant="secondary" to="/dashboard">
          Go to the dashboard
        </LinkButton>
      </div>
    </div>
  );
}
