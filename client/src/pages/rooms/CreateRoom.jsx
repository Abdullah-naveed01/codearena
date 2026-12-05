import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import FormField from '../../components/common/FormField.jsx'
import api, { parseApiError } from '../../api/client.js'
import { DIFFICULTIES, LANGUAGES, PROBLEM_SOURCES } from '../../constants/rooms.js'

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
    <div className="flex justify-center px-4 py-12">
      <form
        onSubmit={handleSubmit}
        noValidate
        className="w-full max-w-lg bg-slate-800 rounded-xl p-8 shadow-lg space-y-5"
      >
        <h1 className="text-2xl font-bold text-white">Create a room</h1>

        {serverError && (
          <div className="rounded-md bg-red-500/15 border border-red-500/40 px-3 py-2 text-sm text-red-300">
            {serverError}
          </div>
        )}

        <FormField
          label="Topic (optional)"
          name="topic"
          placeholder="e.g. Arrays, Strings, Dynamic Programming"
          value={form.topic}
          onChange={handleChange}
          error={errors.topic}
        />

        <div>
          <span className="block text-sm font-medium text-slate-300 mb-1">Difficulty</span>
          <div className="flex gap-2">
            {DIFFICULTIES.map((d) => (
              <label
                key={d.value}
                className={`flex-1 cursor-pointer rounded-md border px-3 py-2 text-center text-sm font-medium ${
                  form.difficulty === d.value
                    ? 'border-indigo-500 bg-indigo-500/10 text-white'
                    : 'border-slate-600 text-slate-300'
                }`}
              >
                <input
                  type="radio"
                  name="difficulty"
                  value={d.value}
                  checked={form.difficulty === d.value}
                  onChange={handleChange}
                  className="sr-only"
                />
                {d.label}
              </label>
            ))}
          </div>
        </div>

        <div>
          <span className="block text-sm font-medium text-slate-300 mb-1">Problem source</span>
          <div className="grid gap-2 sm:grid-cols-2">
            {PROBLEM_SOURCES.map((s) => (
              <label
                key={s.value}
                className={`cursor-pointer rounded-md border px-3 py-2 text-sm ${
                  form.problemSource === s.value
                    ? 'border-indigo-500 bg-indigo-500/10 text-white'
                    : 'border-slate-600 text-slate-300'
                }`}
              >
                <input
                  type="radio"
                  name="problemSource"
                  value={s.value}
                  checked={form.problemSource === s.value}
                  onChange={handleChange}
                  className="sr-only"
                />
                <span className="block font-medium">{s.label}</span>
                <span className="block text-xs text-slate-400">{s.hint}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
        <p className="-mt-3 text-xs text-slate-500">
          Max attempts: how many times each player can press Submit. Run is unlimited.
        </p>

        <div>
          <span className="block text-sm font-medium text-slate-300 mb-1">Allowed languages</span>
          <div className="flex gap-2">
            {LANGUAGES.map((l) => {
              const on = form.languages.includes(l.value)
              return (
                <label
                  key={l.value}
                  className={`flex-1 cursor-pointer rounded-md border px-3 py-2 text-center text-sm font-medium ${
                    on ? 'border-indigo-500 bg-indigo-500/10 text-white' : 'border-slate-600 text-slate-400'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() => toggleLanguage(l.value)}
                    className="sr-only"
                  />
                  {l.label}
                </label>
              )
            })}
          </div>
          {errors.languages && <p className="mt-1 text-sm text-red-400">{errors.languages}</p>}
        </div>

        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="flex-1 rounded-md border border-slate-600 hover:bg-slate-700 py-2 font-medium text-slate-300"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="flex-1 rounded-md bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 py-2 font-medium text-white"
          >
            {submitting ? 'Creating...' : 'Create Room'}
          </button>
        </div>
      </form>
    </div>
  )
}
