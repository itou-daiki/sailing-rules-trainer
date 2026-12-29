import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import App from './App'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  window.history.replaceState(null, '', '#/')
})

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
    expect(screen.getByRole('status')).toHaveTextContent('端末に保存できません')
    expect(screen.getByText('見るポイント')).toBeVisible()
    expect(choices.getAllByRole('button')[0]).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: i === 6 ? '結果を見る' : '次の問題へ' }))
  }
  fireEvent.click(screen.getByRole('button', { name: '同じ6問を解き直す' }))
  expect(screen.queryByLabelText('1問目、全6問')).toBeInTheDocument()
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(first)
  expect(screen.queryByText('見るポイント')).toBeNull()
  expect(screen.queryByRole('button', { pressed: true })).toBeNull()
})

it('時系列で5問を解き、推測した1問を同じ場面からやり直せる', async () => {
  vi.stubGlobal('scrollTo', vi.fn())
  render(<App />)
  fireEvent.click(screen.getByRole('button', { name: /スタート信号を練習/ }))
  await screen.findByLabelText('1問目、全5問')
  for (const [index, text] of [/クラス旗が揚がり/, /予告から1分/, /クラス旗だけ/, /音がありません/, /ライン付近/].entries()) {
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(text)
    fireEvent.click(within(screen.getByRole('group', { name: '選択肢' })).getAllByRole('button')[0]!)
    fireEvent.click(screen.getByText('推測'))
    fireEvent.click(screen.getByText(index === 4 ? '結果を見る' : '次の問題へ'))
  }
  fireEvent.click(screen.getByText(/第4問/))
  fireEvent.click(within(screen.getByText(/第4問/).parentElement!).getByText('この1問を解き直す'))
  expect(screen.getByLabelText('1問目、全1問')).toBeVisible()
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/音がありません/)
  expect(screen.queryByText('結果を見る')).toBeNull()
  expect(screen.queryByRole('button', { pressed: true })).toBeNull()
})
