import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { GraduationCap, Lock, Mail, Swords, User, UserPlus } from 'lucide-react'
import AuthLayout, { FormAlert } from '../../components/auth/AuthLayout.jsx'
import GlowButton from '../../components/hud/GlowButton.jsx'
import HudInput from '../../components/hud/HudInput.jsx'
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

  const roleOption = (value, title, subtitle, Icon) => (
    <label
      className={`flex flex-1 cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2.5 transition-all has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-hud-cyan/70 ${
        form.role === value ? 'border-hud-cyan bg-hud-cyan/10 shadow-glow-sm' : 'border-hud-cyan/20 hover:border-hud-cyan/40'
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
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${form.role === value ? 'text-hud-cyan' : 'text-slate-400'}`} aria-hidden="true" />
      <span>
        <span className="block text-sm font-medium text-white">{title}</span>
        <span className="block text-xs text-slate-400">{subtitle}</span>
      </span>
    </label>
  )

  return (
    <AuthLayout title="Create your account" subtitle="Join a room, battle live, and climb the leaderboard.">
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        {serverError && <FormAlert role="alert">{serverError}</FormAlert>}

        <HudInput
          label="Name"
          name="name"
          icon={User}
          autoComplete="name"
          value={form.name}
          onChange={handleChange}
          error={errors.name}
        />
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
          autoComplete="new-password"
          value={form.password}
          onChange={handleChange}
          error={errors.password}
        />
        <HudInput
          label="Confirm password"
          name="confirmPassword"
          type="password"
          icon={Lock}
          autoComplete="new-password"
          value={form.confirmPassword}
          onChange={handleChange}
          error={errors.confirmPassword}
        />

        <fieldset>
          <legend className="mb-1.5 block text-xs font-medium uppercase tracking-widest text-slate-300">I am a</legend>
          <div className="flex flex-col gap-3 min-[400px]:flex-row">
            {roleOption('player', 'Player', 'Student / competitor', Swords)}
            {roleOption('host', 'Host', 'Teacher / organizer', GraduationCap)}
          </div>
          {errors.role && <p className="mt-1.5 text-sm text-red-300">{errors.role}</p>}
        </fieldset>

        <GlowButton type="submit" size="lg" icon={UserPlus} loading={submitting} loadingText="Creating account..." className="w-full">
          Sign up
        </GlowButton>

        <p className="text-center text-sm text-slate-400">
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-hud-cyan-soft hover:underline">
            Log in
          </Link>
        </p>
      </form>
    </AuthLayout>
  )
}
