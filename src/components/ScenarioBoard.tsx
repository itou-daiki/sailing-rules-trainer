import { useState } from 'react'
import type { BoatPosition, QuizQuestion, ScenarioDiagram } from '../data/content'
import type { BoatClass } from '../domain/boatClass'
import { PlanViewDinghy } from './PlanViewDinghy'

interface ScenarioBoardProps {
  boatClass: BoatClass
  diagram: ScenarioDiagram
  earlier?: QuizQuestion['earlier']
}

const wind = {
  north: { angle: 0, from: '上' }, east: { angle: 90, from: '右' },
  south: { angle: 180, from: '下' }, west: { angle: 270, from: '左' },
}

function Boat({ boat, boatClass, length, offset }: { boat: BoatPosition; boatClass: BoatClass; length: number; offset: number }) {
  // The badge sits beside the hull, never on the bow used to read the zone.
  return (
    <>
      <PlanViewDinghy
        boatClass={boatClass}
        tack={boat.tack}
        x={boat.x}
        y={boat.y}
        heading={boat.heading}
        scale={length / (boatClass === '420' ? 70 : 74)}
        testId={boat.id}
      />
      <g transform={`translate(${boat.x + offset * (length / 2 + 4)} ${boat.y})`}>
        <circle r="4" className={`scenario-board__boat-badge is-${boat.tack}`} />
        <text y="1.7" textAnchor="middle" className="scenario-board__boat-id">{boat.id}</text>
      </g>
    </>
  )
}

export function ScenarioBoard({ boatClass, diagram: current, earlier }: ScenarioBoardProps) {
  const [showCurrent, setShowCurrent] = useState(earlier?.startAtCurrent ?? false)
  const diagram = !showCurrent && earlier ? earlier.diagram : current
  const { mark, obstruction, path, boats } = diagram
  const direction = wind[diagram.windDirection]
  const length = mark?.zone ? 12 : 20
  const description = (diagram.positionDescription ?? '') + boats.map(boat =>
    boat.id + '艇 ' + boat.label + '、帆は' + (boat.tack === 'port' ? '右舷' : '左舷') + '側',
  ).join('。')
  return (
    <figure className="scenario-board">
      {earlier && <div className="frame-control" role="group" aria-label="艇の位置を比べる">
        <button type="button" aria-pressed={!showCurrent} onClick={() => setShowCurrent(false)}>① {earlier.title}</button>
        <button type="button" aria-pressed={showCurrent} onClick={() => setShowCurrent(true)}>② 現在</button>
      </div>}
      <svg
        role="img"
        aria-label={`問題の艇の位置関係。風は${direction.from}から。${description}${mark?.zone ? '。破線の円は3艇身ゾーン' : ''}${obstruction ? '。' + obstruction.label + 'は通過できない障害物' : ''}`}
        viewBox="0 0 100 100"
      >
        <rect width="100" height="100" className="scenario-board__water" />
        <path transform={`translate(12 12) rotate(${direction.angle})`} d="M0-8V8M0 8-4 2M0 8 4 2" className="scenario-board__wind-arrow" />
        <text x="9" y="27" className="scenario-board__wind-label">風</text>
        {path && <path d={path.d} className="scenario-board__path" />}
        {obstruction && (
          <g className="scenario-board__obstruction">
            <rect
              x={obstruction.x - obstruction.width / 2} y={obstruction.y - obstruction.height / 2}
              width={obstruction.width} height={obstruction.height}
            />
            <text x={obstruction.x} y={obstruction.y} textAnchor="middle"
              transform={obstruction.height > obstruction.width
                ? `rotate(90 ${obstruction.x} ${obstruction.y})` : undefined}>
              {obstruction.label}
            </text>
          </g>
        )}
        {mark && (
          <g transform={`translate(${mark.x} ${mark.y})`}>
            {mark.zone && (
              <>
                <circle r={3 * length} className="scenario-board__zone" />
                <text textAnchor="middle" y="-20" className="scenario-board__zone-label">3艇身ゾーン</text>
              </>
            )}
            <circle r={mark.zone ? 2 : 4} fill="#ed6a2c" stroke="#0b2942" />
          </g>
        )}
        {boats.map(boat => {
          const neighbour = boats.find(other => other.id !== boat.id && Math.abs(other.y - boat.y) < length)
          const offset = boat.x < (neighbour?.x ?? (mark?.zone ? 35 : 50)) ? -1 : 1
          return <Boat key={boat.id} boat={boat} boatClass={boatClass} length={length} offset={offset} />
        })}
      </svg>
      <figcaption aria-live="polite">
        <div className="scenario-board__key">
          {boats.map(boat => <strong key={boat.id} className={'is-' + boat.tack}>{boat.id}艇 {boat.label}</strong>)}
        </div>
        <span>{boatClass}モデル ／ 風は{direction.from}から</span>
        {mark?.zone && <span>破線はマークに近い艇の3艇身。艇体の一部が入る時を見る。</span>}
        {boats.some(boat => boat.tack === 'port') && <span>赤枠 ／ この図では帆が右舷側</span>}
        {boats.some(boat => boat.tack === 'starboard') && <span>青枠 ／ この図では帆が左舷側</span>}
      </figcaption>
    </figure>
  )
}
