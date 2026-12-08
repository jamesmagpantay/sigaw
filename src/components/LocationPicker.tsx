import { useState } from 'react'
import { MapContainer, Marker, Rectangle, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import { Crosshair, MapPin, TriangleAlert } from 'lucide-react'
import { pinIcon } from '@/components/HazardMap'
import { Button } from '@/components/ui'
import { AREAS, MAP_CENTER, routeToArea } from '@/data/areas'

export interface LatLng { lat: number; lng: number }

function Clicks({ onPick }: { onPick: (p: LatLng) => void }) {
  useMapEvents({ click: (e) => onPick({ lat: +e.latlng.lat.toFixed(6), lng: +e.latlng.lng.toFixed(6) }) })
  return null
}
function Recenter({ to }: { to: LatLng | null }) {
  const map = useMap()
  if (to) map.flyTo([to.lat, to.lng], 17, { duration: 0.5 })
  return null
}

export function LocationPicker({ value, onChange }: { value: LatLng | null; onChange: (p: LatLng) => void }) {
  const [geoMsg, setGeoMsg] = useState<string | null>(null)
  const [locating, setLocating] = useState(false)
  const [recenter, setRecenter] = useState<LatLng | null>(null)
  const area = value ? AREAS.find((a) => a.area_id === routeToArea(value.lat, value.lng)) : null

  function pick(p: LatLng) { setGeoMsg(null); onChange(p) }
  function locate() {
    setLocating(true); setGeoMsg(null)
    if (!navigator.geolocation) { setLocating(false); setGeoMsg('Your browser can’t share a location. Tap the map to drop a pin instead.'); return }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false)
        const p = { lat: +pos.coords.latitude.toFixed(6), lng: +pos.coords.longitude.toFixed(6) }
        onChange(p); setRecenter(p)
        if (!routeToArea(p.lat, p.lng)) setGeoMsg('Your location is outside the Sta. Mesa demo zones. Tap the map inside a dashed zone to place the pin.')
      },
      () => { setLocating(false); setGeoMsg('Location is blocked or unavailable. Tap the map to drop a pin instead.') },
      { enableHighAccuracy: true, timeout: 8000 },
    )
  }

  return (
    <div>
      <div className="h-80 overflow-hidden rounded-lg border border-line">
        <MapContainer center={MAP_CENTER} zoom={15} minZoom={13} scrollWheelZoom className="size-full" aria-label="Tap the map to place the hazard pin">
          <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' maxZoom={19} />
          {AREAS.map((a) => (
            <Rectangle key={a.area_id} bounds={[[a.bounds[0], a.bounds[1]], [a.bounds[2], a.bounds[3]]]}
              pathOptions={{ color: '#0f5c4d', weight: 1.5, dashArray: '6 6', fillOpacity: 0.03 }} interactive={false} />
          ))}
          <Clicks onPick={pick} />
          <Recenter to={recenter} />
          {value && (
            <Marker position={[value.lat, value.lng]} draggable icon={pinIcon('#e8590c', true)}
              eventHandlers={{ dragend: (e) => { const ll = (e.target as L.Marker).getLatLng(); pick({ lat: +ll.lat.toFixed(6), lng: +ll.lng.toFixed(6) }) } }} />
          )}
        </MapContainer>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-sm" aria-live="polite">
          {value ? (
            area ? <><MapPin className="size-4 text-brand-600" aria-hidden="true" /><span>Goes to <strong>{area.lgu_name}</strong>, {area.area_name}</span></>
              : <><TriangleAlert className="size-4 text-signal-ink" aria-hidden="true" /><span className="text-signal-ink">This spot is outside the demo zones, so no LGU can receive it.</span></>
          ) : <span className="text-ink-2">Tap the map to drop a pin. You can drag it to adjust.</span>}
        </p>
        <Button type="button" variant="quiet" onClick={locate} loading={locating}><Crosshair className="size-4" aria-hidden="true" />Use my location</Button>
      </div>
      {geoMsg && <p role="status" className="mt-2 text-sm text-ink-2">{geoMsg}</p>}
    </div>
  )
}
