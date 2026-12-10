import { useRef, useState } from 'react'
import { ImagePlus, Sparkles, X } from 'lucide-react'
import { Button } from '@/components/ui'

/** Resize to at most 1080 px wide and compress to ~75% JPEG before upload (mobile-data friendly); returns a data URL. */
export async function toDataUrl(file: File, maxWidth = 1080): Promise<string> {
  const bmp = await createImageBitmap(file)
  const k = Math.min(1, maxWidth / bmp.width)
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', 0.75)
}

export function PhotoUploader({ value, onChange, max = 4, sample }: { value: string[]; onChange: (v: string[]) => void; max?: number; sample?: () => string }) {
  const input = useRef<HTMLInputElement>(null)
  const [err, setErr] = useState<string | null>(null)

  async function add(files: FileList | null) {
    if (!files?.length) return
    setErr(null)
    const room = max - value.length
    const next: string[] = []
    for (const f of Array.from(files).slice(0, room)) {
      if (!f.type.startsWith('image/')) { setErr('Only image files can be attached.'); continue }
      try { next.push(await toDataUrl(f)) } catch { setErr('One photo could not be read. Try a different file.') }
    }
    onChange([...value, ...next])
    if (input.current) input.current.value = ''
  }

  return (
    <div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {value.map((src, i) => (
          <div key={i} className="group relative aspect-square overflow-hidden rounded-md border border-line bg-sunken">
            <img src={src} alt={`Attached photo ${i + 1}`} className="size-full object-cover" />
            <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label={`Remove photo ${i + 1}`}
              className="absolute right-1.5 top-1.5 grid size-7 place-items-center rounded-full bg-ink/75 text-white transition-colors hover:bg-ink">
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        ))}
        {value.length < max && (
          <button type="button" onClick={() => input.current?.click()}
            className="flex aspect-square flex-col items-center justify-center gap-1.5 rounded-md border-2 border-dashed border-line-strong text-sm font-medium text-ink-2 transition-colors hover:border-brand-600 hover:bg-brand-50 hover:text-brand-700">
            <ImagePlus className="size-6" strokeWidth={1.75} aria-hidden="true" />
            Add photo
          </button>
        )}
      </div>
      <input autoComplete="off" ref={input} type="file" aria-label={max === 1 ? "Choose a photo" : "Choose photos"} accept="image/*" multiple className="sr-only" tabIndex={-1} onChange={(e) => add(e.target.files)} />
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-ink-2">{max === 1 ? "One photo" : `Up to ${max} photos`}. Show the hazard and what is around it.</p>
        {sample && value.length < max && (
          <Button type="button" variant="ghost" className="h-8 px-2" onClick={() => onChange([...value, sample()])}>
            <Sparkles className="size-4" aria-hidden="true" />Use a sample photo
          </Button>
        )}
      </div>
      {err && <p role="alert" className="mt-2 text-sm text-danger">{err}</p>}
    </div>
  )
}
