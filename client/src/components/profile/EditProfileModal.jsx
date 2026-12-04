import { useState } from 'react'
import api, { parseApiError } from '../../api/client.js'
import Avatar from '../common/Avatar.jsx'
import { AVATAR_COLORS, avatarColorOf } from '../../constants/avatar.js'
import { resizeToAvatar } from '../../utils/image.js'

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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <form onSubmit={save} className="w-full max-w-md space-y-5 rounded-xl bg-slate-800 p-6 shadow-2xl">
        <h2 className="text-lg font-semibold text-white">Edit profile</h2>

        <div className="flex items-center gap-4">
          <Avatar user={preview} size="lg" />
          <div className="flex flex-col gap-2 text-sm">
            <label className="cursor-pointer rounded-md bg-indigo-600 px-3 py-1.5 text-center font-medium text-white hover:bg-indigo-500">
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
                className="rounded-md border border-slate-600 px-3 py-1.5 text-slate-300 hover:bg-slate-700"
              >
                Use initials instead
              </button>
            )}
          </div>
        </div>

        <div>
          <p className="mb-2 text-sm text-slate-300">
            Colour <span className="text-slate-500">(shown when there is no picture)</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {Object.entries(AVATAR_COLORS).map(([key, className]) => (
              <button
                key={key}
                type="button"
                onClick={() => setColor(key)}
                aria-label={key}
                title={key}
                className={`h-8 w-8 rounded-full ${className} ${
                  color === key ? 'ring-2 ring-white ring-offset-2 ring-offset-slate-800' : ''
                }`}
              />
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="profile-name" className="mb-1 block text-sm text-slate-300">
            Name
          </label>
          <input
            id="profile-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={50}
            className="w-full rounded-md border border-slate-600 bg-slate-900 px-3 py-2 text-white focus:border-indigo-500 focus:outline-none"
          />
          {errors.name && <p className="mt-1 text-sm text-red-300">{errors.name}</p>}
        </div>

        {message && <p className="text-sm text-red-300">{message}</p>}

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-md border border-slate-600 px-4 py-2 text-slate-300 hover:bg-slate-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-md bg-green-600 px-5 py-2 font-medium text-white hover:bg-green-500 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </form>
    </div>
  )
}
