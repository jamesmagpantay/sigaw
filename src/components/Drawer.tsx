import { useEffect, useRef, useState, type ReactNode } from 'react'
import { X } from 'lucide-react'

export function Drawer({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  // The last content stays while the drawer slides out, so it does not empty first.
  const [kept, setKept] = useState(children)
  if (open && kept !== children) setKept(children)
  useEffect(() => {
    if (open) return
    const t = window.setTimeout(() => setKept(null), 320)
    return () => window.clearTimeout(t)
  }, [open])
  // Runs after every render so the <dialog> can never drift from the `open` prop.
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  })
  return (
    <dialog ref={ref} className="drawer" aria-label={title} onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) onClose() }}>
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <h2 className="text-lg">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="grid size-9 place-items-center rounded-md text-ink-2 transition-colors hover:bg-sunken">
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain">{open ? children : kept}</div>
      </div>
    </dialog>
  )
}
