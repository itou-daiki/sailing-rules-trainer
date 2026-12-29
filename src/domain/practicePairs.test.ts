import { expect, it } from 'vitest'
import { quizQuestions } from '../data/content'
import { boatDrill, startDrill } from '../data/decisionCases'
import { compareWith, questionsById } from './practicePairs'

it('全問から別の設問を開け、写真だけの問いからは異なる進入の両方を比べられる', () => {
  for (const q of quizQuestions) {
    const next = compareWith(q)
    expect(next.length, q.id).toBeGreaterThan(0)
    expect(next.map(item => item.id)).not.toContain(q.id)
  }
  const photos = questionsById(boatDrill)
  expect(new Set(photos.map(q => q.reviewTitle ?? q.prompt)).size).toBe(photos.length)
  expect(compareWith(photos[2]!).map(q => q.id)).toEqual(['zone-early', 'zone-late'])
  expect(questionsById(startDrill).map(q => q.formal)).toEqual([
    '規則26 予告信号', '規則26 準備信号・規則30.1', '規則26 1分信号・規則30',
    '規則26 スタート信号', '規則29.1 個別リコール',
  ])
})

it('追い越しと規則17の応用は、同じ現在図に対して重なる前だけを変える', () => {
  const ids = ['pass-low', 'pass-high', 'q-r17-trigger', 'q-r17-proper-course']
  const cases = compareWith(questionsById(ids)[0]!)
  expect(cases).toHaveLength(3)
  for (const source of questionsById(ids)) {
    expect(compareWith(source)).toEqual(cases)
  }
  const answers = new Set<string>()
  for (const item of cases) {
    expect(boatDrill).not.toContain(item.id)
    expect(item.diagram).toEqual(cases[0]!.diagram)
    expect(item.prompt).toEqual(cases[0]!.prompt)
    expect(item.choices).toEqual(cases[0]!.choices)
    expect(item.formal).toContain('規則17')
    const answer = item.choices[item.correctIndex]!
    answers.add(answer)
    const [a, b] = item.diagram!.boats
    expect(item.diagram!.windDirection).toBe('west')
    expect(a!.x).toBeLessThan(b!.x)
    expect(b!.x - a!.x).toBeLessThan(40)
    expect(a!.y).toBe(b!.y)
    const check = item.observation!
    const fact = check.choices[check.correctIndex]
    if (!item.earlier) {
      expect(answer).toMatch(/決められない/)
      expect(fact).toContain('分からない')
      continue
    }
    const [beforeA, beforeB] = item.earlier.diagram.boats
    expect(item.context).toBe(cases.find(q => q.earlier)!.context)
    expect(item.earlier.diagram.windDirection).toBe(item.diagram!.windDirection)
    expect([beforeA!.x, beforeB!.x]).toEqual([a!.x, b!.x])
    const gap = beforeB!.y - beforeA!.y
    // 20 units of hull plus the equipment projecting past the stern.
    expect(Math.abs(gap)).toBeGreaterThan(24)
    expect(answer).toBe(gap > 0 ? '制限がかかる' : 'この制限はかからない')
    expect(fact).toContain(gap > 0 ? 'B艇が後ろ' : 'A艇が後ろ')
  }
  expect(answers.size).toBe(3)
})
