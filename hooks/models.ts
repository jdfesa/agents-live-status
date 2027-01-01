// What a model is called on screen.
export const modelName = (id: string): string => {
  const gemini = /^gemini-(?:[\d.]+-)?(carbon|neon|helium|hydrogen|argon)\b/.exec(id)?.[1]
  if (gemini) return `${gemini.charAt(0).toUpperCase()}${gemini.slice(1)}`
  const m = /(fable|mythos|opus|sonnet|haiku)-(\d+)(?:-(\d{1,2})(?!\d))?/i.exec(id)
  const [, family = '', major = '', minor] = m ?? []
  if (!family) return id
  return `${family.charAt(0).toUpperCase()}${family.slice(1).toLowerCase()} ${major}${minor ? `.${minor}` : ''}`
}

/** What an agent runs on: its model, and how hard that is asked to think. */
export const runsOn = (model: string, effort = ''): string => [modelName(model), effort].filter(Boolean).join(' · ')
