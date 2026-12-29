import { useEffect, useRef, useState } from 'react'

type Sound = '1声' | '2声' | '3声' | '長音1声' | '反復'

// Short local cues for counting sounds, never a race timer.
export function SoundExample({ sound }: { sound: Sound }) {
  const context = useRef<AudioContext | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => () => { void context.current?.close() }, [])

  const play = async () => {
    try {
      await context.current?.close()
      const audio = new AudioContext()
      context.current = audio
      await audio.resume()
      const count = sound === '反復' ? 5 : sound === '長音1声' ? 1 : Number(sound[0])
      const duration = sound === '長音1声' ? 1.2 : 0.24
      for (let i = 0; i < count; i++) {
        const tone = audio.createOscillator()
        const gain = audio.createGain()
        const start = audio.currentTime + i * 0.44
        tone.frequency.value = 430
        gain.gain.setValueAtTime(0, start)
        gain.gain.linearRampToValueAtTime(0.1, start + 0.02)
        gain.gain.setValueAtTime(0.1, start + duration - 0.03)
        gain.gain.linearRampToValueAtTime(0, start + duration)
        tone.connect(gain).connect(audio.destination)
        tone.start(start)
        tone.stop(start + duration)
        if (i === count - 1) tone.onended = () => {
          if (context.current === audio) {
            context.current = null
            void audio.close()
          }
        }
      }
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }
  return <>
    <button className="cue-button" type="button" onClick={play}>▶ 音の例を聞く（{sound}）</button>
    {failed && <small role="status">再生できません。音の種類は「{sound}」です。</small>}
  </>
}

const cues: Record<string, Sound> = {
  ap: '2声', 'ap-h': '2声', 'ap-a': '2声', 'ap-numeral': '2声',
  n: '3声', 'n-h': '3声', 'n-a': '3声', x: '1声', 'first-sub': '2声', s: '2声',
  p: '1声', i: '1声', z: '1声', u: '1声', black: '1声',
  c: '反復', 'c-starboard': '反復', 'c-port': '反復', 'c-longer': '反復', 'c-shorter': '反復',
  m: '反復', l: '1声', y: '1声', v: '長音1声',
}

export function FlagSound({ id }: { id: string }) {
  const sound = cues[id]
  if (!sound) return id === 'orange' || id === 'blue' ? <p>音響なし</p> : null
  return <div className="flag-cue">
    掲揚 <SoundExample sound={sound} />
    {['ap', 'ap-numeral', 'n', 'first-sub'].includes(id) && ' 降下時は1声'}
    {['p', 'i', 'z', 'u', 'black'].includes(id) && ' 降下時は長音1声'}
  </div>
}
