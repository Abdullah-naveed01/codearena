import { BarChart3, DoorOpen, Dumbbell, LayoutDashboard, ShieldCheck, Trophy, UserRound } from 'lucide-react'

/*
  The sidebar items. Same items and role rules as the old navbar:
  - admins get Admin instead of Dashboard (M12: admins do not play)
  - everyone: Practice, Leaderboard
  - hosts: My Rooms, Analytics (M11)
  - everyone: Profile
*/
export function navItemsFor(user) {
  if (!user) return []
  return [
    user.role === 'admin'
      ? { to: '/admin', label: 'Admin', icon: ShieldCheck }
      : { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/practice', label: 'Practice', icon: Dumbbell },
    { to: '/leaderboard', label: 'Leaderboard', icon: Trophy },
    ...(user.role === 'host'
      ? [
          { to: '/my-rooms', label: 'My Rooms', icon: DoorOpen },
          { to: '/analytics', label: 'Analytics', icon: BarChart3 },
        ]
      : []),
    { to: `/profile/${user.id}`, label: 'Profile', icon: UserRound },
  ]
}

// The title shown in the top bar for the current path (display only)
const TITLES = [
  [/^\/dashboard$/, 'Dashboard'],
  [/^\/admin$/, 'Admin Panel'],
  [/^\/practice$/, 'Practice'],
  [/^\/practice\/[^/]+$/, 'Practice Arena'],
  [/^\/leaderboard$/, 'Leaderboard'],
  [/^\/profile\//, 'Profile'],
  [/^\/my-rooms$/, 'My Rooms'],
  [/^\/analytics$/, 'Class Analytics'],
  [/^\/rooms\/new$/, 'Create Room'],
  [/^\/rooms\/[^/]+\/battle$/, 'Battle'],
  [/^\/rooms\/[^/]+\/host$/, 'Host View'],
  [/^\/rooms\/[^/]+\/results$/, 'Results'],
  [/^\/rooms\/[^/]+$/, 'Lobby'],
]
export function pageTitle(pathname) {
  return TITLES.find(([re]) => re.test(pathname))?.[1] ?? 'CodeArena'
}

// Pages with a full-height code editor: the sidebar starts collapsed there so the editor stays large
export function isArenaPage(pathname) {
  return /^\/rooms\/[^/]+\/battle$/.test(pathname) || /^\/practice\/[^/]+$/.test(pathname)
}
