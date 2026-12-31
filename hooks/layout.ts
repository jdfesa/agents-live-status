// How the panel's height is shared out, so that all of it shows without scrolling where that is possible.

// A row of the pane, in pixels, on the small side: rather a little room to spare than a scroll bar.
export const ROW = 18
/** The room between two cards. */
export const GAP = 8

/** The height of the pane in pixels; without end where the surface does not say. */
export const roomOf = (rows: number | undefined): number => (rows && rows > 0 ? rows * ROW : Infinity)

export type Share = { picture: number; way: number }

/**
 * What the picture and the road map get of the room the other cards leave. `ways` are the heights the road map can
 * have, the fullest first. It is told in fewer words before the picture is cut by more than a fifth; the picture keeps
 * three fifths of its height in any case.
 */
export const shareOut = (room: number, picture: number, ways: number[]): Share => {
  const least = Math.round(picture * 0.6)
  const last = Math.max(0, ways.length - 1)
  // Without a road map the picture may have all of it.
  for (const [way, height] of (ways.length ? ways : [0]).entries()) {
    const floor = way === last ? least : way === 0 ? picture : Math.round(picture * 0.8)
    if (room - height >= floor) return { picture: Math.min(picture, Math.floor(room - height)), way }
  }
  return { picture: least, way: last }
}
