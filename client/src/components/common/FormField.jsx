// A labelled input with an error message underneath
export default function FormField({ label, name, error, ...inputProps }) {
  return (
    <div>
      <label htmlFor={name} className="block text-sm font-medium text-slate-300 mb-1">
        {label}
      </label>
      <input
        id={name}
        name={name}
        className={`w-full rounded-md bg-slate-900 border px-3 py-2 text-white outline-none focus:ring-2 ${
          error
            ? 'border-red-500 focus:ring-red-500/40'
            : 'border-slate-600 focus:ring-indigo-500/40 focus:border-indigo-500'
        }`}
        {...inputProps}
      />
      {error && <p className="mt-1 text-sm text-red-400">{error}</p>}
    </div>
  )
}
