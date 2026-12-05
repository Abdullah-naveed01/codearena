import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import FormField from '../../components/common/FormField.jsx'
import api, { parseApiError } from '../../api/client.js'
import { DIFFICULTIES, LANGUAGES, PROBLEM_SOURCES } from '../../constants/rooms.js'
import { Check, PlusCircle, Sparkles, Database } from 'lucide-react'
import Alert from '../../components/hud/Alert.jsx'
import GlassPanel from '../../components/hud/GlassPanel.jsx'
import GlowButton from '../../components/hud/GlowButton.jsx'
import PageHeader from '../../components/hud/PageHeader.jsx'

// A selectable HUD option tile (radio or checkbox label)
const optionClass = (on) =>
  `cursor-pointer rounded-lg border px-3 py-2.5 text-sm transition-all has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-hud-cyan/70 ${
    on ? 'border-hud-cyan bg-hud-cyan/10 text-white shadow-glow-sm' : 'border-hud-cyan/15 bg-hud-950/40 text-slate-300 hover:border-hud-cyan/40'
  }`
const DIFFICULTY_DOT = { easy: 'bg-hud-green', medium: 'bg-hud-amber', hard: 'bg-hud-red' }
const SOURCE_ICON = { bank: Database, ai: Sparkles }

function validate(form) {
  const errors = {}
  if (form.topic.trim().length > 100) errors.topic = 'Topic must be at most 100 characters'
  const time = Number(form.timeLimit)
  if (!Number.isInteger(time) || time < 5 || time > 120) {
    errors.timeLimit = 'Enter a whole number from 5 to 120'
  }
  const max = Number(form.maxPlayers)
  if (!Number.isInteger(max) || max < 2 || max > 50) {
    errors.maxPlayers = 'Enter a whole number from 2 to 50'
  }
  const attempts = Number(form.maxAttempts)
  if (!Number.isInteger(attempts) || attempts < 1 || attempts > 10) {
    errors.maxAttempts = 'Enter a whole number from 1 to 10'
  }
  if (form.languages.length === 0) errors.languages = 'Pick at least one language'
  return errors
}

export default function CreateRoom() {
  const navigate = useNavigate()
  const [form, setForm] = useState({
    topic: '',
    difficulty: 'medium',
    timeLimit: '30',
    maxPlayers: '10',
    maxAttempts: '3',
    languages: LANGUAGES.map((l) => l.value),
    problemSource: 'bank',
  })
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
    setErrors({ ...errors, [e.target.name]: undefined })
  }

  const toggleLanguage = (value) => {
    const languages = form.languages.includes(value)
      ? form.languages.filter((l) => l !== value)
      : [...form.languages, value]
    setForm({ ...form, languages })
    setErrors({ ...errors, languages: undefined })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setServerError('')
    const found = validate(form)
    setErrors(found)
    if (Object.keys(found).length) return

    setSubmitting(true)
    try {
      const res = await api.post('/rooms', {
        settings: {
          topic: form.topic.trim(),
          difficulty: form.difficulty,
          timeLimit: Number(form.timeLimit),
          maxPlayers: Number(form.maxPlayers),
          maxAttempts: Number(form.maxAttempts),
          languages: form.languages,
          problemSource: form.problemSource,
        },
      })
      navigate(`/rooms/${res.data.room.code}`)
    } catch (err) {
      const { message, fieldErrors } = parseApiError(err)
      setServerError(message)
      setErrors(fieldErrors)
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <PageHeader icon={PlusCircle} title="Create a room" subtitle="Pick the settings, then share the room code with your players." />
      <GlassPanel as="form" onSubmit={handleSubmit} noValidate glow className="space-y-6 p-6 sm:p-8">
        {serverError && <Alert tone="danger">{serverError}</Alert>}

        <FormField
          label="Topic (optional)"
          name="topic"
          placeholder="e.g. Arrays, Strings, Dynamic Programming"
          value={form.topic}
          onChange={handleChange}
          error={errors.topic}
        />

        <fieldset>
          <legend className="hud-label mb-2 block !text-slate-300">Difficulty</legend>
          <div className="grid grid-cols-3 gap-2">
            {DIFFICULTIES.map((d) => (
              <label key={d.value} className={`${optionClass(form.difficulty === d.value)} flex items-center justify-center gap-2 font-medium`}>
                <input
                  type="radio"
                  name="difficulty"
                  value={d.value}
                  checked={form.difficulty === d.value}
                  onChange={handleChange}
                  className="sr-only"
                />
                <span aria-hidden="true" className={`h-2 w-2 rounded-full ${DIFFICULTY_DOT[d.value]}`} />
                {d.label}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="hud-label mb-2 block !text-slate-300">Problem source</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {PROBLEM_SOURCES.map((s) => {
              const Icon = SOURCE_ICON[s.value] ?? Database
              return (
                <label key={s.value} className={`${optionClass(form.problemSource === s.value)} flex gap-3`}>
                  <input
                    type="radio"
                    name="problemSource"
                    value={s.value}
                    checked={form.problemSource === s.value}
                    onChange={handleChange}
                    className="sr-only"
                  />
                  <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${form.problemSource === s.value ? 'text-hud-cyan' : 'text-slate-400'}`} aria-hidden="true" />
                  <span>
                    <span className="block font-medium">{s.label}</span>
                    <span className="mt-0.5 block text-xs text-slate-400">{s.hint}</span>
                  </span>
                </label>
              )
            })}
          </div>
        </fieldset>

        <div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <FormField
              label="Time limit (minutes)"
              name="timeLimit"
              type="number"
              min={5}
              max={120}
              value={form.timeLimit}
              onChange={handleChange}
              error={errors.timeLimit}
            />
            <FormField
              label="Max players"
              name="maxPlayers"
              type="number"
              min={2}
              max={50}
              value={form.maxPlayers}
              onChange={handleChange}
              error={errors.maxPlayers}
            />
            <FormField
              label="Max attempts"
              name="maxAttempts"
              type="number"
              min={1}
              max={10}
              value={form.maxAttempts}
              onChange={handleChange}
              error={errors.maxAttempts}
            />
          </div>
          <p className="mt-2 text-xs text-slate-400">Max attempts: how many times each player can press Submit. Run is unlimited.</p>
        </div>

        <fieldset>
          <legend className="hud-label mb-2 block !text-slate-300">Allowed languages</legend>
          <div className="grid grid-cols-3 gap-2">
            {LANGUAGES.map((l) => {
              const on = form.languages.includes(l.value)
              return (
                <label key={l.value} className={`${optionClass(on)} flex items-center justify-center gap-2 font-medium`}>
                  <input type="checkbox" checked={on} onChange={() => toggleLanguage(l.value)} className="sr-only" />
                  <span
                    aria-hidden="true"
                    className={`flex h-4 w-4 items-center justify-center rounded border ${on ? 'border-hud-cyan bg-hud-cyan text-hud-950' : 'border-slate-500'}`}
                  >
                    {on && <Check className="h-3 w-3" strokeWidth={3} />}
                  </span>
                  {l.label}
                </label>
              )
            })}
          </div>
          {errors.languages && <p className="mt-1.5 text-sm text-red-300">{errors.languages}</p>}
        </fieldset>

        <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row">
          <GlowButton variant="secondary" size="lg" onClick={() => navigate('/dashboard')} className="flex-1">
            Cancel
          </GlowButton>
          <GlowButton type="submit" size="lg" icon={PlusCircle} loading={submitting} loadingText="Creating..." className="flex-1">
            Create Room
          </GlowButton>
        </div>
      </GlassPanel>
    </div>
  )
}
