// Avatar background colours. The names match AVATAR_COLORS in server/src/models/User.js.
// Full class names are written out so Tailwind includes them in the build.
export const AVATAR_COLORS = {
  indigo: 'bg-indigo-500',
  sky: 'bg-sky-500',
  emerald: 'bg-emerald-500',
  amber: 'bg-amber-500',
  rose: 'bg-rose-500',
  violet: 'bg-violet-500',
  teal: 'bg-teal-500',
  orange: 'bg-orange-500',
}

const COLOR_NAMES = Object.keys(AVATAR_COLORS)

// A user who never picked a colour gets one worked out from their id, so it is always the same
export function avatarColorOf(user) {
  if (user.avatarColor) return user.avatarColor
  const sum = [...String(user.id)].reduce((total, ch) => total + ch.charCodeAt(0), 0)
  return COLOR_NAMES[sum % COLOR_NAMES.length]
}

// "Ada Lovelace" -> "AL", "ada" -> "A"
export function initialsOf(name = '') {
  const words = name.trim().split(/\s+/).filter(Boolean)
  return words
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('')
}
