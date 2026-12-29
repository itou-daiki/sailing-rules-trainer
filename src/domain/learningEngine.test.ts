import { describe, expect, it } from 'vitest'
import { quizQuestions, skillDefinitions } from '../data/content'
import {
  LEGACY_STORAGE_KEY,
  STORAGE_KEY,
  arrangeChoices,
  completeDiagnostic,
  createEmptyProgress,
  getDashboardStats,
  getSkillStats,
  loadProgress,
  parseProgress,
  recordAnswer,
  selectPracticeQuestions,
  selectTeamChallengeQuestions,
} from './learningEngine'

describe('learningEngine', () => {
  it('破損した保存データは空の記録として扱う', () => {
    expect(parseProgress('{broken')).toEqual(createEmptyProgress())
    expect(parseProgress('{"version":1,"answers":{}}')).toEqual(createEmptyProgress())
  })

  it('v1の学習記録をv2へ移行する', () => {
    const storage = {
      getItem: (key: string) =>
        key === STORAGE_KEY
          ? null
          : key === LEGACY_STORAGE_KEY
            ? JSON.stringify({
                version: 1,
                answers: {
                  'q-r10-port-starboard': {
                    attempts: 2,
                    correct: 1,
                    lastAnswered: '2026-08-20T00:00:00.000Z',
                  },
                },
                studyDays: ['2026-08-20'],
              })
            : null,
    }

    const migrated = loadProgress(storage)
    expect(migrated.version).toBe(2)
    expect(migrated.answers['q-r10-port-starboard']).toMatchObject({
      attempts: 2,
      correct: 1,
      correctStreak: 0,
    })
  })

  it('正誤・確信度・次回復習日を記録する', () => {
    const answeredAt = new Date('2026-08-22T01:00:00Z')
    const first = recordAnswer(
      createEmptyProgress(),
      'q-r10-port-starboard',
      { isCorrect: false, confidence: 'sure' },
      answeredAt,
    )
    const second = recordAnswer(
      first,
      'q-r10-port-starboard',
      { isCorrect: true, confidence: 'unsure' },
      answeredAt,
    )
    const record = second.answers['q-r10-port-starboard']

    expect(record).toMatchObject({
      attempts: 2,
      correct: 1,
      correctStreak: 1,
      highConfidenceErrors: 1,
      confidenceCounts: { sure: 1, unsure: 1, guess: 0 },
    })
    expect(new Date(record?.dueAt ?? 0).getTime()).toBeGreaterThan(answeredAt.getTime())
  })

  it('最終回答とは別に、判断材料を見抜けたか記録する', () => {
    const progress = recordAnswer(
      createEmptyProgress(),
      'q-r10-port-starboard',
      { isCorrect: true, confidence: 'sure', observationCorrect: false },
      new Date('2026-08-22T01:00:00Z'),
    )

    expect(progress.answers['q-r10-port-starboard']).toMatchObject({
      correct: 1,
      observationAttempts: 1,
      observationCorrect: 0,
    })
  })

  it('期限が来た問題と未回答問題を優先する', () => {
    let progress = createEmptyProgress()
    for (const question of quizQuestions.slice(0, 6)) {
      progress = recordAnswer(
        progress,
        question.id,
        { isCorrect: true, confidence: 'sure' },
        new Date('2026-08-22T00:00:00Z'),
      )
    }

    const selected = selectPracticeQuestions(quizQuestions, progress, {
      size: 5,
      seed: 'fixed',
      now: new Date('2026-08-22T01:00:00Z'),
    })

    expect(selected).toHaveLength(5)
    expect(selected.some((question) => !progress.answers[question.id])).toBe(true)
  })

  it('診断では9領域から1問ずつ選ぶ', () => {
    const selected = selectPracticeQuestions(quizQuestions, createEmptyProgress(), {
      size: 9,
      seed: 'diagnostic',
      diagnostic: true,
    })

    expect(selected).toHaveLength(9)
    expect(new Set(selected.map((question) => question.skill)).size).toBe(skillDefinitions.length)
  })

  it('指定した領域だけのコース練習を作れる', () => {
    const selected = selectPracticeQuestions(quizQuestions, createEmptyProgress(), {
      skills: ['right-of-way'],
      size: 5,
      seed: 'course',
    })

    expect(selected).toHaveLength(5)
    expect(selected.every((question) => question.skill === 'right-of-way')).toBe(true)
  })

  it('中級練習では難度2以上かつ判断材料つきの規則問題だけを選ぶ', () => {
    const selected = selectPracticeQuestions(quizQuestions, createEmptyProgress(), {
      category: 'rule',
      skills: ['right-of-way', 'rule-limitations', 'mark-room'],
      difficulties: [2, 3],
      requiresObservation: true,
      size: 5,
      seed: 'intermediate',
    })

    expect(selected).toHaveLength(5)
    expect(
      selected.every(
        (question) =>
          question.category === 'rule' &&
          question.difficulty >= 2 &&
          Boolean(question.observation),
      ),
    ).toBe(true)
  })

  it('部活チャレンジは同じコードなら同じ問題順になる', () => {
    const options = {
      skills: ['mark-room'] as const,
      size: 5,
      seed: 'MR-ABC234',
    }
    const first = selectTeamChallengeQuestions(quizQuestions, {
      ...options,
      skills: [...options.skills],
    })

    const second = selectTeamChallengeQuestions(quizQuestions, {
      ...options,
      skills: [...options.skills],
    })

    expect(second.map((question) => question.id)).toEqual(first.map((question) => question.id))
  })

  it('診断結果から推奨コースを設定する', () => {
    const progress = completeDiagnostic(createEmptyProgress(), 2, 5, new Date('2026-08-22'))
    expect(progress.diagnostic?.recommendedCourseId).toBe('signal-watch')
  })

  it('診断で見落とした領域のコースを明示的に推奨できる', () => {
    const progress = completeDiagnostic(
      createEmptyProgress(),
      5,
      6,
      new Date('2026-08-22'),
      'mark-room',
    )
    expect(progress.diagnostic?.recommendedCourseId).toBe('mark-room')
  })

  it('ダッシュボードと領域別習熟度を集計する', () => {
    let progress = createEmptyProgress()
    progress = recordAnswer(progress, 'q-r10-port-starboard', true, new Date('2026-08-20'))
    progress = recordAnswer(progress, 'q-r10-port-starboard', true, new Date('2026-08-21'))

    expect(getDashboardStats(progress, new Date('2026-08-22'))).toMatchObject({
      answered: 1,
      attempts: 2,
      accuracy: 100,
      mastered: 1,
      currentStreak: 2,
    })
    expect(getSkillStats(progress, quizQuestions)).toHaveLength(skillDefinitions.length)
  })
})

it('同じ部活コードで並びを再現し、結論も根拠も同じ位置の連打では合格できない', () => {
  for (const seed of ['MR-ABC234', 'MR-333333', 'MR-ZZZZZZ']) {
    const options = { skills: ['mark-room' as const], size: 6, seed }
    const cases = selectTeamChallengeQuestions(quizQuestions, options)
    expect(cases).toEqual(selectTeamChallengeQuestions(quizQuestions, options))
    for (const position of [0, 1, 2]) {
      expect(cases.filter(q => q.correctIndex === position)).toHaveLength(2)
      expect(cases.filter(q => q.observation?.correctIndex === position)).toHaveLength(2)
    }
    for (const q of cases) {
      const source = quizQuestions.find(item => item.id === q.id)!
      expect(q.choices[q.correctIndex]).toBe(source.choices[source.correctIndex])
      q.observation!.choices.forEach((choice, i) => {
        const check = source.observation!
        expect(q.observation!.feedback[i]).toBe(check.feedback[check.choices.indexOf(choice)])
      })
    }
  }
})

it('根拠の誤りはすぐ復習し、推測や根拠の誤りで習得扱いにしない', () => {
  const now = new Date('2026-08-22T01:00:00Z')
  const q = quizQuestions.find(item => item.id === 'q-r10-port-starboard')!
  let progress = recordAnswer(createEmptyProgress(), q.id, true, now)
  progress = recordAnswer(progress, q.id, { isCorrect: true, confidence: 'sure', observationCorrect: false }, now)
  expect(getDashboardStats(progress, now)).toMatchObject({ due: 1, mastered: 0, accuracy: 100 })
  expect(selectPracticeQuestions(quizQuestions, progress, { now, size: 1 })[0]?.id).toBe(q.id)
  progress = recordAnswer(progress, q.id, { isCorrect: true, confidence: 'guess', observationCorrect: true }, now)
  expect(getDashboardStats(progress, now).mastered).toBe(0)
  expect(getDashboardStats(progress, new Date('2026-08-23T01:00:00Z')).due).toBe(1)
})

it('練習の並び替え後にも、選んだ文とその文への解説が一致する', () => {
  for (const seed of ['2026-12-29', 'private-retry', 'SG-ABC234']) {
    const session = arrangeChoices(quizQuestions, seed)
    for (const item of session) {
      const original = quizQuestions.find(q => q.id === item.id)!
      expect(item.choices[item.correctIndex]).toBe(original.choices[original.correctIndex])
      item.choices.forEach((text, index) => {
        expect(item.choiceFeedback?.[index]).toBe(original.choiceFeedback?.[original.choices.indexOf(text)])
      })
      if (item.observation && original.observation) {
        expect(item.observation.choices[item.observation.correctIndex]).toBe(
          original.observation.choices[original.observation.correctIndex],
        )
      }
    }
  }
})

it('未回答の比較は通常出題や部活コードから分け、回答後の誤りは個別に復習できる', () => {
  const options = { skills: ['rule-limitations' as const], size: 6, seed: 'LM-S6SH77' }
  const team = selectTeamChallengeQuestions(quizQuestions, options)
  expect(team[5]?.id).toBe('q-r17-trigger')
  expect(team.some(q => q.comparison)).toBe(false)
  const progress = recordAnswer(createEmptyProgress(), 'course-unseen', false)
  const next = selectPracticeQuestions(quizQuestions, progress, { ...options, size: 20 })
  expect(next[0]?.id).toBe('course-unseen')
  expect(next.filter(q => q.comparison)).toHaveLength(1)
})

it('比較の出題順は固定せず、同じ種で出題と正答の対応を再現する', () => {
  const cases = quizQuestions.filter(q => q.comparison === 'proper-course')
  const firstIds = new Set<string>()
  for (let i = 0; i < 32; i++) {
    const seed = 'compare-' + i
    const round = arrangeChoices(cases, seed)
    firstIds.add(round[0]!.id)
    expect(round).toEqual(arrangeChoices(cases, seed))
    for (const item of round) {
      const source = cases.find(q => q.id === item.id)!
      expect(item.choices[item.correctIndex]).toBe(source.choices[source.correctIndex])
      const check = item.observation!
      expect(check.choices[check.correctIndex]).toBe(source.observation!.choices[source.observation!.correctIndex])
    }
  }
  expect(firstIds.size).toBe(3)
})

it('直前2問の正答位置が同じでも3問目の結論・根拠は一意に決まらない', () => {
  const sets = Array.from({ length: 192 }, (_, i) =>
    selectTeamChallengeQuestions(quizQuestions, { skills: ['mark-room'], size: 6, seed: 'set-' + i }))
  for (const part of ['decision', 'evidence']) {
    const next = new Map<string, Set<number>>()
    for (const items of sets) {
      const positions = items.map(q => part === 'decision' ? q.correctIndex : q.observation!.correctIndex)
      const prefix = positions.slice(0, 2).join('')
      if (!next.has(prefix)) next.set(prefix, new Set())
      next.get(prefix)!.add(positions[2]!)
    }
    for (const prefix of ['01', '10', '20', '02', '12', '21']) {
      expect(next.get(prefix)?.size, part + prefix).toBe(3)
    }
  }
})

it('同じ6問の再挑戦では前の位置を引き継がず、設問の順と根拠の文を保つ', () => {
  const first = selectTeamChallengeQuestions(quizQuestions, { skills: ['mark-room'], size: 6, seed: 'MR-J7GV45' })
  const items = first.map(q => quizQuestions.find(source => source.id === q.id)!)
  const retry = arrangeChoices(items, 'new-round', true)
  expect(retry.map(q => q.id)).toEqual(first.map(q => q.id))
  expect(retry.map(q => q.correctIndex)).not.toEqual(first.map(q => q.correctIndex))
  const facts = (qs: typeof first) => qs.map(q => q.observation!.choices[q.observation!.correctIndex])
  expect(facts(retry)).toEqual(facts(first))
})
