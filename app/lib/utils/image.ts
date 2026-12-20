// What a photo picker may offer. `.heic` and `.heif` let a desktop dialog
// show iPhone photos. `android/allowCamera` is not a real type: Chrome on
// Android 14 and later opens its photo picker for an image-only accept and
// leaves out the camera. A type it does not know makes it show the chooser
// that includes the camera again.
// https://issuetracker.google.com/issues/317289301
export const imageFileAccept = 'image/*,.heic,.heif,android/allowCamera'

// HEIC/HEIF photos (iPhone's default) can be read by Gemini as they are.
const heicType = (file: Blob) => {
  const name = file instanceof File ? file.name.toLowerCase() : ''
  return ['heic', 'heif']
    .map((format) => ({ format, mimeType: `image/${format}` }))
    .find(
      ({ format, mimeType }) =>
        file.type === mimeType || name.endsWith(`.${format}`),
    )?.mimeType
}

// Below Gemini's inline request limit (20 MB, which counts base64).
const maxRawBytes = 14 * 1024 * 1024

const toBase64 = async (file: Blob) => {
  const bytes = new Uint8Array(await file.arrayBuffer())
  let binary = ''
  for (let index = 0; index < bytes.length; index += 0x80_00)
    binary += String.fromCodePoint(...bytes.subarray(index, index + 0x80_00))
  return btoa(binary)
}

// Shrinks a photo before it is sent anywhere: at most `maxSide` pixels on
// its longest side, as JPEG, returned as base64 without the data: prefix.
// A phone photo of 4–12 MB becomes a few hundred kB, which is faster to
// send and still sharp enough to read. A HEIC photo the browser can't
// decode (Chrome, Firefox) is sent as it is.
export const shrinkImage = async (file: Blob, maxSide = 1600) => {
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch (error) {
    const mimeType = heicType(file)
    if (!mimeType || file.size > maxRawBytes) throw error
    return { mimeType, data: await toBase64(file) }
  }
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas is not supported.')
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const dataUrl = canvas.toDataURL('image/jpeg', 0.85)
  return {
    mimeType: 'image/jpeg',
    data: dataUrl.slice(dataUrl.indexOf(',') + 1),
  }
}

// Base64 characters the report Function accepts for one image.
const maxFeedbackImageChars = 520_000

const encodeJpeg = async (file: Blob, maxSide: number, quality: number) => {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Canvas is not supported.')
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const dataUrl = canvas.toDataURL('image/jpeg', quality)
  return dataUrl.slice(dataUrl.indexOf(',') + 1)
}

// A screenshot for a report: smaller than a receipt photo, as JPEG, so
// several can be sent together. It is shrunk again until it fits the
// upload limit. A photo the browser can't decode is refused.
export const compressFeedbackImage = async (file: Blob) => {
  const steps = [
    { maxSide: 1280, quality: 0.82 },
    { maxSide: 960, quality: 0.72 },
    { maxSide: 720, quality: 0.6 },
  ]
  try {
    for (const step of steps) {
      const data = await encodeJpeg(file, step.maxSide, step.quality)
      if (data.length > 0 && data.length <= maxFeedbackImageChars) return data
    }
  } catch {
    throw new Error('image/unreadable')
  }
  throw new Error('image/unreadable')
}
