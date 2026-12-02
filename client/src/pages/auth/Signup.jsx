import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import FormField from '../../components/common/FormField.jsx'
import useAuth from '../../hooks/useAuth.js'
import { parseApiError } from '../../api/client.js'
import { validateSignup } from '../../utils/validate.js'

export default function Signup() {
  const { user, register } = useAuth()
  const navigate = useNavigate()

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    role: 'player',
  })
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (user) return <Navigate to="/dashboard" replace />

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
    setErrors({ ...errors, [e.target.name]: undefined })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setServerError('')
    const found = validateSignup(form)
    setErrors(found)
    if (Object.keys(found).length) return

    setSubmitting(true)
    try {
      await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        role: form.role,
      })
      navigate('/dashboard', { replace: true })
    } catch (err) {
      const { message, fieldErrors } = parseApiError(err)
      setServerError(message)
      setErrors(fieldErrors)
    } finally {
      setSubmitting(false)
    }
  }

  const roleOption = (value, title, subtitle) => (
    <label
      className={`flex-1 cursor-pointer rounded-md border px-3 py-2 ${
        form.role === value ? 'border-indigo-500 bg-indigo-500/10' : 'border-slate-600'
      }`}
    >
      <input
        type="radio"
        name="role"
        value={value}
        checked={form.role === value}
        onChange={handleChange}
        className="sr-only"
      />
      <span className="block text-sm font-medium text-white">{title}</span>
      <span className="block text-xs text-slate-400">{subtitle}</span>
    </label>
  )

  return (
    <div className="flex justify-center px-4 py-16">
      <form
        onSubmit={handleSubmit}
        noValidate
        className="w-full max-w-md bg-slate-800 rounded-xl p-8 shadow-lg space-y-5"
      >
        <h1 className="text-2xl font-bold text-white">Create your account</h1>

        {serverError && (
          <div className="rounded-md bg-red-500/15 border border-red-500/40 px-3 py-2 text-sm text-red-300">
            {serverError}
          </div>
        )}

        <FormField
          label="Name"
          name="name"
          autoComplete="name"
          value={form.name}
          onChange={handleChange}
          error={errors.name}
        />
        <FormField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          value={form.email}
          onChange={handleChange}
          error={errors.email}
        />
        <FormField
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          value={form.password}
          onChange={handleChange}
          error={errors.password}
        />
        <FormField
          label="Confirm password"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          value={form.confirmPassword}
          onChange={handleChange}
          error={errors.confirmPassword}
        />

        <div>
          <span className="block text-sm font-medium text-slate-300 mb-1">I am a</span>
          <div className="flex gap-3">
            {roleOption('player', 'Player', 'Student / competitor')}
            {roleOption('host', 'Host', 'Teacher / organizer')}
          </div>
          {errors.role && <p className="mt-1 text-sm text-red-400">{errors.role}</p>}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-md bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 py-2 font-medium text-white"
        >
          {submitting ? 'Creating account...' : 'Sign up'}
        </button>

        <p className="text-sm text-slate-400 text-center">
          Already have an account?{' '}
          <Link to="/login" className="text-indigo-400 hover:underline">
            Log in
          </Link>
        </p>
      </form>
    </div>
  )
}
