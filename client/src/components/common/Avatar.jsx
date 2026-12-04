import { AVATAR_COLORS, avatarColorOf, initialsOf } from '../../constants/avatar.js'

const SIZES = {
  sm: 'h-7 w-7 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-20 w-20 text-2xl',
  xl: 'h-28 w-28 text-4xl',
}

// The user's uploaded picture, or their initials on a coloured circle.
// user: { id, name, avatarColor, avatarUrl }
export default function Avatar({ user, size = 'md', className = '' }) {
  const base = `${SIZES[size]} shrink-0 rounded-full ${className}`
  if (user.avatarUrl) {
    return <img src={user.avatarUrl} alt={user.name} className={`${base} object-cover`} />
  }
  return (
    <span
      aria-hidden="true"
      className={`${base} ${AVATAR_COLORS[avatarColorOf(user)]} inline-flex items-center justify-center font-bold text-white select-none`}
    >
      {initialsOf(user.name)}
    </span>
  )
}
