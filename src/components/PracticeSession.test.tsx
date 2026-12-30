import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { quizQuestions, type QuizQuestion } from '../data/content'
import { PracticeSession } from './PracticeSession'

afterEach(cleanup)

const question: QuizQuestion = {
  id: 'test-signal',
  category: 'signal',
  skill: 'start-signals',
  difficulty: 1,
  flagId: 'x',
  prompt: 'この旗の意味は？',
  choices: ['個別リコール', 'コース短縮', '延期'],
  correctIndex: 0,
  conclusion: '個別リコールです。',
  points: ['X旗を確認する'],
  formal: '規則29.1',
}

const observationQuestion: QuizQuestion = {
  id: 'test-observation',
  category: 'rule',
  skill: 'right-of-way',
  difficulty: 1,
  prompt: '避ける艇は？',
  choices: ['A艇', 'B艇', '両艇'],
  correctIndex: 0,
  conclusion: 'A艇が避けます。',
  points: ['先にタックを見る'],
  formal: '規則10',
  observation: {
    prompt: '2艇の関係は？',
    choices: ['反対タック', '同一タック', 'タック中'],
    correctIndex: 0,
    feedback: ['反対タックです。', '先にタックを見直します。', '両艇とも直進中です。'],
  },
}

describe('PracticeSession', () => {
  it('番号を知らなくても問題を理解できる補足を、回答前に表示する', () => {
    const supportedQuestion = quizQuestions.find((item) => item.id === 'q-r44-two-turns')
    expect(supportedQuestion).toBeDefined()
    if (!supportedQuestion) return

    render(
      <PracticeSession
        boatClass="420"
        questions={[supportedQuestion]}
        onAnswer={vi.fn()}
        onFinish={vi.fn()}
        onRetry={vi.fn()}
      />,
    )

    expect(screen.getByRole('note', { name: 'ことばの補足' })).toHaveTextContent(
      '番号の暗記は不要です。',
    )
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      '艇どうしの避け方に違反しました',
    )
    expect(screen.queryByText('規則44.1 ペナルティーの履行')).not.toBeInTheDocument()
  })

  it('選択後に正誤と3段階の解説を表示する', () => {
    const onAnswer = vi.fn()
    render(
      <PracticeSession
        boatClass="420"
        questions={[question]}
        onAnswer={onAnswer}
        onFinish={vi.fn()}
        onRetry={vi.fn()}
      />,
    )

    expect(screen.getByText('Created by Dit-Lab,(Daiki ITO)')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /個別リコール/ }))
    fireEvent.click(screen.getByRole('button', { name: /自信あり/ }))

    expect(onAnswer).toHaveBeenCalledWith('test-signal', {
      isCorrect: true,
      confidence: 'sure',
    })
    expect(screen.getByText('正解')).toBeInTheDocument()
    expect(screen.getByText('結論')).toBeInTheDocument()
    expect(screen.getByText('見るポイント')).toBeInTheDocument()
    expect(screen.getByText('正式な用語')).toBeInTheDocument()
  })

  it('答える前に判断材料を確認し、その正誤も記録する', () => {
    const onAnswer = vi.fn()
    const onComplete = vi.fn()
    render(
      <PracticeSession
        boatClass="420"
        questions={[observationQuestion]}
        onAnswer={onAnswer}
        onComplete={onComplete}
        onFinish={vi.fn()}
        onRetry={vi.fn()}
      />,
    )

    expect(screen.queryByRole('button', { name: /A艇/ })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /同一タック/ }))
    expect(screen.queryByText('見る場所を修正')).toBeNull()
    expect(document.querySelector('.is-correct,.is-wrong')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'A艇' }))
    fireEvent.click(screen.getByRole('button', { name: /自信あり/ }))

    expect(screen.queryByRole('group', { name: '選択肢' })).toBeNull()
    expect(screen.getByText('あなたの答え').parentElement).toHaveTextContent('A艇')
    expect(screen.getByText('判断材料').parentElement).toHaveTextContent('同一タック → 反対タック')
    expect(screen.getByText('先にタックを見直します。')).toBeVisible()

    expect(onAnswer).toHaveBeenCalledWith('test-observation', {
      isCorrect: true,
      confidence: 'sure',
      observationCorrect: false,
    })

    fireEvent.click(screen.getByRole('button', { name: '結果を見る' }))
    expect(onComplete).toHaveBeenCalledWith(1, 1, ['right-of-way'])
    const row = screen.getByText('第1問')
    expect(row).toHaveTextContent(/結論は正解.*判断材料を復習/)
    fireEvent.click(row)
    expect(screen.getByText('選んだ判断材料 同一タック')).toBeVisible()
    expect(screen.getByText('正しい判断材料 反対タック')).toBeVisible()
    expect(screen.getByText('あなたの答え A艇（自信あり）')).toBeVisible()
    expect(onAnswer).toHaveBeenCalledTimes(1)
  })

  it('中級ケースでは先に結論を固定し、その後に根拠を問う', () => {
    const onAnswer = vi.fn()
    render(
      <PracticeSession
        boatClass="420"
        questions={[observationQuestion]}
        reasoningOrder="decide-first"
        onAnswer={onAnswer}
        onFinish={vi.fn()}
        onRetry={vi.fn()}
      />,
    )

    expect(screen.getByRole('button', { name: /A艇/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /反対タック/ })).not.toBeInTheDocument()
    expect(screen.getByText('ヒントを見る前に、自分の結論を固定')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /A艇/ }))
    expect(screen.getByRole('button', { name: /A艇/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: /反対タック/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /自信あり/ })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /反対タック/ }))
    expect(screen.queryByText('判断材料を見抜けた')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /自信あり/ }))

    expect(onAnswer).toHaveBeenCalledWith('test-observation', {
      isCorrect: true,
      confidence: 'sure',
      observationCorrect: true,
    })

    fireEvent.click(screen.getByRole('button', { name: '結果を見る' }))
    expect(screen.getByRole('heading', { name: '中級ケースの結果' })).toBeInTheDocument()
    expect(screen.getByText('根拠')).toBeInTheDocument()
  })
})

it('共有とクリップボードが使えなくても結果を自分でコピーできる', async () => {
  vi.stubGlobal('navigator', { share: vi.fn().mockRejectedValue(new Error('disabled')) })
  try {
    render(<PracticeSession boatClass="420" questions={[question]} onAnswer={vi.fn()} onFinish={vi.fn()} onRetry={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: /個別リコール/ }))
    fireEvent.click(screen.getByRole('button', { name: /自信あり/ }))
    fireEvent.click(screen.getByRole('button', { name: '結果を見る' }))
    fireEvent.click(screen.getByRole('button', { name: '結果を共有' }))
    const field = await screen.findByRole('textbox', { name: '結果とリンク' })
    expect((field as HTMLTextAreaElement).value).toContain('/1問正解')
  } finally {
    vi.unstubAllGlobals()
  }
})

it('延期の問題は、問題文と同じ数字旗3を図と振り返りに示す', () => {
  const item = quizQuestions.find(q => q.id === 'q-ap-numeral-delay')!
  render(<PracticeSession boatClass="420" questions={[item]} onAnswer={vi.fn()} onFinish={vi.fn()} onRetry={vi.fn()} />)
  expect(screen.getByRole('img', { name: /数字旗3の図/ })).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: /掲揚から3分/ }))
  fireEvent.click(screen.getByRole('button', { name: /推測/ }))
  fireEvent.click(screen.getByText('結果を見る'))
  fireEvent.click(screen.getByText(/第1問/))
  expect(screen.getByRole('img', { name: /数字旗3の図/ })).toBeVisible()
})

it('同じ現在図の比較では全問を決めるまで正解・理由を示さず、情報不足を正答として採点する', async () => {
  const { compareWith } = await import('../domain/practicePairs')
  const cases = compareWith(quizQuestions.find(q => q.id === 'pass-low')!)
  const onAnswer = vi.fn()
  render(<PracticeSession boatClass="470" questions={cases} reasoningOrder="decide-first"
    onAnswer={onAnswer} onFinish={vi.fn()} onRetry={vi.fn()} retryLabel="もう一度解く" />)
  const current: string[] = []
  for (const item of cases) {
    const image = screen.getByRole('img')
    current.push(image.getAttribute('aria-label')!)
    expect(screen.queryByText(/規則17|B艇が後ろ|A艇が後ろ/)).toBeNull()
    expect(screen.queryByRole('group', { name: '判断材料の選択肢' })).toBeNull()
    if (item.earlier) {
      expect(screen.getByRole('button', { name: /現在/, pressed: true })).toBeVisible()
      fireEvent.click(screen.getByRole('button', { name: /重なる前/ }))
      expect(image.getAttribute('aria-label')).not.toBe(current[0])
    } else {
      expect(screen.queryByRole('button', { name: /重なる前/ })).toBeNull()
      expect(screen.getByText(/直前の記録なし/)).toBeVisible()
    }
    const choices = within(screen.getByRole('group', { name: '選択肢' }))
    fireEvent.click(choices.getAllByRole('button')[item.correctIndex]!)
    expect(choices.getAllByRole('button').every(b => b.hasAttribute('disabled'))).toBe(true)
    const facts = within(screen.getByRole('group', { name: '判断材料の選択肢' }))
    fireEvent.click(facts.getAllByRole('button')[item.observation!.correctIndex]!)
    expect(document.querySelector('.is-correct, .is-wrong, .feedback-sheet')).toBeNull()
    fireEvent.click(screen.getByText('自信あり'))
    if (item !== cases.at(-1)) expect(onAnswer).not.toHaveBeenCalled()
  }
  for (const item of cases) {
    expect(onAnswer).toHaveBeenCalledWith(item.id, { isCorrect: true, observationCorrect: true, confidence: 'sure' })
  }
  expect(new Set(current).size).toBe(1)
  expect(screen.getByLabelText('判断材料の正答3/3')).toBeVisible()
  expect(screen.getByLabelText('正答率100%')).toBeInTheDocument()
  expect(screen.queryByText(/→.*制限がかかる/)).toBeNull()
  expect(screen.queryByText(/今はどの図も/)).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: '根拠と結論を比べる' }))
  expect(screen.getByText(/B艇が後ろ.*→.*制限がかかる/)).toBeVisible()
  expect(screen.getByText(/A艇が後ろ.*→.*制限はかからない/)).toBeVisible()
  expect(screen.getByText(/分からない.*→.*決められない/)).toBeVisible()
})

it('信号の図の読み上げ名には動作や答えを含めない', () => {
  const q = quizQuestions.find(item => item.flagId === 'c-longer')!
  render(<PracticeSession boatClass="420" questions={[q]}
    onAnswer={vi.fn()} onFinish={vi.fn()} onRetry={vi.fn()} />)
  expect(screen.getByRole('img')).toHaveAccessibleName('C旗＋プラスの図')
})
