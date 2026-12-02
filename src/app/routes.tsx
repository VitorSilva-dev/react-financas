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
      { index: true, element: <DashboardPage />, handle: { title: 'Painel', monthly: true } satisfies RouteHandle },
      {
        path: 'lancamentos',
        element: <TransactionsPage />,
        handle: { title: 'Lançamentos', monthly: true } satisfies RouteHandle,
      },
      { path: 'metas', element: <GoalsPage />, handle: { title: 'Metas' } satisfies RouteHandle },
      { path: '*', element: <NotFound />, handle: { title: 'Página não encontrada' } satisfies RouteHandle },
    ],
  },
]
