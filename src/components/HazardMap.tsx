import { useEffect, useMemo } from 'react'
import { MapContainer, Marker, Rectangle, TileLayer, Tooltip, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { AREAS, MAP_CENTER } from '@/data/areas'
import { STATUS_META } from '@/lib/status'
import type { ReportView } from '@/api'
import type { ReportStatus } from '@/types'

const iconCache = new Map<string, L.DivIcon>()
export function pinIcon(color: string, selected = false, dim = false) {
  const key = `${color}|${selected}|${dim}`
  let icon = iconCache.get(key)
  if (!icon) {
    const size = selected ? 40 : 30
    icon = L.divIcon({
      className: '',
      iconSize: [size, size],
      iconAnchor: [size / 2, size - 2],
      html: `<svg width="${size}" height="${size}" viewBox="0 0 30 30" style="opacity:${dim ? 0.7 : 1};filter:drop-shadow(0 2px 2px rgb(0 0 0 / .3))"><path d="M15 28C8 19 5 15 5 11a10 10 0 0 1 20 0c0 4-3 8-10 17Z" fill="${color}" stroke="#fff" stroke-width="1.6"/><circle cx="15" cy="11" r="3.6" fill="#fff"/></svg>`,
    })
    iconCache.set(key, icon)
  }
  return icon
}

function FlyTo({ target }: { target: [number, number] | null }) {
  const map = useMap()
  useEffect(() => { if (target) map.flyTo(target, Math.max(map.getZoom(), 17), { duration: 0.6 }) }, [target, map])
  return null
}

export function HazardMap({ reports, selectedId, onSelect, className = 'h-[28rem]', showAreas = true, flyToSelected = true }: {
  reports: ReportView[]
  selectedId?: string | null
  onSelect?: (id: string) => void
  className?: string
  showAreas?: boolean
  flyToSelected?: boolean
}) {
  const selected = reports.find((r) => r.report_id === selectedId)
  const target = useMemo<[number, number] | null>(
    () => (flyToSelected && selected ? [selected.latitude, selected.longitude] : null),
    [selected, flyToSelected],
  )
  return (
    <div className={`overflow-hidden rounded-lg border border-line ${className}`}>
      <MapContainer center={MAP_CENTER} zoom={15} minZoom={13} scrollWheelZoom className="size-full" aria-label="Map of reported hazards">
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          maxZoom={19}
        />
        {showAreas && AREAS.map((a) => (
          <Rectangle
            key={a.area_id} bounds={[[a.bounds[0], a.bounds[1]], [a.bounds[2], a.bounds[3]]]}
            pathOptions={{ color: '#0f5c4d', weight: 1.5, dashArray: '6 6', fillOpacity: 0.03 }}
            interactive={false}
          />
        ))}
        {reports.map((r) => (
          <Marker
            key={r.report_id}
            position={[r.latitude, r.longitude]}
            icon={pinIcon(STATUS_META[r.status as ReportStatus].pin, r.report_id === selectedId, r.status === 'resolved')}
            zIndexOffset={r.report_id === selectedId ? 1000 : 0}
            eventHandlers={{
              click: () => onSelect?.(r.report_id),
              // divIcon markers have no text, so name each one for screen readers and keyboard users
              add: (e) => e.target.getElement()?.setAttribute('aria-label', `${r.category.name}, ${STATUS_META[r.status as ReportStatus].label}`),
            }}
          >
            <Tooltip direction="top" offset={[0, -26]}>{r.category.name}</Tooltip>
          </Marker>
        ))}
        <FlyTo target={target} />
      </MapContainer>
    </div>
  )
}
