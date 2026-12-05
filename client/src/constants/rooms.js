export const LANGUAGES = [
  { value: 'javascript', label: 'JavaScript' },
  { value: 'python', label: 'Python' },
  { value: 'cpp', label: 'C++' },
]

export const LANGUAGE_LABELS = Object.fromEntries(LANGUAGES.map((l) => [l.value, l.label]))

export const DIFFICULTIES = [
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hard', label: 'Hard' },
]

// Where a room's problem comes from (room setting problemSource)
export const PROBLEM_SOURCES = [
  { value: 'bank', label: 'Instant - from problem bank', short: 'Problem bank', hint: 'A saved, tested problem. Ready at once.' },
  {
    value: 'ai',
    label: 'New AI problem (may take up to a minute)',
    short: 'New AI problem',
    hint: 'Usually instant from the ready pool; a saved problem is shown if the AI takes over 20 s.',
  },
]
export const PROBLEM_SOURCE_LABELS = Object.fromEntries(PROBLEM_SOURCES.map((s) => [s.value, s.short]))

export const DIFFICULTY_STYLES = {
  easy: 'text-green-400',
  medium: 'text-yellow-400',
  hard: 'text-red-400',
}

export const ROOM_CODE_REGEX = /^[A-Z0-9]{6}$/
