import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { LogIn, Lock, Mail } from 'lucide-react'
import AuthLayout, { FormAlert } from '../../components/auth/AuthLayout.jsx'
import GlowButton from '../../components/hud/GlowButton.jsx'
import HudInput from '../../components/hud/HudInput.jsx'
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
    <AuthLayout title="Log in" subtitle="Welcome back. Your next battle is waiting.">
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {notice && !serverError && <FormAlert role="alert">{notice}</FormAlert>}

        {serverError && <FormAlert role="alert">{serverError}</FormAlert>}

        <HudInput
          label="Email"
          name="email"
          type="email"
          icon={Mail}
          autoComplete="email"
          value={form.email}
          onChange={handleChange}
          error={errors.email}
        />
        <HudInput
          label="Password"
          name="password"
          type="password"
          icon={Lock}
          autoComplete="current-password"
          value={form.password}
          onChange={handleChange}
          error={errors.password}
        />

        <GlowButton type="submit" size="lg" icon={LogIn} loading={submitting} loadingText="Logging in..." className="w-full">
          Log in
        </GlowButton>

        <p className="text-center text-sm text-slate-400">
          No account yet?{' '}
          <Link to="/signup" className="font-medium text-hud-cyan-soft hover:underline">
            Sign up
          </Link>
        </p>
      </form>
    </AuthLayout>
  )
}
