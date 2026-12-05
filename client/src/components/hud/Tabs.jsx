/*
  HUD tab bar (presentational): the page keeps its own tab state.
  <Tabs tabs={[{ id, label, icon? , badge? }]} active={tab} onChange={setTab} label="Admin sections" />
*/
export default function Tabs({ tabs, active, onChange, label, className = '' }) {
  return (
    <div role="tablist" aria-label={label} className={`flex gap-1 overflow-x-auto border-b border-hud-cyan/15 ${className}`}>
      {tabs.map(({ id, label: text, icon: Icon, badge }) => {
        const selected = id === active
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(id)}
            className={`relative -mb-px inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              selected
                ? 'border-hud-cyan text-hud-cyan-soft [text-shadow:0_0_12px_rgb(34_211_238/0.5)]'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            {Icon && <Icon className="h-4 w-4" aria-hidden="true" />}
            {text}
            {badge}
          </button>
        )
      })}
    </div>
  )
}
