import type { RouteObject } from 'react-router'
import { DashboardPage } from '../features/dashboard/DashboardPage'
import { GoalsPage } from '../features/goals/GoalsPage'
import { TransactionsPage } from '../features/transactions/TransactionsPage'
import { AppShell, type RouteHandle } from './AppShell'
import { NotFound, RouteError } from './RouteViews'

export const routes: RouteObject[] = [
  {
    element: <AppShell />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <DashboardPage />, handle: { page: 'dashboard', monthly: true } satisfies RouteHandle },
      {
        path: 'lancamentos',
        element: <TransactionsPage />,
        handle: { page: 'transactions', monthly: true } satisfies RouteHandle,
      },
      { path: 'metas', element: <GoalsPage />, handle: { page: 'goals' } satisfies RouteHandle },
      { path: '*', element: <NotFound />, handle: { page: 'notFound' } satisfies RouteHandle },
    ],
  },
]
