/** Resize to at most 1080 px wide and compress to ~75% JPEG before upload (mobile-data friendly); returns a data URL. */
export async function toDataUrl(file: File, maxWidth = 1080): Promise<string> {
  const bmp = await createImageBitmap(file)
  const k = Math.min(1, maxWidth / bmp.width)
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', 0.75)
}
