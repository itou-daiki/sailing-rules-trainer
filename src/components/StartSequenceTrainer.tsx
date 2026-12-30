import { useRef, useState } from 'react'
import { FlagArtwork } from './FlagArtwork'
import type { Preparation } from '../data/decisionCases'
import { SoundExample } from './SoundExample'

const sequenceSteps = [
  { time: '5:00', signal: '予告' },
  { time: '4:00', signal: '準備' },
  { time: '1:00', signal: '1分' },
  { time: '0:00', signal: 'スタート' },
]

const preparations = [
  { id: 'p', name: 'P旗', action: '信号時に艇体がラインを越えないように位置を調整。' },
  { id: 'i', name: 'I旗', action: 'ラインか延長線のコース側に艇体が出たら、延長線を横切り艇体全部を戻す。' },
  { id: 'z', name: 'Z旗', action: '三角形に艇体が入って識別されると、原則20%の得点ペナルティー。' },
  { id: 'zi', name: 'Z旗とI旗', action: '三角形への進入と、ライン・延長線を越えた後の戻り方を両方確認。' },
  { id: 'u', name: 'U旗', action: '三角形に艇体が入って識別されると失格。再スタート・再レースには持ち越さない。' },
  { id: 'black', name: '黒旗', action: '三角形に艇体が入って識別されると原則失格。ゼネラル・リコールでも同じレースに再出走できない。' },
] as const

export function StartSequenceTrainer({ onPractice }: { onPractice: (prep: Preparation) => void }) {
  const [activeIndex, setActiveIndex] = useState(0)
  const [prep, setPrep] = useState<(typeof preparations)[number]>(preparations[0])
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const flags = prep.id === 'zi' ? ['z', 'i'] as const : [prep.id]
  const changes = ['クラス旗を揚げる', prep.name + 'を揚げる', prep.name + 'を降ろす', 'クラス旗を降ろす']
  const actions = [
    '自分のクラスの旗か、帆走指示書と照らし合わせる。ここを5分前として計時。',
    'クラス旗は揚がったまま。準備信号を見て、最後の1分の動きを決める。',
    'クラス旗だけが残る。ここから最後の1分。' + prep.action,
    '音がなくてもクラス旗の降下が基準。正しくラインを切り、リコールの有無を見る。',
  ]
  return (
    <section className="start-sequence" aria-labelledby="sequence-title">
      <div className="start-sequence__heading">
        <div>
          <p className="eyebrow">スタート信号&emsp;規則26・30</p>
          <h2 id="sequence-title">準備旗を選んで、合図を追う</h2>
        </div>
      </div>
      <div className="prep-picker" role="group" aria-label="準備信号">
        {preparations.map(item => (
          <button key={item.id} type="button" aria-pressed={prep.id === item.id}
            aria-label={item.name} onClick={() => setPrep(item)}>
            <span className="prep-symbols" aria-hidden="true">
              {item.id === 'zi' ? <>
                <FlagArtwork compact kind="z" label="Z旗" />
                <FlagArtwork compact kind="i" label="I旗" />
              </> : <FlagArtwork compact kind={item.id} label={item.name} />}
            </span>
            <span>{item.id === 'zi' ? 'Z＋I' : item.name}</span>
          </button>
        ))}
      </div>
      <div className="sequence-board">
        <div className="sequence-track" role="tablist" aria-label="スタート信号の時系列">
          {sequenceSteps.map((step, index) => (
            <button
              type="button" role="tab" key={step.time} id={'start-' + index}
              ref={node => { tabs.current[index] = node }}
              aria-controls="signal-panel" aria-selected={activeIndex === index}
              tabIndex={activeIndex === index ? 0 : -1}
              className={activeIndex === index ? 'is-active' : ''}
              onClick={() => setActiveIndex(index)}
              onKeyDown={event => {
                const count = sequenceSteps.length
                const next = ({ Home: 0, End: count - 1, ArrowRight: (index + 1) % count,
                  ArrowLeft: (index + count - 1) % count } as Record<string, number>)[event.key]
                if (next === undefined) return
                event.preventDefault()
                setActiveIndex(next)
                tabs.current[next]?.focus()
              }}
            >
              <strong>{step.time}</strong>
              <span>{step.signal}</span>
            </button>
          ))}
        </div>
        <div className="sequence-brief" id="signal-panel" role="tabpanel" aria-labelledby={'start-' + activeIndex} aria-live="polite">
          <div className="flying-flags">
            <span>掲揚中</span>
            {activeIndex === 3 ? <b>なし</b> : <b className="class-flag">クラス旗</b>}
            {activeIndex === 1 && flags.map(id => (
              <FlagArtwork compact key={id} kind={id} label={id === 'black' ? '黒旗' : id.toUpperCase() + '旗'} />
            ))}
          </div>
          <div>
            <p>{changes[activeIndex]}</p>
            <strong>{actions[activeIndex]}</strong>
            <SoundExample key={activeIndex} sound={activeIndex === 2 ? '長音1声' : '1声'} />
          </div>
        </div>
      </div>
      <div className="sequence-foot">
        <small>時刻は目で見る信号が基準。予告の時刻はレース公示・帆走指示書で確認。
          {['z', 'zi', 'u', 'black'].includes(prep.id) && '三角形の頂点はライン両端と第1マーク。'}
        </small>
        <button type="button" className="button button--line" onClick={() => onPractice(prep.id)}>スタート信号を練習（{prep.name}）</button>
      </div>
    </section>
  )
}
