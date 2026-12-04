// Loads the practice arena's code (it includes the Monaco editor, which is large).
// App.jsx uses it for lazy loading; the Practice list calls it early, so opening a problem is instant.
export const loadPracticeArena = () => import('./PracticeArena.jsx')
