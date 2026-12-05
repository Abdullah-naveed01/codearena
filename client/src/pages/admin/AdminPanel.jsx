import { useSearchParams } from 'react-router-dom'
import AdminOverview from '../../components/admin/AdminOverview.jsx'
import AdminUsers from '../../components/admin/AdminUsers.jsx'
import AdminProblems from '../../components/admin/AdminProblems.jsx'
import AdminReports from '../../components/admin/AdminReports.jsx'

const TABS = [
  { id: 'overview', label: 'Overview', Component: AdminOverview },
  { id: 'users', label: 'Users', Component: AdminUsers },
  { id: 'problems', label: 'Problems', Component: AdminProblems },
  { id: 'reports', label: 'Reports & Flags', Component: AdminReports },
]

// /admin (admins only, M12). The open tab is in the URL (?tab=users), so it survives a refresh and can be linked.
export default function AdminPanel() {
  const [searchParams, setSearchParams] = useSearchParams()
  const tab = TABS.find((t) => t.id === searchParams.get('tab')) ?? TABS[0]
  const { Component } = tab

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10">
      <div>
        <h1 className="text-3xl font-bold text-white">Admin Panel</h1>
        <p className="text-sm text-slate-400">Manage users and problems, review anti-cheat reports and see how the platform is used.</p>
      </div>

      <div role="tablist" className="flex flex-wrap gap-1 border-b border-slate-700">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={t.id === tab.id}
            onClick={() => setSearchParams({ tab: t.id })}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium ${
              t.id === tab.id ? 'border-indigo-400 text-white' : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <Component />
    </div>
  )
}
