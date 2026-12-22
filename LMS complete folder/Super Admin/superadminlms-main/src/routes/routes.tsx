import { Navigate, type RouteObject } from 'react-router-dom';
import { AdminLayout } from '@/layouts/AdminLayout';
import { LoginPage } from '@/modules/auth/LoginPage';
import { CrashPage, NotFoundPage } from './ErrorPages';
import { RequireAuth } from './RequireAuth';

export const routes: RouteObject[] = [
  {
    errorElement: <CrashPage />,
    children: [
      { path: '/login', element: <LoginPage /> },
      {
        element: (
          <RequireAuth>
            <AdminLayout />
          </RequireAuth>
        ),
        children: [
          { index: true, element: <Navigate to="/dashboard" replace /> },
          {
            // Keeps the sidebar on screen when one page fails.
            errorElement: <CrashPage />,
            children: [
              {
                path: 'dashboard',
                lazy: async () => ({
                  Component: (await import('@/modules/dashboard/DashboardPage')).DashboardPage,
                }),
              },
              {
                path: 'schools',
                lazy: async () => ({
                  Component: (await import('@/modules/schools/SchoolsPage')).SchoolsPage,
                }),
              },
              {
                path: 'schools/new',
                lazy: async () => ({
                  Component: (await import('@/modules/schools/AddSchoolPage')).AddSchoolPage,
                }),
              },
              {
                path: 'schools/:schoolId',
                lazy: async () => ({
                  Component: (await import('@/modules/schools/SchoolDetailsPage')).SchoolDetailsPage,
                }),
              },
              {
                path: 'creators/new',
                lazy: async () => ({
                  Component: (await import('@/modules/content-creators/AddCreatorPage')).AddCreatorPage,
                }),
              },
              {
                path: 'creators/:creatorId?',
                lazy: async () => ({
                  Component: (await import('@/modules/content-creators/CreatorsPage')).CreatorsPage,
                }),
              },
              {
                path: 'curriculum',
                lazy: async () => ({
                  Component: (await import('@/modules/curriculum/CurriculumPage')).CurriculumPage,
                }),
              },
              {
                path: 'library',
                lazy: async () => ({
                  Component: (await import('@/modules/content-library/LibraryPage')).LibraryPage,
                }),
              },
              {
                path: 'packages',
                lazy: async () => ({
                  Component: (await import('@/modules/packages/PackagesPage')).PackagesPage,
                }),
              },
              {
                path: 'packages/new',
                lazy: async () => ({
                  Component: (await import('@/modules/packages/PackageFormPage')).PackageFormPage,
                }),
              },
              {
                path: 'packages/:packageId/edit',
                lazy: async () => ({
                  Component: (await import('@/modules/packages/PackageFormPage')).PackageFormPage,
                }),
              },
              {
                path: 'subscriptions',
                lazy: async () => ({
                  Component: (await import('@/modules/subscriptions/SubscriptionsPage')).SubscriptionsPage,
                }),
              },
              {
                path: 'gamification',
                lazy: async () => ({
                  Component: (await import('@/modules/gamification/GamificationPage')).GamificationPage,
                }),
              },
              {
                path: 'assessments',
                lazy: async () => ({
                  Component: (await import('@/modules/assessments/AssessmentsPage')).AssessmentsPage,
                }),
              },
              {
                path: 'reports',
                lazy: async () => ({
                  Component: (await import('@/modules/reports/ReportsPage')).ReportsPage,
                }),
              },
              {
                path: 'users',
                lazy: async () => ({ Component: (await import('@/modules/users/UsersPage')).UsersPage }),
              },
              {
                path: 'notifications',
                lazy: async () => ({
                  Component: (await import('@/modules/notifications/NotificationsPage')).NotificationsPage,
                }),
              },
              {
                path: 'settings/:section?',
                lazy: async () => ({
                  Component: (await import('@/modules/settings/SettingsPage')).SettingsPage,
                }),
              },
              { path: '*', element: <NotFoundPage /> },
            ],
          },
        ],
      },
    ],
  },
];
