import { NavLink, useParams } from 'react-router-dom';
import { PageHeader } from '@/components/common/display';
import { EmptyState, TableSkeleton } from '@/components/common/states';
import { useShowActive } from '@/hooks/useShowActive';
import { usePage } from '@/hooks/usePage';
import { useSettings } from '@/hooks/useSettings';
import { cn } from '@/utils/cn';
import {
  AcademicSection,
  BrandingSection,
  PreferencesSection,
  ProfileSection,
  SecuritySection,
} from './sections';
import { AuditSection, IntegrationsSection, ResetSection, RolesSection } from './platformSections';

const SECTIONS = [
  { id: 'profile', label: 'Profile', Component: ProfileSection },
  { id: 'security', label: 'Security', Component: SecuritySection },
  { id: 'branding', label: 'Branding', Component: BrandingSection },
  { id: 'academic', label: 'Academic defaults', Component: AcademicSection },
  { id: 'notifications', label: 'Notification preferences', Component: PreferencesSection },
  { id: 'roles', label: 'Roles and permissions', Component: RolesSection },
  { id: 'audit', label: 'Audit log', Component: AuditSection },
  { id: 'integrations', label: 'Integrations', Component: IntegrationsSection },
  { id: 'reset', label: 'Reset demo data', Component: ResetSection },
];

export function SettingsPage() {
  const { section = 'profile' } = useParams();
  const current = SECTIONS.find((s) => s.id === section);
  const settings = useSettings();
  const bar = useShowActive<HTMLElement>(section);
  usePage('Settings', [{ label: 'Settings', to: '/settings' }, { label: current?.label ?? 'Not found' }]);
  return (
    <>
      <PageHeader title="Settings" subtitle="Your profile and platform-wide configuration." />
      <div className="grid items-start gap-5 md:grid-cols-[220px_1fr]">
        <nav ref={bar} aria-label="Settings sections" className="card min-w-0 overflow-x-auto p-2">
          <ul className="flex gap-1 md:block md:space-y-0.5">
            {SECTIONS.map((s) => (
              <li key={s.id}>
                <NavLink
                  to={`/settings/${s.id}`}
                  className={cn(
                    'touch flex min-h-[37px] items-center whitespace-nowrap rounded-lg px-3 font-medium transition-colors duration-hover focus-visible:-outline-offset-2',
                    s === current ? 'bg-info-soft text-primary' : 'hover:bg-subtle',
                  )}
                  // "/settings" itself shows the profile.
                  aria-current={s === current ? 'page' : undefined}
                >
                  {s.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="min-w-0">
          {!current ? (
            <EmptyState message="This settings section does not exist. Choose one from the list." />
          ) : settings ? (
            <current.Component key={current.id} settings={settings} />
          ) : (
            <TableSkeleton />
          )}
        </div>
      </div>
    </>
  );
}
