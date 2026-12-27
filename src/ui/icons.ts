import type { FittingId } from '../engine/types'
/** 24 px grid, 2.4 px round strokes. */
export const ICONS: Record<FittingId, string> = {
  none: 'M12 5v14M5 12h14',
  firm: 'M5 6h14M5 11h14M5 16h8',
  filter: 'M4 5h16l-6 8v6l-4-2v-4z',
  mark: 'M8 5 4 12l4 7M16 5l4 7-4 7',
  reader: 'M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6zM12 10.4a1.6 1.6 0 1 0 .01 0z',
  known: 'M4 6h2M10 6h10M4 12h2M10 12h10M4 18h2M10 18h10',
  ask: 'M8.5 9a3.5 3.5 0 1 1 5 3.2c-1 .5-1.5 1.1-1.5 2.3M12 18.5v.1',
  lock: 'M12 4s5.5 5.6 5.5 9.8a5.5 5.5 0 0 1-11 0C6.500 9.600 12 4 12 4zM5 20 19 5',
  off: 'M6 6l12 12M18 6 6 18',
}
