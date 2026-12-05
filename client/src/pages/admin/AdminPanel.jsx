import { useSearchParams } from 'react-router-dom'
import { BookOpen, LayoutDashboard, ShieldAlert, ShieldCheck, Users } from 'lucide-react'
import AdminOverview from '../../components/admin/AdminOverview.jsx'
import AdminUsers from '../../components/admin/AdminUsers.jsx'
import AdminProblems from '../../components/admin/AdminProblems.jsx'
import AdminReports from '../../components/admin/AdminReports.jsx'
import PageHeader from '../../components/hud/PageHeader.jsx'
import Tabs from '../../components/hud/Tabs.jsx'

const TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, Component: AdminOverview },
  { id: 'users', label: 'Users', icon: Users, Component: AdminUsers },
  { id: 'problems', label: 'Problems', icon: BookOpen, Component: AdminProblems },
  { id: 'reports', label: 'Reports & Flags', icon: ShieldAlert, Component: AdminReports },
]

// /admin (admins only, M12). The open tab is in the URL (?tab=users), so it survives a refresh and can be linked.
export default function AdminPanel() {
  const [searchParams, setSearchParams] = useSearchParams()
  const tab = TABS.find((t) => t.id === searchParams.get('tab')) ?? TABS[0]
  const { Component } = tab

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:py-10">
      <PageHeader
        icon={ShieldCheck}
        eyebrow="Control room"
        title="Admin Panel"
        className=""
        subtitle="Manage users and problems, review anti-cheat reports and see how the platform is used."
      />

      <Tabs tabs={TABS} active={tab.id} onChange={(id) => setSearchParams({ tab: id })} label="Admin sections" />

      <Component />
    </div>
  )
}
