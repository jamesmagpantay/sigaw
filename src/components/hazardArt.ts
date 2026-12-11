import { hazardLook, shade } from '@/lib/hazardZone'

/**
 * A small flat illustration per hazard type: solid shapes in two or three tones, no outlines, standing on a soft patch
 * of ground. The citizen map draws other people's reports with these (the citizen's own are pins), and the legend
 * explains them. Each is drawn in a 48 x 48 box with its foot at the bottom middle, led by the hazard type's own color.
 */
const INK = '#1b2b27'
const GRASS = '#a5dd8b'
const STONE = '#b4bdbb'
const WATER = '#8fd3ff'
const SUN = '#ffd55e'
const WOOD = '#8f5d36'
const ground = (fill: string) => `<ellipse cx="24" cy="40" rx="21" ry="6.5" fill="${fill}"/>`

/** `c` is the hazard's color, `d` a darker shade of it. */
const ART: Record<string, (c: string, d: string) => string> = {
  // A street drain with water welling over it
  drainage: (c, d) => `${ground(STONE)}<path d="M11 22h26l6 16H5Z" fill="${d}"/><path d="M12 20h24l5.5 15H6.5Z" fill="${c}"/><g stroke="${INK}" stroke-width="2.6" stroke-linecap="round"><path d="M16.5 23.5 13.5 32M21.5 23.5 20 32M26.5 23.5 28 32M31.5 23.5 34.5 32"/></g><path d="M3 38c4-5 8-5 11-2s7 3 10 0 7-3 10 0 7 2 11 1c0 5-9 8.5-21 8.5S3 43 3 38Z" fill="${WATER}"/><path d="M24 5c-3.2 4.2-5 6.7-5 9a5 5 0 0 0 10 0c0-2.3-1.8-4.8-5-9Z" fill="${WATER}"/>`,
  // A car up to its doors in water
  flooding: (c, d) => `<path d="M11 23l5-10.5C16.6 11 18 10 19.7 10h9.6c1.5 0 2.9.8 3.7 2L40 23Z" fill="${d}"/><path d="M15.5 22l3.7-8.2h4.8V22ZM26 13.8h3.5L34.6 22H26Z" fill="#dff1ff"/><rect x="4" y="21" width="40" height="15" rx="6" fill="${c}"/><circle cx="39.5" cy="26" r="2.3" fill="${SUN}"/><path d="M1 32c4-4 8-4 11.5-1s7.5 3 11.5 0 8-3 11.5 0 7.5 3 11.5 0v4c0 6-10 10-23 10S1 42 1 36Z" fill="${WATER}"/><path d="M6 39c4-2.5 7-2.5 10.5 0s7 2.5 10.5 0 7-2.5 11 0" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`,
  // Tall tufts
  grass: (c, d) => `${ground(GRASS)}<path d="M13 41C9 33 5 26 6 17c6 6 10 14 11 24Z" fill="${d}"/><path d="M35 41c4-8 8-14 7-23-6 6-10 13-11 23Z" fill="${d}"/><path d="M20 42C16 31 13 21 16 9c6 9 9 21 8 33Z" fill="${c}"/><path d="M27 42c-1-13 2-25 9-35 1 13-1 25-5 35Z" fill="${c}"/><path d="M22 42c-2-10-1-20 3-28 3 9 3 19 1 28Z" fill="#7bd36a"/>`,
  // Trash bags, a box and a can
  dumping: (c, d) => `${ground(GRASS)}<rect x="27" y="20" width="16" height="20" rx="1.5" fill="#e0a766"/><path d="M27 24.5h16V28H27Z" fill="#c4874a"/><path d="M7.5 41C2.5 32 7 22.5 14 20l-2.5-5.5h10L19 20c7 2.5 11.5 12 6.5 21Z" fill="${c}"/><path d="M19 20c7 2.5 11.5 12 6.5 21h-7c5-8 4.5-15-1.5-21Z" fill="${d}"/><path d="M13 20.5h7" stroke="${SUN}" stroke-width="2.6" stroke-linecap="round"/><rect x="30.5" y="33" width="7.5" height="10.5" rx="1.6" fill="#ef5b5b"/><path d="M30.5 36.5h7.5v3h-7.5Z" fill="#fff"/>`,
  // A tree leaning over
  tree: (c, d) => `${ground(GRASS)}<g transform="rotate(24 20 40)"><path d="M17.5 41l1-20h4.5l1 20Z" fill="${WOOD}"/><circle cx="13" cy="19" r="8" fill="${d}"/><circle cx="28" cy="19" r="8" fill="${d}"/><circle cx="20.5" cy="12" r="10" fill="${c}"/><circle cx="17" cy="9" r="3.6" fill="#a9d95a"/></g><path d="M10 41c2-3.5 5-4 10-4s9 .5 11 4Z" fill="${WOOD}"/>`,
  // A lamp post with a broken, weak light
  streetlight: (c, d) => `${ground(STONE)}<path d="M28 15h13l5 24H23Z" fill="${SUN}" opacity=".5"/><path d="M13.5 40V14c0-6 4-9.5 9.5-9.5h9" fill="none" stroke="${INK}" stroke-width="3.6" stroke-linecap="round"/><rect x="9" y="36.5" width="9" height="5" rx="1.6" fill="${INK}"/><path d="M27 12.5C27 7.5 30 4 34.5 4S42 7.5 42 12.5Z" fill="${c}"/><rect x="26" y="11.5" width="17" height="3.6" rx="1.8" fill="${d}"/><path d="M36 18l-4 5.5h4L33 29" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`,
  // An open hole, its cover set aside
  manhole: (c, d) => `${ground(STONE)}<ellipse cx="18.5" cy="37.5" rx="13.5" ry="5" fill="${INK}"/><path d="M6 36.5c2-3 7-4 12.5-4s10.5 1 12.5 4c-3-1.6-7.5-2.3-12.5-2.3S9 34.9 6 36.5Z" fill="#7d8886"/><g transform="rotate(14 33 22)"><ellipse cx="35" cy="23" rx="11" ry="15" fill="${d}"/><ellipse cx="32.5" cy="23" rx="11" ry="15" fill="${c}"/><ellipse cx="32.5" cy="23" rx="7.5" ry="11" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="2"/><g fill="#fff" fill-opacity=".85"><circle cx="32.5" cy="16.5" r="1.4"/><circle cx="29.5" cy="23" r="1.4"/><circle cx="35.5" cy="23" r="1.4"/><circle cx="32.5" cy="29.5" r="1.4"/></g></g>`,
  // A burning pile
  burning: (c, d) => `${ground(STONE)}<circle cx="37" cy="9" r="5" fill="#cfd6d4"/><circle cx="42" cy="14.5" r="3.6" fill="#dfe4e2"/><path d="M26 3c1.5 7 12 11 12 22.5C38 33 32 38 24 38S10 33 10 25.5c0-5 2.5-8.5 5.5-11.5.5 3 1.5 4.8 3.5 6C18.5 13 20.5 7 26 3Z" fill="${c}"/><path d="M25 17c.8 4 6 6.5 6 12.5 0 4.7-3.2 7.5-7 7.5s-7-2.8-7-7c0-3 1.3-5 3-6.7.3 1.7.8 2.7 2 3.4C21.7 22.5 22.7 19.5 25 17Z" fill="${SUN}"/><path d="M8 37.5l30-5 1.5 4.5-30 6Z" fill="${WOOD}"/><path d="M40 37.5l-30-5L8.5 37l30 6Z" fill="${d}"/>`,
  // A street with a pothole and a cone
  road: (c, d) => `${ground(GRASS)}<path d="M15 17h18l12 24c-5 3-13 4.5-21 4.5S8 44 3 41Z" fill="${c}"/><path d="M23 19h2l.5 4.5h-3ZM22.2 26h3.6l.4 4h-4.4Z" fill="#fff"/><path d="M10 38c0-3 5-5 11-5s10 1.5 10 4.5-4 5-10.5 5S10 41 10 38Z" fill="${INK}"/><path d="M12 36.5c2-2 5-2.7 9-2.7s7.5 1 9 3c-2.5-1-5.5-1.3-9-1.3s-6.5.2-9 1Z" fill="${d}"/><path d="M33.5 17h4l5.5 17H28Z" fill="#ff8a3d"/><path d="M32 22.3h7l1.8 5.2H30.2Z" fill="#fff"/><rect x="26" y="33" width="19" height="3.8" rx="1.9" fill="#e56d1f"/>`,
  // A leaning pole with loose wires
  poles: (c, d) => `${ground(GRASS)}<path d="M2 13c7 12 15 13 24 1M27 12c5 13 12 20 19 17" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round"/><g transform="rotate(14 22 41)"><rect x="19.5" y="3" width="5" height="38" rx="1.6" fill="${WOOD}"/><rect x="9" y="8" width="26" height="4.5" rx="2" fill="${c}"/><rect x="12" y="16.5" width="20" height="4" rx="2" fill="${d}"/></g><path d="M43 24.5l-5.5 7.5h4.5l-2 7 7-8.5h-4.5Z" fill="${SUN}"/>`,
  // Anything an admin adds later
  generic: (c, d) => `${ground(GRASS)}<path d="M27 7.5 45 37c1 2-.2 4-2.5 4H26Z" fill="${d}"/><path d="M20.8 7.5c1.4-2.3 4.8-2.3 6.2 0L42 37c1 2-.3 4-2.5 4h-31C6.2 41 5 39 6 37Z" fill="${c}"/><rect x="21.7" y="16" width="4.6" height="13" rx="2.3" fill="#fff"/><circle cx="24" cy="34.5" r="2.7" fill="#fff"/>`,
}

/** SVG markup for a category, without the <svg> element around it. */
export const hazardArt = (slug: string, color: string): string => (ART[slug] ?? ART.generic)(color, shade(color, 0.28))
export const hazardArtFor = (categoryId: string): string => { const l = hazardLook(categoryId); return hazardArt(l.slug, l.color) }
