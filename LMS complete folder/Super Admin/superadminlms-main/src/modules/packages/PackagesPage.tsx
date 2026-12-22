import { useState } from 'react';
import { DetailRows, PageHeader } from '@/components/common/display';
import { CardsSkeleton, EmptyState, QueryView } from '@/components/common/states';
import { Chip, StatusChip } from '@/components/common/StatusChip';
import { Button, LinkButton } from '@/components/ui/button';
import { Drawer } from '@/components/ui/dialog';
import { usePage } from '@/hooks/usePage';
import { useQuery } from '@/hooks/useQuery';
import { usePolicies } from '@/hooks/useSettings';
import { useUrlState } from '@/hooks/useUrlState';
import { listBoards } from '@/modules/curriculum/service';
import { AssignModal } from '@/modules/subscriptions/PlanModals';
import type { PackageView } from '@/types';
import { classesLabel, CONTENT_TYPE_LABELS, formatNumber, plural } from '@/utils/format';
import { FEATURES } from './features';
import { listPackages } from './service';

const draftReason = (p: PackageView) =>
  p.status === 'published'
    ? undefined
    : 'This package is a draft. Publish it before assigning it to schools.';

export function PackagesPage() {
  usePage('Product Packages');
  const { pricePlaceholder } = usePolicies();
  const query = useQuery('packages', listPackages);
  const [state, setState] = useUrlState({ view: '' });
  const [assigning, setAssigning] = useState<PackageView | null>(null);
  const viewed = query.data?.find((p) => p.id === state.view);

  return (
    <>
      <PageHeader
        title="Product Packages"
        subtitle="Bundles of shared published courses that schools subscribe to. Content is reused, never copied per school."
        actions={<LinkButton to="/packages/new">Create Package</LinkButton>}
      />
      <QueryView
        query={query}
        what="packages"
        skeleton={<CardsSkeleton className="md:grid-cols-2 lg:grid-cols-3" />}
      >
        {(packages) =>
          packages.length === 0 ? (
            <EmptyState message="No packages yet. Create the first one." />
          ) : (
            <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {packages.map((p) => (
                <li key={p.id} className="card flex flex-col p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-md bg-info-soft px-2 py-0.5 text-xs font-semibold text-info">
                      {classesLabel(p.classes)}
                    </span>
                    <StatusChip status={p.status} />
                  </div>
                  <h2 className="mt-2.5 text-[19px]">{p.name}</h2>
                  <p className="mb-2 mt-1.5 flex-1 text-muted">{p.description || 'No description.'}</p>
                  <p className="mb-2.5 flex flex-wrap gap-x-4 text-[13px]">
                    <span>{plural(p.courses.length, 'course')}</span>
                    <span>{plural(p.schoolCount, 'school')}</span>
                    <span title="Pricing is pending approval">{pricePlaceholder}</span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="secondary"
                      className="h-9"
                      aria-label={`View ${p.name}`}
                      onClick={() => setState({ view: p.id })}
                    >
                      View
                    </Button>
                    <LinkButton
                      variant="secondary"
                      className="h-9"
                      to={`/packages/${p.id}/edit`}
                      aria-label={`Edit ${p.name}`}
                    >
                      Edit
                    </LinkButton>
                    <Button
                      className="h-9"
                      disabledReason={draftReason(p)}
                      aria-label={`Assign to school: ${p.name}`}
                      onClick={() => setAssigning(p)}
                    >
                      Assign to school
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )
        }
      </QueryView>
      {viewed && (
        <PackageDrawer
          pkg={viewed}
          onClose={() => setState({ view: '' })}
          onAssign={() => setAssigning(viewed)}
        />
      )}
      {assigning && <AssignModal pkg={assigning} onClose={() => setAssigning(null)} />}
    </>
  );
}

function PackageDrawer({
  pkg,
  onClose,
  onAssign,
}: {
  pkg: PackageView;
  onClose: () => void;
  onAssign: () => void;
}) {
  return (
    <Drawer
      width={460}
      eyebrow={pkg.id}
      title={pkg.name}
      onClose={onClose}
      footer={
        <div className="flex flex-wrap gap-2">
          <LinkButton variant="secondary" to={`/packages/${pkg.id}/edit`}>
            Edit package
          </LinkButton>
          <Button disabledReason={draftReason(pkg)} onClick={onAssign}>
            Assign to school
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        <div className="flex gap-2">
          <StatusChip status={pkg.status} />
          <Chip tone="info">{classesLabel(pkg.classes)}</Chip>
        </div>
        <PackageSummary pkg={pkg} courses={pkg.courses} schoolCount={pkg.schoolCount} />
      </div>
    </Drawer>
  );
}

/** Also used as the preview step of the package form. */
export function PackageSummary({
  pkg,
  courses,
  schoolCount,
}: {
  pkg: Omit<PackageView, 'id' | 'status' | 'createdAt' | 'schoolCount' | 'courses'>;
  courses: PackageView['courses'];
  schoolCount?: number;
}) {
  const { pricePlaceholder } = usePolicies();
  const boards = useQuery('boards', listBoards);
  const boardNames = pkg.boardIds.map(
    (id) => boards.data?.find((b) => b.id === id)?.name ?? id.toUpperCase(),
  );
  return (
    <>
      {pkg.description && <p className="text-muted">{pkg.description}</p>}
      <DetailRows
        rows={[
          ['Boards', boardNames.join(', ')],
          ['Classes', classesLabel(pkg.classes)],
          ['Subjects', pkg.subjects.join(', ')],
          ['Seat limit', formatNumber(pkg.seatLimit)],
          ['Validity', plural(pkg.validityMonths, 'month')],
          ['Price', `${pricePlaceholder} (pending approval)`],
          ...(schoolCount === undefined ? [] : [['Schools', formatNumber(schoolCount)] as [string, string]]),
        ]}
      />
      <section>
        <h3 className="mb-1.5 text-sm">Features</h3>
        <div className="flex flex-wrap gap-1.5">
          {FEATURES.filter((f) => pkg.features[f.key]).map((f) => (
            <Chip key={f.key} tone="info">
              {f.label}
            </Chip>
          ))}
          {!FEATURES.some((f) => pkg.features[f.key]) && <span className="text-muted">Courses only.</span>}
        </div>
      </section>
      <section>
        <h3 className="mb-1.5 text-sm">{plural(courses.length, 'course')}</h3>
        {courses.length === 0 && <p className="text-muted">No courses added.</p>}
        <ul className="space-y-2">
          {courses.map((c) => (
            <li key={c.id} className="rounded-control bg-subtle px-3 py-2">
              <span className="block font-medium">{c.title}</span>
              <span className="text-xs text-muted">
                {CONTENT_TYPE_LABELS[c.type]} · Class {c.classNo} · {c.subject}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
