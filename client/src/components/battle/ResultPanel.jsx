import { CheckCircle2, Loader2, Terminal, XCircle } from 'lucide-react'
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
        <div role="status" className="flex items-start gap-3">
          <Loader2 className="mt-0.5 h-5 w-5 shrink-0 animate-spin text-hud-cyan" aria-hidden="true" />
          <div className="min-w-0 flex-1 space-y-2">
            <p className="font-medium text-hud-cyan-soft">
              {judging === 'run' ? 'Running your code on the examples...' : 'Judging your code on all tests...'}
            </p>
            {progress && <p className="font-mono tabular-nums text-slate-300">{progress}</p>}
            <div className="h-1 max-w-xs overflow-hidden rounded-full bg-hud-cyan/10" aria-hidden="true">
              <div className="h-full w-1/3 animate-[hud-scan_1.4s_ease-in-out_infinite] rounded-full bg-hud-cyan shadow-glow" />
            </div>
          </div>
        </div>
      ) : !result ? (
        <p className="flex items-start gap-2 text-slate-400">
          <Terminal className="mt-0.5 h-4 w-4 shrink-0 text-hud-cyan/70" aria-hidden="true" />
          <span>
            <span className="text-slate-200">Run</span> checks your code on the examples.{' '}
            <span className="text-slate-200">Submit</span> checks it on every test, including hidden ones.
          </span>
        </p>
      ) : result.type === 'error' ? (
        <p className="flex items-start gap-2 text-red-300">
          <XCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {result.message}
        </p>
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
  return <span className={`font-display font-semibold tracking-wide ${v.color} ${className}`}>{v.label}</span>
}

function OutputBox({ label, text, error = false }) {
  return (
    <div className="min-w-0">
      <p className="hud-label mb-1">{label}</p>
      <pre
        className={`max-h-40 overflow-y-auto whitespace-pre-wrap break-all rounded-md border px-3 py-2 font-mono ${
          error ? 'border-hud-red/30 bg-hud-red/5 text-red-300' : 'border-hud-cyan/15 bg-hud-950/70 text-white'
        }`}
      >
        {text === '' ? <span className="text-slate-500">(empty)</span> : text}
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
      <div className="flex flex-wrap gap-2">
        {examples.map((e, i) => {
          const ok = e.verdict === 'accepted'
          const Icon = ok ? CheckCircle2 : XCircle
          return (
            <button
              key={i}
              onClick={() => setSelected(i)}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1 transition-colors ${
                i === selected ? 'border-hud-cyan/60 bg-hud-cyan/10 text-white shadow-glow-sm' : 'border-hud-cyan/15 text-slate-300 hover:bg-hud-cyan/5'
              }`}
            >
              <Icon className={`h-3.5 w-3.5 ${VERDICTS[e.verdict]?.color}`} aria-label={ok ? 'passed' : 'failed'} />
              Example {i + 1}
            </button>
          )
        })}
      </div>

      <p>
        <VerdictLabel verdict={example.verdict} />
        <span className="text-slate-400"> · {example.timeMs} ms</span>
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
  const pct = total > 0 ? (passed / total) * 100 : 0

  return (
    <div className="space-y-3">
      <div className={`rounded-lg border px-4 py-3 ${v?.badge ?? ''}`}>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <VerdictLabel verdict={verdict} className="text-xl" />
          <span className="text-slate-200">
            <span className="font-display">
              {passed} / {total}
            </span>{' '}
            tests passed
          </span>
          {maxTimeMs !== undefined && <span className="text-slate-400">slowest test: {maxTimeMs} ms</span>}
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/30" aria-hidden="true">
          <div className={`h-full rounded-full ${verdict === 'accepted' ? 'bg-hud-green' : 'bg-hud-cyan'}`} style={{ width: `${pct}%` }} />
        </div>
      </div>

      {failedTest && (
        <div className="space-y-3">
          <p className="text-slate-200">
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
