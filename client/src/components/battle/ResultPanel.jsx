import { useState } from 'react'
import { VERDICTS } from '../../constants/verdicts.js'
import useJudgeProgress, { describeProgress } from '../../hooks/useJudgeProgress.js'

// Shown under the editor: output of "Run", or the verdict of "Submit".
// While judging: live progress from the server ("In queue... 12 s").
export default function ResultPanel({ judging, result }) {
  const progress = describeProgress(useJudgeProgress(Boolean(judging)))
  return (
    <div className="h-full overflow-y-auto p-4 text-sm">
      {judging ? (
        <div className="space-y-1">
          <p className="text-slate-400 animate-pulse">
            {judging === 'run' ? 'Running your code on the examples...' : 'Judging your code on all tests...'}
          </p>
          {progress && <p className="tabular-nums text-slate-300">{progress}</p>}
        </div>
      ) : !result ? (
        <p className="text-slate-500">
          <span className="text-slate-300">Run</span> checks your code on the examples.{' '}
          <span className="text-slate-300">Submit</span> checks it on every test, including hidden ones.
        </p>
      ) : result.type === 'error' ? (
        <p className="text-red-300">{result.message}</p>
      ) : result.data.compileError !== undefined ? (
        <CompileError output={result.data.compileError} />
      ) : result.type === 'run' ? (
        <RunResult examples={result.data.examples} />
      ) : (
        <SubmitResult data={result.data} />
      )}
    </div>
  )
}

function VerdictLabel({ verdict, className = '' }) {
  const v = VERDICTS[verdict] ?? { label: verdict, color: 'text-white' }
  return <span className={`font-semibold ${v.color} ${className}`}>{v.label}</span>
}

function OutputBox({ label, text, error = false }) {
  return (
    <div>
      <p className="text-slate-500 mb-1">{label}</p>
      <pre
        className={`font-mono whitespace-pre-wrap break-all rounded-md bg-slate-900 border border-slate-700 px-3 py-2 max-h-40 overflow-y-auto ${
          error ? 'text-red-300' : 'text-white'
        }`}
      >
        {text === '' ? <span className="text-slate-600">(empty)</span> : text}
      </pre>
    </div>
  )
}

function CompileError({ output }) {
  return (
    <div className="space-y-2">
      <VerdictLabel verdict="compile_error" className="text-lg" />
      <OutputBox label="Compiler output" text={output} error />
    </div>
  )
}

// One tab per example, each with input, expected and actual output
function RunResult({ examples }) {
  const [selected, setSelected] = useState(0)
  const example = examples[selected]

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        {examples.map((e, i) => (
          <button
            key={i}
            onClick={() => setSelected(i)}
            className={`rounded-md px-3 py-1 border ${
              i === selected ? 'border-slate-500 bg-slate-700' : 'border-slate-700 hover:bg-slate-700/50'
            }`}
          >
            <span className={VERDICTS[e.verdict]?.color}>{e.verdict === 'accepted' ? '✓' : '✗'}</span> Example{' '}
            {i + 1}
          </button>
        ))}
      </div>

      <p>
        <VerdictLabel verdict={example.verdict} />
        <span className="text-slate-500"> · {example.timeMs} ms</span>
        {example.message && <span className="text-slate-400"> · {example.message}</span>}
      </p>
      <div className="grid gap-3 md:grid-cols-3">
        <OutputBox label="Input" text={example.input} />
        <OutputBox label="Expected output" text={example.expectedOutput} />
        <OutputBox label="Your output" text={example.output} />
      </div>
      {example.stderr && <OutputBox label="Errors" text={example.stderr} error />}
    </div>
  )
}

function SubmitResult({ data }) {
  const { verdict, passed, total, maxTimeMs, failedTest } = data
  const v = VERDICTS[verdict]

  return (
    <div className="space-y-3">
      <div className={`flex flex-wrap items-center gap-4 rounded-lg border px-4 py-3 ${v?.badge ?? ''}`}>
        <VerdictLabel verdict={verdict} className="text-xl" />
        <span className="text-slate-300">
          {passed} / {total} tests passed
        </span>
        {maxTimeMs !== undefined && <span className="text-slate-500">slowest test: {maxTimeMs} ms</span>}
      </div>

      {failedTest && (
        <div className="space-y-3">
          <p className="text-slate-300">
            Failed on test {failedTest.number}
            {failedTest.hidden ? ' (a hidden test)' : ' (an example)'}
            {failedTest.message && <span className="text-slate-400">: {failedTest.message}</span>}
          </p>
          {!failedTest.hidden && (
            <>
              <div className="grid gap-3 md:grid-cols-3">
                <OutputBox label="Input" text={failedTest.input} />
                <OutputBox label="Expected output" text={failedTest.expectedOutput} />
                <OutputBox label="Your output" text={failedTest.output} />
              </div>
              {failedTest.stderr && <OutputBox label="Errors" text={failedTest.stderr} error />}
            </>
          )}
        </div>
      )}
    </div>
  )
}
