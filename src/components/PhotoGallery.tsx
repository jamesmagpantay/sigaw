import { useState } from 'react'
import type { ReportPhoto } from '@/types'

export function PhotoGallery({ photos, className = 'aspect-[3/2]' }: { photos: ReportPhoto[]; className?: string }) {
  const [i, setI] = useState(0)
  if (!photos.length) return <div className={`${className} grid w-full place-items-center rounded-lg border border-line bg-sunken text-sm text-ink-3`}>No photos attached</div>
  return (
    <div>
      <img src={photos[i]?.image_url} alt={`Photo ${i + 1} of ${photos.length}`} className={`${className} w-full rounded-lg border border-line bg-sunken object-cover`} />
      {photos.length > 1 && (
        <div className="mt-2 flex gap-2">
          {photos.map((p, k) => (
            <button key={p.photo_id} onClick={() => setI(k)} aria-label={`Show photo ${k + 1}`} aria-pressed={k === i}
              className={`size-14 overflow-hidden rounded-md border-2 ${k === i ? 'border-brand-600' : 'border-transparent opacity-75 hover:opacity-100'}`}>
              <img src={p.image_url} alt="" width={56} height={56} loading="lazy" decoding="async" className="size-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
