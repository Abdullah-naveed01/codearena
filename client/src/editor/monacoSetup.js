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
