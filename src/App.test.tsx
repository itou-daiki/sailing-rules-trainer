import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import App from './App'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  window.history.replaceState(null, '', '#/')
})

function expectSharedLayout() {
  const logo = screen.getByAltText('Dit-Lab.')
  const header = logo.closest('header')!
  expect(header).toHaveClass('site-header')
  const footer = screen.getByRole('contentinfo')
  expect(logo.getAttribute('src')).toMatch(/\/dit-lab\.svg$/)
  expect(logo.closest('a')).toHaveAttribute('href', 'https://dit-lab.jp/')
  expect(document.querySelectorAll('[data-dit-logo]')).toHaveLength(1)
  expect(document.querySelectorAll('[data-dit-theme-toggle]')).toHaveLength(1)
  expect(within(header).getByRole('button', { name: 'ダークモード' })).toHaveAttribute('aria-pressed')
  const credit = 'Created by Dit-Lab,(Daiki ITO)'
  expect(screen.getAllByText(credit)).toHaveLength(2)
  for (const area of [header, footer]) {
    const link = within(area).getByRole('link', { name: credit })
    expect(link).toHaveAttribute('href', 'https://dit-lab.jp/profile/')
    expect(link).toHaveAttribute('data-dit-credit', area.localName)
  }
}

it('部活チャレンジの解説を読み、同じ6問を未回答の状態から解き直せる', async () => {
  vi.stubGlobal('scrollTo', vi.fn())
  // The browser can deny access even before a storage method is called.
  vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => { throw new DOMException('Denied') })
  window.history.replaceState(null, '', '#/team?code=SG-ABC234')
  render(<App />)
  fireEvent.click(screen.getByRole('button', { name: /一人で回答を始める/ }))
  await screen.findByLabelText('1問目、全6問')
  const first = screen.getByRole('heading', { level: 1 }).textContent
  for (let i = 1; i <= 6; i++) {
    const choices = within(screen.getByRole('group', { name: '選択肢' }))
    fireEvent.click(choices.getAllByRole('button')[0]!)
    const confidence = within(screen.getByRole('group', { name: /自信がありますか/ }))
    fireEvent.click(confidence.getAllByRole('button')[0]!)
    expect(screen.queryByText('見るポイント')).toBeNull()
    if (i < 6) expect(screen.getByLabelText((i + 1) + '問目、全6問')).toBeVisible()
  }
  expect(screen.getByRole('status')).toHaveTextContent('端末に保存できません')
  fireEvent.click(screen.getByText(/第1問/))
  expect(within(screen.getByText(/第1問/).parentElement!).getByText(/あなたの答え/)).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: '同じ6問を解き直す' }))
  expect(screen.queryByLabelText('1問目、全6問')).toBeInTheDocument()
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(first)
  expect(screen.queryByText('見るポイント')).toBeNull()
  expect(screen.queryByRole('button', { pressed: true })).toBeNull()
})

it('時系列で5問を解き、推測した1問を同じ場面からやり直せる', async () => {
  vi.stubGlobal('scrollTo', vi.fn())
  render(<App />)
  expectSharedLayout()
  fireEvent.click(screen.getByRole('button', { name: /スタート信号を練習/ }))
  await screen.findByLabelText('1問目、全5問')
  expectSharedLayout()
  for (const [index, text] of [/クラス旗が揚がり/, /予告から1分/, /クラス旗だけ/, /音がありません/, /ライン付近/].entries()) {
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(text)
    fireEvent.click(within(screen.getByRole('group', { name: '選択肢' })).getAllByRole('button')[0]!)
    fireEvent.click(screen.getByText('推測'))
    if (index === 0) expectSharedLayout()
    fireEvent.click(screen.getByText(index === 4 ? '結果を見る' : '次の問題へ'))
  }
  expect(document.querySelector('.answer-review details[open]')).toBeNull()
  expectSharedLayout()
  fireEvent.click(screen.getByRole('button', { name: '第4問を解き直す' }))
  expectSharedLayout()
  expect(screen.getByLabelText('1問目、全1問')).toBeVisible()
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/音がありません/)
  expect(screen.queryByText('結果を見る')).toBeNull()
  expect(screen.queryByRole('button', { pressed: true })).toBeNull()
})

const chooseFirst = (name: string) =>
  fireEvent.click(within(screen.getByRole('group', { name })).getAllByRole('button')[0]!)

it('黒旗の時系列から同じ準備旗の5問へ進む', async () => {
  vi.stubGlobal('scrollTo', vi.fn())
  render(<App />)
  fireEvent.click(screen.getByRole('button', { name: '黒旗' }))
  fireEvent.click(screen.getByRole('button', { name: /スタート信号を練習/ }))
  await screen.findByLabelText('1問目、全5問')
  chooseFirst('選択肢')
  fireEvent.click(screen.getByText('自信あり'))
  fireEvent.click(screen.getByText('次の問題へ'))
  expect(screen.getByRole('img', { name: '黒旗の図' })).toBeVisible()
})

it('絞り込んだ安全信号だけを練習し、閉じると同じ一覧に戻る', async () => {
  vi.stubGlobal('scrollTo', vi.fn())
  window.history.replaceState(null, '', '#/signals')
  render(<App />)
  fireEvent.click(screen.getByRole('button', { name: /安全/ }))
  fireEvent.click(document.querySelector('.page-section .button--ink')!)
  await screen.findByLabelText(/1問目、全/)
  expect(screen.getByLabelText('1問目、全2問')).toBeVisible()
  expect(screen.getByRole('img', { name: /[YV]旗の図/ })).toBeVisible()
  fireEvent.click(screen.getByText('練習を閉じる'))
  const stage = await screen.findByRole('button', { name: /安全/, pressed: true })
  expect(stage).toBeVisible()
  expect(stage).toHaveFocus()
})

it('部活の判定を途中で開き直しても問題・順序・得点を守り、記録から次の答えが漏れない', async () => {
  vi.stubGlobal('scrollTo', vi.fn())
  const data = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
  })
  window.history.replaceState(null, '', '#/team?code=MR-J7GV45')
  const view = render(<App />)
  fireEvent.click(screen.getByText('一人で回答を始める'))
  await screen.findByLabelText('1問目、全6問')
  expect(screen.queryByText('見る')).toBeNull()
  chooseFirst('選択肢')
  chooseFirst('判断材料の選択肢')
  expect(document.querySelector('.is-correct,.is-wrong')).toBeNull()
  fireEvent.click(screen.getByText('推測'))
  const order = screen.getByRole('group', { name: '選択肢' }).textContent
  expect(window.localStorage.getItem('sailing-trainer:progress:v2')).toBeNull()
  view.unmount()
  render(<App />)
  expect(screen.getByLabelText('2問目、全6問')).toBeVisible()
  expect(screen.getByRole('group', { name: '選択肢' })).toHaveTextContent(order!)
  for (let i = 1; i < 6; i++) {
    chooseFirst('選択肢')
    chooseFirst('判断材料の選択肢')
    fireEvent.click(screen.getByText('推測'))
  }
  expect(screen.getByText('一人で考える時間は、ここまで')).toBeVisible()
  const { answers } = JSON.parse(window.localStorage.getItem('sailing-trainer:progress:v2')!)
  expect(Object.keys(answers)).toHaveLength(6)
  expect(Object.values(answers).every(a => (a as { attempts: number }).attempts === 1)).toBe(true)
})

it('現在図に切り替えて再読込しても判断時の図が残り、振り返りで同じ図が開く', async () => {
  vi.stubGlobal('scrollTo', vi.fn())
  const view = render(<App />)
  fireEvent.click(screen.getByRole('button', { name: /追い越しと回航を図で比べる/ }))
  fireEvent.click(await screen.findByRole('button', { name: /② 現在/ }))
  const image = screen.getByRole('img', { name: /問題の艇の位置関係/ }).getAttribute('aria-label')
  view.unmount()
  render(<App />)
  expect(screen.getByRole('button', { name: /② 現在/ })).toHaveAttribute('aria-pressed', 'true')
  for (let i = 0; i < 5; i++) {
    chooseFirst('選択肢')
    chooseFirst('判断材料の選択肢')
    expect(document.querySelector('.is-correct,.is-wrong')).toBeNull()
    fireEvent.click(screen.getByText('推測'))
  }
  const first = document.querySelector('.answer-review details')!
  fireEvent.click(first.querySelector('summary')!)
  expect(first.querySelector('svg[role=img]')).toHaveAttribute('aria-label', image)
  expect(first.querySelector('button[aria-pressed=true]')).toHaveTextContent('現在')
})

it('部活のセット解除後は古いリンクを残さず開き直しても入力できる', async () => {
  vi.stubGlobal('scrollTo', vi.fn())
  window.history.replaceState(null, '', '#/team?code=MR-J7GV45')
  const view = render(<App />)
  fireEvent.click(screen.getByText('別のセットを作る・入る'))
  expect(window.location.hash).toBe('#/team')
  view.unmount()
  render(<App />)
  expect(screen.getByRole('textbox')).toHaveValue('')
})


it('結果の比較は明示的に開き、応用の再読込後も開いていた問題に戻る', async () => {
  vi.stubGlobal('scrollTo', vi.fn())
  const view = render(<App />)
  fireEvent.click(screen.getByText(/追い越しと回航を図で比べる/))
  await screen.findByLabelText('1問目、全5問')
  for (let n = 0; n < 5; n++) {
    if (n === 1) fireEvent.click(screen.getByRole('button', { name: /② 現在/ }))
    chooseFirst('選択肢')
    chooseFirst('判断材料の選択肢')
    fireEvent.click(screen.getByText('自信あり'))
  }
  const source = () => document.querySelectorAll<HTMLDetailsElement>('.answer-review details')[1]!
  const compare = screen.getByRole('button', { name: '根拠と結論を比べる' })
  expect(document.querySelectorAll('.history-answer')).toHaveLength(0)
  fireEvent.click(compare)
  expect(document.querySelectorAll('.history-answer')).toHaveLength(5)
  fireEvent.click(compare)
  expect(document.querySelectorAll('.history-answer')).toHaveLength(0)
  fireEvent.click(source().querySelector('summary')!)
  fireEvent.click(within(source()).getByRole('button', { name: /同じ現在図で比べる/ }))
  chooseFirst('選択肢')
  view.unmount()
  render(<App />)
  expect(screen.queryByRole('button', { name: '根拠と結論を比べる' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: '元の結果に戻る' }))
  await waitFor(() => expect(source().querySelector('summary')).toHaveFocus())
  expect(source().open).toBe(true)
  expect(within(source()).getByRole('button', { name: /現在/, pressed: true })).toBeVisible()
  expect(document.querySelectorAll('.answer-review details[open]')).toHaveLength(1)
})
