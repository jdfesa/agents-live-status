// Text from outside, made fit to be shown.
// One clean line: a single control character would make the engine refuse the whole drawing.

export const short = (s: string, max: number): string => {
  const one = [...s.slice(0, max * 8).replace(/[\s\p{Cc}\p{Cf}\p{Cs}\p{Co}\p{Cn}]+/gu, ' ').trim()]
  return one.length > max ? `${one.slice(0, max - 1).join('')}…` : one.join('')
}

export const fileName = (p: string): string => p.split(/[\\/]/).slice(-2).join('/')

// The one argument of a call that says what it is doing.
export const describe = (input: Record<string, unknown>): string => {
  const str = (k: string): string => (typeof input[k] === 'string' ? (input[k] as string) : '')
  const path = str('file_path') || str('notebook_path')
  if (path) return short(fileName(path), 90)
  const text =
    str('description') || str('command') || str('pattern') || str('query') || str('url') || str('skill') || str('title')
  return short(text, 90)
}
