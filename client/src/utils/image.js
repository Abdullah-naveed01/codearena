const AVATAR_SIZE = 128 // pixels

// Shrinks a picture the user picked to a 128x128 square (cropped from the middle) and returns it
// as a JPEG data URL, a few KB. Done in the browser, so big photos are never uploaded.
export function resizeToAvatar(file) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please choose an image file'))
      return
    }
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const side = Math.min(img.width, img.height)
      const canvas = document.createElement('canvas')
      canvas.width = AVATAR_SIZE
      canvas.height = AVATAR_SIZE
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#1e293b' // background for transparent pictures
      ctx.fillRect(0, 0, AVATAR_SIZE, AVATAR_SIZE)
      ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE)
      URL.revokeObjectURL(url)
      resolve(canvas.toDataURL('image/jpeg', 0.85))
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('This image could not be read'))
    }
    img.src = url
  })
}
