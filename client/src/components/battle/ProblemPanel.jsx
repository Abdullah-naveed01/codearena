import { DifficultyBadge } from '../hud/Badges.jsx'

// Left side of the arena: problem statement, input/output format and examples.
// showHeader: false when the page already shows the title and difficulty (practice arena).
function SectionTitle({ children }) {
  return <h2 className="mb-2 flex items-center gap-2 hud-label !text-hud-cyan-soft before:h-px before:w-3 before:bg-hud-cyan/60">{children}</h2>
}

export default function ProblemPanel({ problem, showHeader = true }) {
  return (
    <div className="h-full space-y-6 overflow-y-auto p-5 sm:p-6">
      {showHeader && (
        <div>
          <h1 className="font-display text-xl font-bold tracking-wide text-white sm:text-2xl">{problem.title}</h1>
          <DifficultyBadge difficulty={problem.difficulty} className="mt-2" />
        </div>
      )}

      <div className="space-y-3 text-[15px] leading-relaxed text-slate-200">
        {problem.description.map((paragraph, i) => (
          <p key={i}>{paragraph}</p>
        ))}
      </div>

      <section>
        <SectionTitle>Input</SectionTitle>
        <p className="rounded-lg border-l-2 border-hud-cyan/40 bg-hud-cyan/5 px-3 py-2 text-sm leading-relaxed text-slate-200">{problem.inputFormat}</p>
      </section>

      <section>
        <SectionTitle>Output</SectionTitle>
        <p className="rounded-lg border-l-2 border-hud-cyan/40 bg-hud-cyan/5 px-3 py-2 text-sm leading-relaxed text-slate-200">{problem.outputFormat}</p>
      </section>

      {problem.examples.map((example, i) => (
        <section key={i}>
          <SectionTitle>Example {i + 1}</SectionTitle>
          <div className="overflow-hidden rounded-lg border border-hud-cyan/15 bg-hud-950/70 text-sm">
            <div className="grid divide-hud-cyan/10 sm:grid-cols-2 sm:divide-x">
              <div className="p-3">
                <p className="hud-label mb-1.5">Input</p>
                <pre className="whitespace-pre-wrap break-all font-mono text-white">{example.input}</pre>
              </div>
              <div className="border-t border-hud-cyan/10 p-3 sm:border-t-0">
                <p className="hud-label mb-1.5">Output</p>
                <pre className="whitespace-pre-wrap break-all font-mono text-emerald-200">{example.output}</pre>
              </div>
            </div>
            {example.explanation && <p className="border-t border-hud-cyan/10 px-3 py-2 text-slate-300">{example.explanation}</p>}
          </div>
        </section>
      ))}
    </div>
  )
}
