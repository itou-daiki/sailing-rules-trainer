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
