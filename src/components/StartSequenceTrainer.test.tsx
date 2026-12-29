import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { StartSequenceTrainer } from './StartSequenceTrainer'

afterEach(cleanup)

it('ZとIを同時に使う例で、掲揚中の旗と降下時の音を区別する', () => {
  render(<StartSequenceTrainer onPractice={vi.fn()} />)
  const track = screen.getByRole('tab', { name: /5:00/ })
  expect(screen.getByRole('tabpanel')).toHaveTextContent('クラス旗を揚げる')
  fireEvent.change(screen.getByLabelText('準備信号'), { target: { value: 'zi' } })
  fireEvent.keyDown(track, { key: 'ArrowRight' })
  expect(screen.getByRole('tabpanel')).toHaveTextContent('Z旗とI旗を揚げる')
  expect(screen.getByRole('img', { name: 'Z旗の図' })).toBeVisible()
  expect(screen.getByRole('img', { name: 'I旗の図' })).toBeVisible()
  fireEvent.click(screen.getByRole('tab', { name: /1:00/ }))
  expect(screen.getByRole('tabpanel')).toHaveTextContent('Z旗とI旗を降ろす')
  expect(screen.getByRole('tabpanel')).toHaveTextContent('長音1声')
  expect(screen.queryByRole('img', { name: 'I旗の図' })).toBeNull()
  fireEvent.keyDown(screen.getByRole('tab', { name: /1:00/ }), { key: 'End' })
  expect(screen.getByRole('tabpanel')).toHaveTextContent('クラス旗を降ろす')
  expect(screen.getByRole('tabpanel')).toHaveTextContent('音がなくても')
})
