import { DIFFICULTY_STYLES } from '../../constants/rooms.js'

// Left side of the arena: problem statement, input/output format and examples.
// showHeader: false when the page already shows the title and difficulty (practice arena).
export default function ProblemPanel({ problem, showHeader = true }) {
  return (
    <div className="h-full overflow-y-auto p-6 space-y-6">
      {showHeader && (
        <div>
          <h1 className="text-2xl font-bold text-white">{problem.title}</h1>
          <span className={`text-sm font-medium capitalize ${DIFFICULTY_STYLES[problem.difficulty]}`}>
            {problem.difficulty}
          </span>
        </div>
      )}

      <div className="space-y-3 text-slate-300 leading-relaxed">
        {problem.description.map((paragraph, i) => (
          <p key={i}>{paragraph}</p>
        ))}
      </div>

      <section>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-400 mb-2">Input</h2>
        <p className="text-slate-300">{problem.inputFormat}</p>
      </section>

      <section>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-400 mb-2">Output</h2>
        <p className="text-slate-300">{problem.outputFormat}</p>
      </section>

      {problem.examples.map((example, i) => (
        <section key={i}>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-400 mb-2">Example {i + 1}</h2>
          <div className="rounded-lg bg-slate-900 border border-slate-700 p-4 space-y-3 text-sm">
            <div>
              <p className="text-slate-500 mb-1">Input</p>
              <pre className="font-mono text-white whitespace-pre-wrap">{example.input}</pre>
            </div>
            <div>
              <p className="text-slate-500 mb-1">Output</p>
              <pre className="font-mono text-white whitespace-pre-wrap">{example.output}</pre>
            </div>
            {example.explanation && <p className="text-slate-400">{example.explanation}</p>}
          </div>
        </section>
      ))}
    </div>
  )
}
