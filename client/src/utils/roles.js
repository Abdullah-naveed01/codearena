// Admins manage the platform and do not play (M12); hosts and players do
export const PLAYING_ROLES = ['host', 'player']

export const isAdmin = (user) => user?.role === 'admin'

// Where a user lands after login: admins go straight to the admin panel
export const homePath = (user) => (isAdmin(user) ? '/admin' : '/dashboard')
