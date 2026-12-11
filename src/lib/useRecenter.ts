import { useEffect, useRef, useState } from 'react'
import { Marker, type Map } from 'maplibre-gl'
import { AREAS } from '@/data/areas'
import { inNcr } from '@/lib/mapConfig'

const ZOOM = 16
type Why = 'blocked' | 'unavailable' | 'outside'
const WHY: Record<Why, string> = {
  blocked: 'Location is blocked in your browser.',
  unavailable: 'Your location could not be found.',
  outside: 'You are outside Metro Manila.',
}

function dotElement(): HTMLElement {
  const el = document.createElement('div')
  el.className = 'user-dot'
  el.setAttribute('role', 'img')
  el.setAttribute('aria-label', 'You are here')
  return el
}

/**
 * Moves the map to where the user is and marks the spot. When the device will not say, or is outside Metro Manila,
 * it goes to the user's registered area instead and `note` says why.
 */
export function useRecenter(map: Map | null, areaId: string | null | undefined) {
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const dot = useRef<Marker | null>(null)
  const request = useRef(0) // only the latest request may move the map

  // Leaving the page or rebuilding the map drops the dot and any answer still on its way.
  useEffect(() => () => { request.current++; dot.current?.remove(); dot.current = null }, [map])
  useEffect(() => {
    if (!note) return
    const t = window.setTimeout(() => setNote(null), 6000)
    return () => window.clearTimeout(t)
  }, [note])

  function recenter() {
    if (!map || busy) return
    const mine = ++request.current
    setBusy(true); setNote(null)

    const toArea = (why: Why) => {
      if (mine !== request.current) return
      setBusy(false)
      if (why === 'outside') { dot.current?.remove(); dot.current = null }
      const area = AREAS.find((a) => a.area_id === areaId)
      if (!area) return setNote(WHY[why])
      const [s, w, n, e] = area.bounds
      map.flyTo({ center: [(w + e) / 2, (s + n) / 2], zoom: 15, duration: 900 })
      setNote(`${WHY[why]} Showing your area, ${area.area_name}.`)
    }

    if (!('geolocation' in navigator)) return toArea('unavailable')
    navigator.geolocation.getCurrentPosition(
      ({ coords: { longitude, latitude } }) => {
        if (mine !== request.current) return
        if (!inNcr(longitude, latitude)) return toArea('outside')
        setBusy(false)
        dot.current ??= new Marker({ element: dotElement() }).setLngLat([longitude, latitude]).addTo(map)
        dot.current.setLngLat([longitude, latitude])
        map.flyTo({ center: [longitude, latitude], zoom: ZOOM, duration: 900 })
      },
      (err) => toArea(err.code === err.PERMISSION_DENIED ? 'blocked' : 'unavailable'),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 15_000 },
    )
  }

  return { recenter, busy, note }
}
