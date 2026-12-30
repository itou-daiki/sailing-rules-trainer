import type { QuizQuestion } from '../data/content'
import { arrangeChoices, type Confidence } from './learningEngine'
import { questionsById } from './practicePairs'

export interface Selection {
  choice: number
  observed: number | null
  certainty: Confidence
  currentFrame?: boolean
}

interface Checkpoint {
  answers: Selection[]
  index: number
  currentFrame?: boolean
  finished: boolean
  selected: number | null
  observed: number | null
}

export interface Repeat {
  ids: string[]
  seed: string
  title: string
  key: number
  source?: { id: string; open: boolean }
}

// Keep only the order seed, question identifiers and the user's own selections.
// Each practice has a separate browser entry, including on Back and Forward.
export function updateEntry(patch: { repeat?: Repeat | null; round?: Checkpoint; review?: Checkpoint | null }) {
  try {
    const entry = window.history.state
    if (window.location.hash === '#/practice' && entry?.version === 1) {
      window.history.replaceState({ ...entry, ...patch }, '')
    }
  } catch {
    // A browser may throttle history updates. Keep the live round usable.
  }
}

export function loadRepeat() {
  try {
    const repeat: Repeat | null = window.history.state?.repeat
    if (!repeat || !repeat.ids.length || typeof repeat.title !== 'string') return null
    if (repeat.source && (typeof repeat.source.id !== 'string' || typeof repeat.source.open !== 'boolean')) return null
    return { ...repeat, items: arrangeChoices(questionsById(repeat.ids), repeat.seed) }
  } catch {
    return null
  }
}

export function loadCheckpoint(questions: QuizQuestion[], review: boolean) {
  const state: Checkpoint | undefined = window.history.state?.[review ? 'review' : 'round']
  if (!state || !Number.isInteger(state.index) || !Array.isArray(state.answers)) return
  const { index, answers, selected, observed, finished } = state
  const current = questions[index]
  if (state.currentFrame !== undefined && typeof state.currentFrame !== 'boolean') return
  if (!current || (finished && answers.length !== questions.length) ||
      (answers.length !== index && answers.length !== index + 1)) return
  const valid = (i: number, choices?: string[]) => Number.isInteger(i) && choices?.[i] !== undefined
  if (selected !== null && !valid(selected, current.choices)) return
  if (observed !== null && !valid(observed, current.observation?.choices)) return
  if (!answers.every((answer, i) => {
    const q = questions[i]!
    return answer && (answer.currentFrame === undefined || typeof answer.currentFrame === 'boolean')
      && valid(answer.choice, q.choices) && ['sure', 'unsure', 'guess'].includes(answer.certainty)
      && (q.observation ? answer.observed !== null && valid(answer.observed, q.observation.choices) : answer.observed === null)
  })) return
  return state
}
