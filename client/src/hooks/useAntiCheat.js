import { useCallback, useEffect, useState } from 'react'
import { getSocket } from '../socket/socket.js'

/*
  Anti-cheat in the battle arena (M12). While `enabled` (battle running, editor not locked) it reports:
  - tab_switch:  the tab was hidden (another tab, minimised window)
  - window_blur: the window lost focus while the tab stayed visible (another app). Checked a moment later,
                 so a tab switch is not counted twice, and the page's own dialogs (window.confirm) are not
                 counted: JavaScript is paused while they are open, and focus is back when the check runs.
  - paste:       text pasted into the editor that was not copied inside the editor itself
                 (moving your own code around is fine). Short pastes are ignored.
  Only the event and the paste size are sent, never the pasted text. The server saves it and answers with
  how many events this player has; the player then sees a warning.
  Returns { warning, dismissWarning }. warning: { type, count } or null.
*/
const BLUR_CHECK_DELAY_MS = 300
const MIN_PASTE_CHARS = 20 // non-whitespace characters
const WARNING_VISIBLE_MS = 10_000

const squash = (text) => text.replace(/\s+/g, '')

export default function useAntiCheat({ roomCode, enabled, editor }) {
  const [warning, setWarning] = useState(null)
  const dismissWarning = useCallback(() => setWarning(null), [])

  const report = useCallback(
    (type, extra = {}) => {
      getSocket().emit('anticheat:event', { code: roomCode, type, ...extra }, (res) => {
        if (res?.ok) setWarning({ type, count: res.count, id: Date.now() })
      })
    },
    [roomCode]
  )

  // The warning goes away on its own after a while
  useEffect(() => {
    if (!warning) return
    const timer = setTimeout(() => setWarning(null), WARNING_VISIBLE_MS)
    return () => clearTimeout(timer)
  }, [warning])

  // Leaving the page: one event per "time away", whichever way the player left
  useEffect(() => {
    if (!enabled) return
    let away = false
    let blurTimer = null
    const leave = (type) => {
      if (away) return
      away = true
      report(type)
    }
    const onVisibility = () => {
      if (document.hidden) leave('tab_switch')
      else if (document.hasFocus()) away = false
    }
    const onBlur = () => {
      clearTimeout(blurTimer)
      blurTimer = setTimeout(() => {
        if (!document.hidden && !document.hasFocus()) leave('window_blur')
      }, BLUR_CHECK_DELAY_MS)
    }
    const onFocus = () => {
      clearTimeout(blurTimer)
      away = false
    }

    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('blur', onBlur)
    window.addEventListener('focus', onFocus)
    return () => {
      clearTimeout(blurTimer)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('blur', onBlur)
      window.removeEventListener('focus', onFocus)
    }
  }, [enabled, report])

  // Pastes into the Monaco editor
  useEffect(() => {
    if (!enabled || !editor) return
    const copiedInside = [] // recent text copied or cut inside the editor (whitespace removed)

    const onCopy = () => {
      const model = editor.getModel()
      const selection = editor.getSelection()
      if (!model || !selection) return
      // Copying with nothing selected copies the whole line in Monaco
      const text = selection.isEmpty() ? model.getLineContent(selection.startLineNumber) : model.getValueInRange(selection)
      copiedInside.push(squash(text))
      if (copiedInside.length > 20) copiedInside.shift()
    }
    const node = editor.getContainerDomNode()
    // Capture phase: runs before Monaco handles the copy, while the selection is still there
    node.addEventListener('copy', onCopy, true)
    node.addEventListener('cut', onCopy, true)

    const pasteListener = editor.onDidPaste(({ range }) => {
      const text = editor.getModel()?.getValueInRange(range) ?? ''
      const content = squash(text)
      if (content.length < MIN_PASTE_CHARS || copiedInside.includes(content)) return
      report('paste', { chars: text.length, lines: text.split('\n').length })
    })

    return () => {
      node.removeEventListener('copy', onCopy, true)
      node.removeEventListener('cut', onCopy, true)
      pasteListener.dispose()
    }
  }, [enabled, editor, report])

  return { warning, dismissWarning }
}
