// Placeholder photos supplied by the team (public/hazards). Sources were not recorded; confirm usage rights before wide sharing.
// Categories with no entry here (grass, streetlight) fall back to the illustrated placeholder.
export const HAZARD_PHOTOS: Record<string, string[]> = {
  drainage: ['/hazards/drainage-1.jpg'],
  dumping: ['/hazards/dumping-1.jpg'],
  flooding: ['/hazards/flooding-1.jpg'],
  tree: ['/hazards/tree-1.jpg'],
  manhole: ['/hazards/manhole-1.jpg', '/hazards/manhole-2.jpg', '/hazards/manhole-3.jpg'],
  burning: ['/hazards/burning-1.jpg'],
  road: ['/hazards/road-1.jpg'],
  poles: ['/hazards/poles-1.jpg', '/hazards/poles-2.jpg', '/hazards/poles-3.jpg', '/hazards/poles-4.jpg'],
}
export const ALL_HAZARD_PHOTOS = Object.values(HAZARD_PHOTOS).flat()
