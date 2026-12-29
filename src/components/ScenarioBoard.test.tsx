import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { ScenarioDiagram } from '../data/content'
import { ScenarioBoard } from './ScenarioBoard'

afterEach(cleanup)

describe('ScenarioBoard', () => {
  it('タックに応じて帆を風下側へ描く', () => {
    const diagram: ScenarioDiagram = {
      windDirection: 'north',
      boats: [
        { id: 'A', label: 'ポート', x: 30, y: 50, heading: 30, tack: 'port' },
        { id: 'B', label: 'スターボード', x: 70, y: 50, heading: -30, tack: 'starboard' },
      ],
    }

    render(<ScenarioBoard boatClass="470" diagram={diagram} />)

    expect(screen.getByTestId('A')).toHaveAttribute('data-model', 'plan-view-dinghy')
    expect(screen.getByTestId('B')).toHaveAttribute('data-model', 'plan-view-dinghy')
    expect(screen.getByTestId('A')).toHaveAttribute('data-boat-class', '470')
    expect(screen.getByTestId('jib-A')).toHaveAttribute('data-sail-side', 'starboard')
    expect(screen.getByTestId('jib-B')).toHaveAttribute('data-sail-side', 'port')
    expect(screen.getByTestId('sail-A')).toHaveAttribute('data-sail-side', 'starboard')
    expect(screen.getByTestId('sail-B')).toHaveAttribute('data-sail-side', 'port')
  })

  it('障害物問題では防波堤と通過できる側を図示する', () => {
    const diagram: ScenarioDiagram = {
      windDirection: 'north',
      obstruction: { x: 82, y: 50, width: 18, height: 72, label: '防波堤' },
      boats: [
        { id: 'A', label: '内側艇', x: 58, y: 58, heading: 0, tack: 'starboard' },
        { id: 'B', label: '外側艇', x: 35, y: 58, heading: 0, tack: 'starboard' },
      ],
    }

    render(<ScenarioBoard boatClass="420" diagram={diagram} />)

    expect(screen.getByRole('img', { name: /防波堤/ })).toBeInTheDocument()
    expect(screen.getByText('防波堤')).toBeInTheDocument()
    expect(screen.getByText('A艇 内側艇').closest('figcaption')).toHaveTextContent('B艇 外側艇')
  })
})

it('同じ現在図でも、ゾーン到達時に戻って内側艇の位置を確かめられる', async () => {
  const { quizQuestions } = await import('../data/content')
  const first = quizQuestions.find(q => q.id === 'zone-early')!
  const late = quizQuestions.find(q => q.id === 'zone-late')!
  expect(first.diagram).toEqual(late.diagram)
  expect(first.choices[first.correctIndex]).not.toEqual(late.choices[late.correctIndex])
  render(<ScenarioBoard boatClass="420" diagram={late.diagram!} earlier={late.earlier} />)
  expect(screen.getByRole('button', { name: /現在/, pressed: true })).toBeVisible()
  expect(screen.getByRole('img').getAttribute('aria-label')).not.toMatch(/船尾より下|A艇が先|B艇が先/)
  fireEvent.click(screen.getByRole('button', { name: /最初の到達/ }))
  expect(screen.getByRole('img', { name: /A艇の船首はB艇の船尾より下/ })).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: /現在/ }))
  expect(await screen.findByRole('img', { name: /A艇.*B艇と横に並ぶ/ })).toBeVisible()
})
