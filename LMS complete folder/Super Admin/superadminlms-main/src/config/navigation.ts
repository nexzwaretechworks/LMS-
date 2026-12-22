import {
  Bell,
  BookText,
  ChartNoAxesColumn,
  CreditCard,
  Folder,
  LayoutDashboard,
  Package,
  PenLine,
  School,
  SlidersVertical,
  SquareCheck,
  Trophy,
  Users,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/schools', label: 'School Management', icon: School },
  { to: '/creators', label: 'Content Creators', icon: PenLine },
  { to: '/curriculum', label: 'Curriculum', icon: BookText },
  { to: '/library', label: 'Content Library', icon: Folder },
  { to: '/packages', label: 'Product Packages', icon: Package },
  { to: '/subscriptions', label: 'Subscriptions', icon: CreditCard },
  { to: '/gamification', label: 'Gamification', icon: Trophy },
  { to: '/assessments', label: 'Assessments', icon: SquareCheck },
  { to: '/reports', label: 'Reports & Analytics', icon: ChartNoAxesColumn },
  { to: '/users', label: 'User Management', icon: Users },
  { to: '/notifications', label: 'Notifications', icon: Bell },
  { to: '/settings', label: 'Settings', icon: SlidersVertical },
];

/** Extra destinations the global search can find. */
export const SEARCHABLE_PAGES = [
  ...NAV_ITEMS.map(({ to, label }) => ({ to, label, detail: 'Page' })),
  { to: '/schools/new', label: 'Add School', detail: 'School Management' },
  { to: '/schools?tab=admins', label: 'School Admins', detail: 'School Management' },
  { to: '/schools?tab=admins&admin=new', label: 'Add School Admin', detail: 'School Management' },
  { to: '/schools?tab=admin-permissions', label: 'School Admin permissions', detail: 'School Management' },
  { to: '/creators/new', label: 'Add Creator', detail: 'Content Creators' },
  { to: '/creators?tab=permissions', label: 'Creator permissions', detail: 'Content Creators' },
  { to: '/creators?tab=content', label: 'Creator content tracking', detail: 'Content Creators' },
  { to: '/creators?tab=activity', label: 'Creator activity', detail: 'Content Creators' },
  { to: '/packages/new', label: 'Create Package', detail: 'Product Packages' },
  { to: '/gamification?tab=xp', label: 'XP rules', detail: 'Gamification' },
  { to: '/assessments?tab=questions', label: 'Question bank', detail: 'Assessments' },
  { to: '/settings/security', label: 'Security and password', detail: 'Settings' },
  { to: '/settings/roles', label: 'Roles and permissions', detail: 'Settings' },
  { to: '/settings/audit', label: 'Audit log', detail: 'Settings' },
  { to: '/settings/reset', label: 'Reset demo data', detail: 'Settings' },
];
