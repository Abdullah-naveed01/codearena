import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import FormField from '../../components/common/FormField.jsx'
import useAuth from '../../hooks/useAuth.js'
import { parseApiError } from '../../api/client.js'
import { validateLogin } from '../../utils/validate.js'
import { homePath, isAdmin } from '../../utils/roles.js'

export default function Login() {
  // notice: why we were logged out, e.g. "Your account has been banned. Reason: ..." (M12)
  const { user, login, notice, clearNotice } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  // Back to the page that asked for login (e.g. a room link), otherwise the dashboard.
  // Admins always go straight to the admin panel (M12).
  const from = location.state?.from
  const redirectFor = (u) => (isAdmin(u) || !from || from === '/' ? homePath(u) : from)

  const [form, setForm] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // Already logged in? Skip the form.
  if (user) return <Navigate to={redirectFor(user)} replace />

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
    setErrors({ ...errors, [e.target.name]: undefined })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setServerError('')
    clearNotice()
    const found = validateLogin(form)
    setErrors(found)
    if (Object.keys(found).length) return

    setSubmitting(true)
    try {
      const loggedIn = await login(form.email.trim(), form.password)
      navigate(redirectFor(loggedIn), { replace: true })
    } catch (err) {
      const { message, fieldErrors } = parseApiError(err)
      setServerError(message)
      setErrors(fieldErrors)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex justify-center px-4 py-16">
      <form
        onSubmit={handleSubmit}
        noValidate
        className="w-full max-w-md bg-slate-800 rounded-xl p-8 shadow-lg space-y-5"
      >
        <h1 className="text-2xl font-bold text-white">Log in</h1>

        {notice && !serverError && (
          <div role="alert" className="rounded-md bg-red-500/15 border border-red-500/40 px-3 py-2 text-sm text-red-300">
            {notice}
          </div>
        )}

        {serverError && (
          <div className="rounded-md bg-red-500/15 border border-red-500/40 px-3 py-2 text-sm text-red-300">
            {serverError}
          </div>
        )}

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
          autoComplete="current-password"
          value={form.password}
          onChange={handleChange}
          error={errors.password}
        />

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-md bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 py-2 font-medium text-white"
        >
          {submitting ? 'Logging in...' : 'Log in'}
        </button>

        <p className="text-sm text-slate-400 text-center">
          No account yet?{' '}
          <Link to="/signup" className="text-indigo-400 hover:underline">
            Sign up
          </Link>
        </p>
      </form>
    </div>
  )
}
