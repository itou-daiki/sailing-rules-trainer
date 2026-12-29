import { quizQuestions, type QuizQuestion } from '../data/content'
import { courseComparison, restartIds } from '../data/decisionCases'

const pairs = [
  ['zone-early', 'zone-late'],
  ['start-u-recall', 'q-black-after-recall'],
  ['q-i-return-route', 'start-zi'],
  ['q-x-recall', 'q-first-sub'],
  ['q-y-pfd', 'q-r40-pfd-rule'],
  ['q-v-radio', 'q-r1-help-danger'],
  ['q-s-course', 'q-c-change'],
  ['q-d-check-si', 'q-l-location'],

  ['q-ap-a-today', 'q-ap-h-ashore'],
  ['q-n-a-today', 'q-n-h-ashore'],
  ['q-blue-finish-end', 'q-orange-start-end'],
  ['q-c-port', 'q-c-starboard'],
  ['q-c-longer', 'q-c-shorter'],
  ['q-o-rule42', 'q-r-rule42'],
  ['q-r10-port-starboard', 'q-r10-identify-tack'],
  ['q-r11-windward', 'q-r11-order'],
  ['q-r12-astern', 'q-r12-overlap-switch'],
  ['q-r13-tacking', 'q-r13-end'],
  ['q-r14-contact', 'q-r14-right-not-contact'],
  ['q-r15-room', 'q-r15-exception'],
  ['q-r16-course-change', 'q-r16-escape'],
  ['q-r18-opposite-tacks-beat', 'q-r18-tack-in-zone'],
  ['q-r18-overlap-changes', 'q-r18-room-given'],
  ['q-r44-clear-first', 'q-r44-turn-elements'],
  ['q-r43-compelled', 'q-r43-room-contact'],
  ['q-r44-one-turn', 'q-r44-two-turns'],
  ['q-r42-pumping', 'q-r42-wave-pump'],
  ['q-r41-coach-help', 'q-r41-public-info'],
  ['q-r19-obstruction-room', 'q-r20-room-to-tack'],
  ['q-r21-special-boat', 'q-r23-finished'],
  ['q-r60-protest-intent', 'q-red-protest-six-metres'],
]

// A follow-up can also change the type of evidence or the applicable rule.
const followUps: Record<string, string[]> = {
  'start-warning': restartIds('ap'),
  'start-silent': restartIds('n'),
  'q-ap-meaning': restartIds('ap'),
  'q-n-abandoned': restartIds('n'),
  'start-minute': ['start-silent'],
  'start-prep': ['q-i-return-route'],
  'prep-p': ['q-p-preparatory'],
  'prep-z': ['q-z-penalty'],
  'prep-zi': ['start-zi'],
  'prep-u': ['q-u-minute'],
  'prep-black': ['start-u-recall'],
  'pass-low': courseComparison,
  'pass-high': courseComparison,
  'q-r17-proper-course': courseComparison,
  'q-r17-trigger': courseComparison,
  'zone-unknown': ['zone-early', 'zone-late'],
  'q-r18-first-zone-clear': ['zone-early'],
  'q-r18-inside-overlap': ['zone-late'],
  'q-u-minute': ['start-u-recall'],
  'q-ap-numeral-delay': ['q-ap-h-ashore'],
  'q-z-penalty': ['start-zi'],
  'q-yellow-appendix-p': ['q-r42-pumping'],
  'q-p-preparatory': ['start-prep'],
  'q-m-replacement': ['q-c-change'],
  'q-r31-mark-touch': ['q-r44-one-turn'],
  'q-r44-retire': ['q-r44-two-turns'],
  'q-r3-continue': ['q-r1-help-danger'],
  'q-r22-capsized': ['q-r1-help-danger'],
  'q-r28-correct-course': ['q-r31-mark-touch'],
  'q-r42-rocking': ['q-r42-wave-pump'],
  'q-r60-submit': ['q-r60-protest-intent'],
}

export function questionsById(ids: string[]) {
  return ids.map(id => {
    const item = quizQuestions.find(question => question.id === id)
    if (!item) throw new Error('Unknown practice question ' + id)
    return item
  })
}

export function compareWith(item: QuizQuestion) {
  if (item.comparison === 'restart') return questionsById(restartIds(item.events?.[0]?.flag === 'ap' ? 'n' : 'ap'))
  if (item.comparison === 'proper-course') return questionsById(courseComparison.filter(id => id !== item.id))
  const group = pairs.find(ids => ids.includes(item.id))
  if (group) return questionsById(group.filter(id => id !== item.id))
  return questionsById(followUps[item.id] ?? [])
}
