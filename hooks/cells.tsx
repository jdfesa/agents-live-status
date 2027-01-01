// The desktop app's cards in a Linux terminal that can show pictures, such as kitty. The same drawings are laid out in the
// app's own pixels, cut where the terminal's rows and the buttons ask for it, and each cut is made a PNG.
import type { ElementTable, EngineInterface, RenderChildren, RenderElement } from 'claude-code'
import { GAP, ROW } from './layout'
import { osName } from './system'

type Rect = { x: number; y: number; w: number; h: number }
type Piece = Rect & { source: string; alt: string }
// `glyph` marks a small button on top of a drawing: it is a sign of its own, and what the app draws for it is left out.
type Press = Rect & { key: string; label: string; onPress: () => unknown; glyph?: string }
type Block = { w: number; h: number; pieces: Piece[]; presses: Press[]; over?: 'left' | 'right' }

// shortcut: always the dark cards, which can be read on a light terminal too; ask for the theme once somebody minds.
const CARD = '#2a2a28'
const GLYPH: [RegExp, string][] = [[/^photo-newer$/, '‹'], [/^photo-older$/, '›'], [/^up-/, '▴'], [/^down-/, '▾']]

const blocksIn = (x: unknown): Block[] => (Array.isArray(x) ? x.flatMap(blocksIn) : x && typeof x === 'object' && 'pieces' in x ? [x as Block] : [])
const moved = (b: Block, x: number, y: number): Block => ({
  ...b,
  pieces: b.pieces.map(p => ({ ...p, x: p.x + x, y: p.y + y })),
  presses: b.presses.map(p => ({ ...p, x: p.x + x, y: p.y + y })),
})

// What the panel's drawing uses of the app's elements, each a block of pixels instead.
const Svg = ({ source, alt, width, height }: { source: string; alt: string; width: number; height: number }): Block => ({
  w: width, h: height, pieces: [{ x: 0, y: 0, w: width, h: height, source, alt }], presses: [],
})
const Box = (props: { children?: unknown; flexDirection?: string; gap?: unknown; position?: string; left?: number }): Block => {
  const whole: Block = { w: 0, h: 0, pieces: [], presses: [] }
  const kids = blocksIn(props.children)
  const put = (b: Block): void => {
    whole.pieces.push(...b.pieces)
    whole.presses.push(...b.presses)
  }
  for (const b of kids.filter(k => !k.over)) {
    const isRow = props.flexDirection !== 'column'
    if (!isRow && props.gap && whole.h) whole.h += GAP
    put(moved(b, isRow ? whole.w : 0, isRow ? 0 : whole.h))
    whole.w = isRow ? whole.w + b.w : Math.max(whole.w, b.w)
    whole.h = isRow ? Math.max(whole.h, b.h) : whole.h + b.h
  }
  for (const b of kids.filter(k => k.over)) put({ ...moved(b, b.over === 'right' ? whole.w - b.w : 0, 0), pieces: [] })
  return props.position === 'absolute' ? { ...whole, over: props.left === undefined ? 'right' : 'left' } : whole
}
const Button = (props: { children?: unknown; key: string; label: string; onPress: () => unknown }): Block => {
  const inner = Box({ children: props.children, flexDirection: 'column' })
  const glyph = GLYPH.find(([key]) => key.test(props.key))?.[1]
  return { ...inner, presses: [{ x: 0, y: 0, w: inner.w, h: inner.h, key: props.key, label: props.label, onPress: props.onPress, ...(glyph && { glyph }) }] }
}

/** A drawing as it stands still: in its dark colors, and of a running clock the first second alone. */
export const still = (source: string): string =>
  source.replace(/@media \(prefers-color-scheme:dark\)\{((?:[^{}]*\{[^{}]*\})*)\}/g, '$1').replace('.k{opacity:0}', '.k{opacity:0}.k0{opacity:1}')

// `cat` makes a pipe of whatever the standard input is: only that can be opened by its name.
const TO_PNG = 'cat | gdk-pixbuf-thumbnailer -s "$1" /dev/stdin /dev/stdout | base64 -w0'
const made = new Map<string, string>()
const KEPT = 150

// Only what came out is kept: a drawing that a newer one overtakes has its conversions broken off, and the next asks again.
async function pngOf($: EngineInterface, source: string, size: number): Promise<string> {
  const key = `${size}|${source}`
  const png = made.get(key) ?? (await $.process.run(['sh', '-c', TO_PNG, 'sh', String(size)], { stdin: source, timeoutMs: 5000 })).stdout.trim()
  if (!png.startsWith('iVBOR')) throw new Error('no PNG came out')
  // The one used last goes last, so that the first is the one to forget.
  made.delete(key)
  made.set(key, png)
  if (made.size > KEPT) made.delete(made.keys().next().value!)
  return png
}

async function isPictureTerminal($: EngineInterface): Promise<boolean> {
  return (await osName($)) === 'linux' && /kitty|ghostty/.test((await $.env.get('TERM')) ?? '')
}

// One failure says little: a drawing that a newer one overtakes has its try broken off too, and the panel would stay text.
const TRIES = 8
let failures = 0
let isProven = false
/** Whether this terminal shows pictures, and the computer can make them. */
export async function drawsPictures($: EngineInterface): Promise<boolean> {
  if (isProven) return true
  if (failures >= TRIES) return false
  try {
    if (!(await isPictureTerminal($))) return false
    await pngOf($, '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"/>', 8)
    isProven = true
  } catch {
    failures++
  }
  return isProven
}

export type Table = Pick<ElementTable<'desktop'>, 'Svg' | 'Box' | 'Button'>
export type Canvas = Table & { width: number; paint: (tree: RenderChildren) => Promise<RenderElement | null> }

/** The app's elements for a pane this many columns wide, and what makes the terminal's of the finished drawing. */
export function canvasOf($: EngineInterface, ui: ElementTable<'terminal'>, bodyColumns: number, cell = { width: 10, height: 20 }): Canvas {
  // One column at the left is where a button shows that it is pointed at.
  const columns = Math.max(1, Math.min(255, bodyColumns - 1))
  const COLUMN = (ROW * cell.width) / cell.height

  const paint = async (tree: RenderChildren): Promise<RenderElement | null> => {
    const [all] = blocksIn(tree)
    if (!all) return null
    const areas = all.presses.filter(p => !p.glyph)
    // What is behind a button's own cell: the card it stands on, in its dark color, which is the last one named.
    const behind = (x: number, y: number): typeof CARD =>
      (all.pieces.find(p => p.x <= x && p.x + p.w > x && p.y <= y && p.y + p.h > y)?.source.match(/(?<=\.card\{fill:)#\w{6}/g)?.at(-1) ?? CARD) as typeof CARD
    const image = async (c0: number, c1: number, r0: number, r1: number): Promise<RenderElement> => {
      // Not `h`: that is what the elements are made with.
      const [x, y, wide, high] = [c0 * COLUMN, r0 * ROW, (c1 - c0) * COLUMN, (r1 - r0) * ROW]
      const parts = all.pieces.filter(p => p.x < x + wide && p.x + p.w > x && p.y < y + high && p.y + p.h > y)
      const source = `<svg xmlns="http://www.w3.org/2000/svg" width="${wide}" height="${high}" viewBox="0 0 ${wide} ${high}">${parts
        .map(p => `<image x="${p.x - x}" y="${p.y - y}" width="${p.w}" height="${p.h}" href="data:image/svg+xml,${encodeURIComponent(still(p.source))}"/>`)
        .join('')}</svg>`
      const png = await pngOf($, source, Math.round(Math.max((c1 - c0) * cell.width, (r1 - r0) * cell.height)))
      const said = parts.filter(p => Math.round(p.y / ROW) >= r0).map(p => p.alt.replace(/[\s\p{Cc}\p{Cf}]+/gu, ' ')).join('. ')
      return <ui.Image source={{ png }} columns={c1 - c0} rows={r1 - r0} alt={said || ' '} />
    }

    const cuts = [...new Set([0, Math.ceil(all.h / ROW), ...[...all.pieces, ...areas].flatMap(p => [Math.round(p.y / ROW), Math.round((p.y + p.h) / ROW)])])].sort((a, b) => a - b)
    try {
      const bands = await Promise.all(
        cuts.slice(1).map(async (r1, i) => {
          const r0 = cuts[i]!
          const middle = ((r0 + r1) / 2) * ROW
          const here = areas.filter(p => p.y <= middle && p.y + p.h > middle)
          const sides = [...new Set([0, columns, ...here.flatMap(p => [Math.round(p.x / COLUMN), Math.min(columns, Math.round((p.x + p.w) / COLUMN))])])].sort((a, b) => a - b)
          const parts = await Promise.all(
            sides.slice(1).map(async (c1, j) => {
              const c0 = sides[j]!
              const press = here.find(p => p.x <= ((c0 + c1) / 2) * COLUMN && p.x + p.w > ((c0 + c1) / 2) * COLUMN)
              // A button in the middle of a row gives its first column to the mark, in the card's color.
              const drawing = await image(press && c0 > 0 ? c0 + 1 : c0, c1, r0, r1)
              return press ? (
                <ui.Box key={`at-${c0}`} {...(c0 > 0 && { backgroundColor: behind(c0 * COLUMN, middle) })}>
                  <ui.Button key={press.key} label={press.label} plain onPress={press.onPress}>{drawing}</ui.Button>
                </ui.Box>
              ) : (
                <ui.Box key={`at-${c0}`} paddingLeft={c0 === 0 ? 1 : 0}>{drawing}</ui.Box>
              )
            }),
          )
          return <ui.Box key={`rows-${r0}`} flexDirection="row">{parts}</ui.Box>
        }),
      )
      return (
        <ui.Box flexDirection="column">
          {bands}
          {all.presses.filter(p => p.glyph).map(p => {
            const isOnPicture = p.key.startsWith('photo-')
            return (
              <ui.Box
                key={`on-${p.key}`}
                position="absolute"
                top={Math.floor((isOnPicture ? p.y + p.h / 2 : p.y + p.h - ROW / 2) / ROW)}
                left={isOnPicture && p.x === 0 ? 2 : Math.min(columns, Math.round((p.x + p.w) / COLUMN)) - 1}
                backgroundColor={isOnPicture ? '#141413' : behind(p.x, p.y)}
              >
                <ui.Button key={p.key} label={p.label} plain onPress={p.onPress}><ui.Text dimColor={!isOnPicture}>{p.glyph}</ui.Text></ui.Button>
              </ui.Box>
            )
          })}
        </ui.Box>
      )
    } catch (error) {
      $.ui.log(`Cards: ${error instanceof Error ? error.message : String(error)}`, { to: 'debug' })
      return null
    }
  }
  return { ...({ Svg, Box, Button } as unknown as Table), width: Math.floor(columns * COLUMN), paint }
}
