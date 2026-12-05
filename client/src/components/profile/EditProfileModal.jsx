import { useState } from 'react'
import api, { parseApiError } from '../../api/client.js'
import Avatar from '../common/Avatar.jsx'
import { AVATAR_COLORS, avatarColorOf } from '../../constants/avatar.js'
import { resizeToAvatar } from '../../utils/image.js'
import { Upload } from 'lucide-react'
import GlowButton from '../hud/GlowButton.jsx'
import Modal, { ModalTitle } from '../hud/Modal.jsx'

// Edit your own name and avatar: upload a picture, or use your initials on a colour you pick.
// user: your account (useAuth().user). onSaved(updatedUser) runs after a successful save.
export default function EditProfileModal({ user, onClose, onSaved }) {
  const [name, setName] = useState(user.name)
  const [color, setColor] = useState(avatarColorOf(user))
  const [newImage, setNewImage] = useState(null) // data URL of a newly picked picture
  const [removeImage, setRemoveImage] = useState(false)
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)

  const avatarUrl = newImage ?? (removeImage ? null : user.avatarUrl)
  const preview = { id: user.id, name: name || user.name, avatarColor: color, avatarUrl }

  const pickImage = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = '' // picking the same file again still triggers onChange
    if (!file) return
    try {
      setNewImage(await resizeToAvatar(file))
      setRemoveImage(false)
      setMessage('')
    } catch (err) {
      setMessage(err.message)
    }
  }

  const save = async (e) => {
    e.preventDefault()
    setSaving(true)
    setErrors({})
    setMessage('')
    try {
      const body = { name: name.trim(), avatarColor: color }
      if (newImage) body.avatarImage = newImage
      else if (removeImage) body.removeAvatarImage = true
      const { data } = await api.patch('/users/me', body)
      onSaved(data.user)
    } catch (err) {
      const { message: msg, fieldErrors } = parseApiError(err)
      setErrors(fieldErrors)
      setMessage(msg)
      setSaving(false)
    }
  }

  return (
    <Modal size="md" label="Edit profile" bodyClassName="" header={<ModalTitle title="Edit profile" />}>
      <form onSubmit={save} className="space-y-5 p-6">
        <div className="flex items-center gap-4">
          <span className="rounded-full p-1 shadow-glow ring-2 ring-hud-cyan/60">
            <Avatar user={preview} size="lg" />
          </span>
          <div className="flex flex-col gap-2 text-sm">
            <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-hud-cyan px-3 py-1.5 text-center font-semibold text-hud-950 shadow-glow-sm transition-shadow hover:shadow-glow">
              <Upload className="h-4 w-4" aria-hidden="true" />
              Upload picture
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={pickImage} className="hidden" />
            </label>
            {avatarUrl && (
              <button
                type="button"
                onClick={() => {
                  setNewImage(null)
                  setRemoveImage(true)
                }}
                className="rounded-lg border border-hud-cyan/25 px-3 py-1.5 text-slate-200 hover:bg-hud-cyan/10"
              >
                Use initials instead
              </button>
            )}
          </div>
        </div>

        <div>
          <p className="mb-2 hud-label !text-slate-300">
            Colour <span className="normal-case tracking-normal text-slate-400">(shown when there is no picture)</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {Object.entries(AVATAR_COLORS).map(([key, className]) => (
              <button
                key={key}
                type="button"
                onClick={() => setColor(key)}
                aria-label={key}
                title={key}
                className={`h-8 w-8 rounded-full ${className} ${color === key ? 'ring-2 ring-hud-cyan ring-offset-2 ring-offset-hud-900 shadow-glow' : ''}`}
              />
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="profile-name" className="mb-1.5 block hud-label !text-slate-300">
            Name
          </label>
          <input
            id="profile-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={50}
            aria-invalid={errors.name ? 'true' : undefined}
            className="hud-field h-11 w-full px-3.5"
          />
          {errors.name && <p className="mt-1 text-sm text-red-300">{errors.name}</p>}
        </div>

        {message && <p className="text-sm text-red-300">{message}</p>}

        <div className="flex justify-end gap-3 border-t border-hud-cyan/10 pt-4">
          <GlowButton variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </GlowButton>
          <GlowButton type="submit" variant="success" disabled={saving}>
            {saving ? 'Saving...' : 'Save'}
          </GlowButton>
        </div>
      </form>
    </Modal>
  )
}
