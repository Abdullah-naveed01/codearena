// Load Monaco from our own bundle instead of a CDN, so the editor also works offline (e.g. during a demo).
import { loader } from '@monaco-editor/react'
import * as monaco from 'monaco-editor'
import EditorWorker from 'monaco-editor/editor/editor.worker?worker'
import TsWorker from 'monaco-editor/language/typescript/ts.worker?worker'

// Monaco runs language features in Web Workers. JavaScript gets its own worker;
// Python and C++ only need the basic editor worker (syntax colouring).
self.MonacoEnvironment = {
  getWorker(_workerId, label) {
    if (label === 'typescript' || label === 'javascript') return new TsWorker()
    return new EditorWorker()
  },
}

loader.config({ monaco })

// HUD editor theme (navy background, cyan accents), used by the battle and practice arenas
monaco.editor.defineTheme('codearena-hud', {
  base: 'vs-dark',
  inherit: true,
  rules: [
    { token: 'comment', foreground: '64809f', fontStyle: 'italic' },
    { token: 'keyword', foreground: '22d3ee' },
    { token: 'string', foreground: '86efac' },
    { token: 'number', foreground: 'fbbf24' },
    { token: 'type', foreground: 'a5b4fc' },
    { token: 'delimiter', foreground: '94a3b8' },
  ],
  colors: {
    'editor.background': '#060e1f',
    'editor.foreground': '#e2e8f0',
    'editorLineNumber.foreground': '#2c4566',
    'editorLineNumber.activeForeground': '#67e8f9',
    'editor.lineHighlightBackground': '#0f1e3680',
    'editor.lineHighlightBorder': '#00000000',
    'editorCursor.foreground': '#22d3ee',
    'editor.selectionBackground': '#22d3ee33',
    'editor.inactiveSelectionBackground': '#22d3ee1a',
    'editorIndentGuide.background1': '#1b2f4d',
    'editorIndentGuide.activeBackground1': '#2c4566',
    'editorBracketMatch.background': '#22d3ee22',
    'editorBracketMatch.border': '#22d3ee88',
    'editorWidget.background': '#0a1628',
    'editorWidget.border': '#22d3ee40',
    'editorSuggestWidget.background': '#0a1628',
    'editorSuggestWidget.border': '#22d3ee40',
    'editorSuggestWidget.selectedBackground': '#22d3ee26',
    'scrollbarSlider.background': '#22d3ee26',
    'scrollbarSlider.hoverBackground': '#22d3ee40',
    'scrollbarSlider.activeBackground': '#22d3ee59',
  },
})
export const EDITOR_THEME = 'codearena-hud'
