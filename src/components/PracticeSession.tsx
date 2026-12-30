import { TrainingIcon } from './TrainingIcon'
import { FlagSound } from './SoundExample'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { QuizQuestion, SkillId } from '../data/content'
import { getSignal, RULESET } from '../data/content'
import { loadCheckpoint, loadRepeat, updateEntry, type Repeat, type Selection } from '../domain/practiceHistory'
import { compareWith, questionsById } from '../domain/practicePairs'
import { arrangeChoices, type Confidence } from '../domain/learningEngine'
import type { BoatClass } from '../domain/boatClass'
import { FlagArtwork } from './FlagArtwork'
import { ScenarioBoard } from './ScenarioBoard'

interface PracticeSessionProps {
  boatClass: BoatClass
  questions: QuizQuestion[]
  sessionLabel?: string
  remember?: boolean
  returnLabel?: string
  diagnostic?: boolean
  shared?: boolean
  shareUrl?: string
  reasoningOrder?: 'observe-first' | 'decide-first'
  onAnswer: (
    questionId: string,
    result: { isCorrect: boolean; confidence: Confidence; observationCorrect?: boolean },
  ) => void
  onComplete?: (correct: number, total: number, missedSkills: SkillId[]) => void
  onFinish: () => void
  retryLabel?: string
  onRetry: () => void
}

function QuestionFlag({ question }: { question: QuizQuestion }) {
  if (question.events) return <ol className="race-events" aria-label="本部艇の記録">
    {question.events.map(event => <li key={event.time}>
      <time>{event.time}</time>
      {event.flag && <FlagArtwork compact kind={event.flag} label={event.flag.toUpperCase() + '旗'} />}
      <span>{event.text}</span>
    </li>)}
  </ol>
  if (question.id === 'prep-zi') return <div className="prep-pair">
    <FlagArtwork kind="z" label="Z旗" /><FlagArtwork kind="i" label="I旗" />
  </div>
  const signal = question.flagId ? getSignal(question.flagId) : undefined
  if (!signal) return null
  const numeral = question.id === 'q-ap-numeral-delay' ? 3 : undefined
  return <FlagArtwork kind={signal.artwork} numeral={numeral}
    label={numeral ? '回答旗と数字旗' + numeral : signal.name.split('（')[0]!} />
}

const confidenceOptions: Array<{ id: Confidence; label: string; note: string }> = [
  { id: 'sure', label: '自信あり', note: '理由も説明できる' },
  { id: 'unsure', label: 'たぶん', note: '少し迷った' },
  { id: 'guess', label: '推測', note: '根拠はまだない' },
]

type Review = (items: QuizQuestion[], title: string, sourceId?: string) => void
type Retry = Pick<Repeat, 'key' | 'title' | 'source'> & { items: QuizQuestion[] }

function resultRow(id: string) {
  return document.getElementById('review-' + id) as HTMLDetailsElement | null
}

// Save the starting row, including whether its explanation was intentionally opened.
export function PracticeSession(props: PracticeSessionProps) {
  const [retry, setRetry] = useState<Retry | null>(() => props.remember ? loadRepeat() : null)
  const review: Review = (items, title, sourceId) => {
    const source = sourceId
      ? { id: sourceId, open: resultRow(sourceId)?.open ?? false }
      : retry?.source
    const key = (retry?.key ?? 0) + 1
    const seed = props.shareUrl && items.every(q => q.comparison)
      ? props.shareUrl + ':' + key : String(Date.now())
    const ids = items.map(item => item.id)
    if (props.remember) updateEntry({ repeat: { ids, seed, title, key, source }, review: null })
    setRetry({ items: arrangeChoices(props.remember ? questionsById(ids) : items, seed), title, key, source })
  }
  const back = () => {
    if (props.remember) updateEntry({ repeat: null, review: null })
    setRetry(null)
    requestAnimationFrame(() => {
      const source = retry?.source
      const row = source && resultRow(source.id)
      if (row && source) row.open = source.open
      const target = row?.querySelector('summary') ?? document.querySelector<HTMLElement>('.retry-missed')
        ?? document.getElementById('result-title')
      target?.focus({ preventScroll: true })
      target?.scrollIntoView?.({ block: row?.open ? 'start' : 'center', behavior: 'instant' })
    })
  }
  return <>
    <div hidden={!!retry}><Round {...props} onReview={review} /></div>
    {retry && <Round key={retry.key} remember={props.remember} boatClass={props.boatClass} questions={retry.items}
      sessionLabel={retry.title} reasoningOrder="decide-first"
      onAnswer={props.onAnswer} onFinish={back} retryLabel="もう一度解く"
      onRetry={() => review(retry.items, retry.title)} />}
  </>
}

function Round({
  boatClass,
  questions,
  sessionLabel = '今日の5問',
  diagnostic = false,
  shared = false,
  shareUrl,
  reasoningOrder = 'observe-first',
  onAnswer,
  onComplete,
  onFinish,
  onRetry,
  retryLabel,
  remember,
  returnLabel,
  onReview,
}: PracticeSessionProps & { onReview?: Review }) {
  const review = !onReview
  const [saved] = useState(() => remember ? loadCheckpoint(questions, review) : undefined)
  const [questionIndex, setQuestionIndex] = useState(saved?.index ?? 0)
  const [currentFrame, setCurrentFrame] = useState<boolean | undefined>(saved?.currentFrame)
  const [selectedIndex, setSelectedIndex] = useState<number | null>(saved?.selected ?? null)
  const [confidence, setConfidence] = useState<Confidence | null>(saved?.answers[questionIndex]?.certainty ?? null)
  const [observationIndex, setObservationIndex] = useState<number | null>(saved?.observed ?? null)
  const [answers, setAnswers] = useState<(Selection & { item: QuizQuestion })[]>(() =>
    saved?.answers.map((a, index) => ({ ...a, item: questions[index]! })) ?? [])
  const correctCount = answers.filter(({ item, choice }) => choice === item.correctIndex).length
  const observationCorrectCount = answers.filter(({ item, observed }) =>
    item.observation && observed === item.observation.correctIndex,
  ).length
  const [finished, setFinished] = useState(saved?.finished ?? false)
  useLayoutEffect(() => {
    if (!remember) return
    const snapshot = {
      answers: answers.map(({ choice, observed, certainty, currentFrame }) => ({ choice, observed, certainty, currentFrame })),
      currentFrame, index: questionIndex, selected: selectedIndex, observed: observationIndex, finished,
    }
    updateEntry(review ? { review: snapshot } : { round: snapshot })
  }, [remember, review, answers, finished, questionIndex, selectedIndex, observationIndex, currentFrame])
  const [showSolutions, setShowSolutions] = useState(false)
  const [shareStatus, setShareStatus] = useState('')
  const [manualResult, setManualResult] = useState('')

  const heading = useRef<HTMLHeadingElement>(null)
  const feedback = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const target = confidence && !finished ? feedback.current : heading.current
    target?.focus({ preventScroll: true })
    const showFeedback = confidence && !finished && window.matchMedia?.('(max-width: 810px)').matches
    const start = showFeedback ? heading.current : document.querySelector('.site-header')
    start?.scrollIntoView?.({ block: 'start', behavior: 'instant' })
  }, [questionIndex, confidence, finished])

  const question = questions[questionIndex]
  const observationTotal = questions.filter((item) => item.observation).length
  const compareHistories = questions.length > 1 && questions.every(item => item.comparison === 'proper-course')
  const compareSignals = questions.length > 1 && questions.every(q => q.comparison === 'restart')
  const compareBoats = ['pass-', 'zone-'].some(prefix =>
    questions.filter(q => q.id.startsWith(prefix)).length > 1)
  const independentMode = shared || diagnostic || reasoningOrder === 'decide-first'
    || compareBoats || compareHistories || compareSignals
  const intermediate = reasoningOrder === 'decide-first' && !retryLabel && !shared && !diagnostic
  const deferred = questions.length > 1 && independentMode
  if (!question) {
    return (
      <section className="empty-state">
        <h1>問題を準備できませんでした</h1>
        <button type="button" className="button button--ink" onClick={onFinish}>
          ホームへ戻る
        </button>
      </section>
    )
  }

  const shareResult = async () => {
    setManualResult('')
    const observationText = observationTotal > 0
      ? `／${independentMode ? '根拠' : '見る力'} ${observationCorrectCount}/${observationTotal}`
      : ''
    const resultText = `セーリング・ルール練習帳｜${sessionLabel} ${correctCount}/${questions.length}問正解${observationText}`
    const url = shareUrl ?? window.location.href.split('#')[0]
    try {
      if (navigator.share) {
        await navigator.share({ title: 'セーリング・ルール練習帳', text: resultText, url })
        setShareStatus('共有しました')
      } else {
        await navigator.clipboard.writeText(`${resultText}\n${url}`)
        setShareStatus('結果とURLをコピーしました')
      }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        setShareStatus('共有を取り消しました。')
      } else {
        setShareStatus('自動で共有できません。下の結果を選択してコピーできます。')
        setManualResult(`${resultText}\n${url}`)
      }
    }
  }

  const needsReview = ({ item, choice, observed, certainty }: typeof answers[number]) =>
    choice !== item.correctIndex || (item.observation && observed !== item.observation.correctIndex) || certainty === 'guess'

  if (finished) {
    const canCompare = compareHistories || compareSignals || compareBoats
    const revisit = answers.filter(needsReview).map(answer => answer.item)
    const percentage = Math.round((correctCount / questions.length) * 100)
    const independentTarget = Math.ceil(questions.length * 0.8)
    const intermediateReached =
      intermediate &&
      correctCount >= independentTarget &&
      observationCorrectCount >= Math.ceil(observationTotal * 0.8)
    return (
      <section className="session-result" aria-labelledby={onReview ? 'result-title' : 'repeat-title'}>
        <p className="eyebrow">
          {diagnostic
            ? 'DECK CHECK COMPLETE'
            : shared
              ? 'CLUB CHALLENGE COMPLETE'
              : intermediate
                ? 'INDEPENDENT CASE COMPLETE'
                : 'SESSION COMPLETE'}
        </p>
        <h1 ref={heading} tabIndex={-1} id={onReview ? 'result-title' : 'repeat-title'}>
          {diagnostic
            ? '現在地を確認しました'
            : shared
              ? '一人で考える時間は、ここまで'
              : intermediate
                ? '中級ケースの結果'
                : retryLabel ? sessionLabel + 'の結果' : '今日の練習、おつかれさま'}
        </h1>
        <div className="scoreline">
          <div className="result-score">
            <strong>{correctCount}</strong>
            <span>/ {questions.length} 問正解</span>
          </div>
          <div className="result-bar" aria-label={`正答率${percentage}%`}>
            <span style={{ width: `${percentage}%` }} />
          </div>
          {observationTotal > 0 ? (
            <div className="result-observation" aria-label={`判断材料の正答${observationCorrectCount}/${observationTotal}`}>
              <span>{independentMode ? '根拠' : '見る力'}</span>
              <strong>{observationCorrectCount} / {observationTotal}</strong>
              <p>
                {independentMode
                  ? '先に結論を決めた後、その判断を支える材料を選べた数'
                  : 'タック・重なり・動作の変化を、答える前に見抜けた数'}
              </p>
            </div>
          ) : null}
        </div>
        <p>
          {shared
            ? '点数を比べる前に、答えが分かれた問題を1つ選んでください。'
            : diagnostic
            ? '結果に合わせて、最初に取り組むコースを選びました。'
            : intermediate && observationTotal === 5 && questions.length === 5
              ? intermediateReached
                ? answers.some(a => a.certainty === 'guess')
                  ? '結論と根拠はともに4/5以上。推測した問題を、理由を説明しながら解き直しましょう。'
                  : '結論と根拠がともに4/5以上です。規則判断の中級目標を達成しました。'
                : correctCount < independentTarget
                  ? 'まず結論が分かれたケースを、基本コースの図と見比べてください。目標は結論4/5・根拠4/5です。'
                  : '結論は届いています。次は、タック・重なり・ゾーンのどれを根拠にしたかを言葉にしてください。目標は結論4/5・根拠4/5です。'
            : revisit.length > 0 && percentage === 100 && observationCorrectCount === observationTotal
              ? '結論は全問正解。推測した場面で、判断の決め手をもう一度確かめましょう。'
            : observationTotal > 0 && observationCorrectCount < observationTotal
              ? '見落とした判断材料を記録し、次回の問題順へ反映しました。'
            : percentage === 100
              ? '全問正解です。次は、理由を言葉にしてから答えてみましょう。'
              : '間違いと確信度を記録し、次回の問題順を調整しました。'}
        </p>
        {shared ? (
          <aside className="team-debrief" aria-labelledby="team-debrief-title">
            <span>AFTER QUIZ / 3 MIN</span>
            <h2 id="team-debrief-title">答えが分かれた1問を話す</h2>
            <ol>
              <li><strong>見る</strong><small>最初に図のどこを見た？</small></li>
              <li><strong>説明</strong><small>その材料から、なぜその答え？</small></li>
              <li><strong>行動</strong><small>艇上では、いつ何をする？</small></li>
            </ol>
            <p>順位は作りません。違う考えを見つけることが、この練習の成果です。</p>
          </aside>
        ) : null}
        <section className="answer-review" aria-label="問題ごとの振り返り">
          <h2>{compareHistories ? '答え合わせ｜重なる前と今' : compareSignals ? '答え合わせ｜降下から1分後' : '答えと理由を見直す'}</h2>
          <div className="review-tools">
            {onReview && revisit.length > 0 && <button type="button" className="button button--ink retry-missed"
              onClick={() => onReview(revisit, '誤答・推測の復習')}>
              間違い・推測を解き直す（{revisit.length}問）
            </button>}
            {canCompare && <button type="button" className="button button--line compare-solutions"
              aria-expanded={showSolutions} onClick={() => setShowSolutions(visible => !visible)}>
              {showSolutions ? '根拠と結論を隠す' : '根拠と結論を比べる'}
            </button>}
          </div>
          {showSolutions && compareHistories && <p>今はどの図も、風上のA艇が避けます。風下のB艇にかかる制限は、重なる前の位置で判断します。</p>}
          {answers.map(({ item, choice, observed, certainty, currentFrame }, index) => {
            const evidence = item.observation
            const related = onReview ? compareWith(item) : []
            const label = confidenceOptions.find(option => option.id === certainty)?.label
            return (
              <div className="review-row" key={item.id}>
                <details id={onReview ? 'review-' + item.id : undefined}>
                  <summary>
                    第{index + 1}問
                    <span className="review-status">
                      <span className={choice === item.correctIndex ? '' : 'needs-review'}>
                        {choice === item.correctIndex ? '結論は正解' : '結論を復習'}
                      </span>
                      {evidence && <span className={observed === evidence.correctIndex ? '' : 'needs-review'}>
                        {observed === evidence.correctIndex ? '判断材料は正解' : '判断材料を復習'}
                      </span>}
                      {certainty === 'guess' && <span>（推測）</span>}
                    </span>
                    {related[0]?.comparison === 'restart' && <span className="related-label">
                      {related[0].events?.[0]?.flag === 'ap' ? '延期後' : '中止後'}の1分を比べる
                    </span>}
                    {showSolutions && evidence && <span className="history-answer">
                      {evidence.choices[evidence.correctIndex]} → {item.choices[item.correctIndex]}
                    </span>}
                  </summary>
                  <div className="review-scene">
                    <strong>{item.prompt}</strong>
                    {(item.diagram || item.flagId || item.events) && <div className="review-scene__picture">
                      <QuestionFlag question={item} />
                      {item.flagId && <FlagSound id={item.flagId} />}
                      {item.diagram && <ScenarioBoard boatClass={boatClass} diagram={item.diagram} earlier={item.earlier}
                        initialCurrent={currentFrame} crossing={item.id === 'q-r10-port-starboard'} />}
                      {item.earlier && <p className="answered-frame">回答時の表示&emsp;{(currentFrame ?? item.earlier.startAtCurrent) ? '現在' : item.earlier.title}</p>}
                    </div>}
                    <div className="review-scene__explanation">
                      {item.context && <p>{item.context}</p>}
                      <p>あなたの答え {item.choices[choice]}（{label}）</p>
                      {choice !== item.correctIndex && <p>正解 {item.choices[item.correctIndex]}</p>}
                      {evidence && observed !== null && (
                        <>
                          <p>選んだ判断材料 {evidence.choices[observed]}</p>
                          {observed !== evidence.correctIndex && <p>正しい判断材料 {evidence.choices[evidence.correctIndex]}</p>}
                          <p>{evidence.feedback[observed]}</p>
                        </>
                      )}
                      {item.choiceFeedback && <p>{item.choiceFeedback[choice]}</p>}
                      <p><strong>{item.conclusion}</strong></p>
                      <ul>{item.points.map(point => <li key={point}>{point}</li>)}</ul>
                      <p className="reference-line">{item.formal}</p>
                    </div>
                  </div>
                  {onReview && related.length > 0 && <div className="review-actions">
                    <button type="button" className="button button--ink" onClick={() => onReview(related, '別の場面で判断', item.id)}>
                      {related[0]?.comparison === 'restart'
                        ? (related[0].events?.[0]?.flag === 'ap' ? '延期後' : '中止後') + 'の1分を比べる'
                        : related[0]?.comparison ? '同じ現在図で比べる' : '別の場面で試す'}（{related.length}問）
                    </button>
                  </div>}
                </details>
                {onReview && <button type="button" className="button button--line retry-one"
                  aria-label={`第${index + 1}問を解き直す`}
                  onClick={() => onReview([item], '第' + (index + 1) + '問の復習', item.id)}>
                  <span>この1問を</span>解き直す
                </button>}
              </div>
            )
          })}
        </section>
        <div className="button-row">
          {!diagnostic ? (
            <button type="button" className="button button--ink" onClick={onRetry}>
              {retryLabel ?? (shared ? '同じ6問を解き直す' : '別の問題に挑戦')}
            </button>
          ) : null}
          <button type="button" className="button button--line" onClick={shareResult}>
            結果を共有
          </button>
          <button type="button" className="button button--line" onClick={onFinish}>
            {!onReview ? '元の結果に戻る' : diagnostic ? 'おすすめを見る' : shared ? 'チャレンジ画面へ戻る' : (returnLabel ?? 'ホーム') + 'へ戻る'}
          </button>
        </div>
        <p className="share-status" aria-live="polite">{shareStatus}</p>
        {manualResult && <textarea readOnly aria-label="結果とリンク" rows={3}
          style={{ width: '100%' }} value={manualResult} onFocus={event => event.currentTarget.select()} />}
        <nav className="result-sources" aria-label="解説を公式規則で確認">
          <a href={RULESET.officialUrl} target="_blank" rel="noreferrer">World Sailing 公式規則</a>
          <a href={RULESET.jsafUrl} target="_blank" rel="noreferrer">JSAF 正誤表・規則情報</a>
        </nav>
        <div className="practice-credit">Created by Dit-Lab,(Daiki ITO)</div>
      </section>
    )
  }

  const answered = confidence !== null
  const isCorrect = selectedIndex === question.correctIndex
  const observation = question.observation
  const decideFirst = (independentMode || Boolean(question.comparison)) && Boolean(observation)

  const submitConfidence = (value: Confidence) => {
    if (selectedIndex === null || answered) return
    const current = { item: question, choice: selectedIndex, observed: observationIndex, certainty: value, currentFrame }
    const next = [...answers, current]
    setAnswers(next)
    // While blind, even an update to the weak-question list could give away a ruling.
    if (!deferred || next.length === questions.length) {
      for (const { item, choice, observed, certainty } of deferred ? next : [current]) {
        onAnswer(item.id, {
          isCorrect: choice === item.correctIndex, confidence: certainty,
          ...(item.observation ? { observationCorrect: observed === item.observation.correctIndex } : {}),
        })
      }
    }
    if (deferred) moveNext(next)
    else setConfidence(value)
  }

  const selectObservation = (choiceIndex: number) => {
    if (!observation || answered) return
    setObservationIndex(choiceIndex)
  }

  const moveNext = (completed = answers) => {
    if (questionIndex === questions.length - 1) {
      const score = completed.filter(a => a.choice === a.item.correctIndex).length
      const missed = completed.filter(needsReview).map(a => a.item.skill)
      onComplete?.(score, questions.length, [...new Set(missed)])
      setFinished(true)
      return
    }
    setQuestionIndex((index) => index + 1)
    setCurrentFrame(undefined)
    setSelectedIndex(null)
    setConfidence(null)
    setObservationIndex(null)
  }

  const selectedFeedback =
    selectedIndex === null ? undefined : question.choiceFeedback?.[selectedIndex]
  const observationStep = observation ? (
    <section className="observation-check" aria-labelledby="observation-title">
      <header>
        <span>{decideFirst ? 'STEP 2' : 'STEP 1'}</span>
        <strong id="observation-title">{decideFirst ? '根拠' : '見る'}</strong>
        <small>{decideFirst ? 'その結論を支える材料を選ぶ' : '答えを決める前に、状況を分類'}</small>
      </header>
      <p>{observation.prompt}</p>
      <div role="group" aria-label="判断材料の選択肢">
        {observation.choices.map((choice, choiceIndex) => {
          const selected = observationIndex === choiceIndex
          return (
            <button
              type="button"
              key={choice}
              className={selected ? 'is-selected' : ''}
              onClick={() => selectObservation(choiceIndex)}
              aria-pressed={selected}
            >
              {choice}
            </button>
          )
        })}
      </div>
    </section>
  ) : null

  return (
    <section className="practice-session" aria-labelledby="question-title">
      <header className="session-header">
        <button type="button" className="text-button" onClick={onFinish}>
          <TrainingIcon name="close" />{onReview ? '練習を閉じる' : '元の結果に戻る'}
        </button>
        <div>
          <p className="session-label">{compareHistories ? '同じ現在図で判断' : sessionLabel}</p>
          {deferred && <small className="review-time">全{questions.length}問のあとで答え合わせ</small>}
          <div className="session-progress" aria-label={`${questionIndex + 1}問目、全${questions.length}問`}>
            <span>
              {String(questionIndex + 1).padStart(2, '0')} / {String(questions.length).padStart(2, '0')}
            </span>
            <div>
              {questions.map((item, index) => (
                <i
                  key={item.id}
                  className={index <= questionIndex ? 'is-current' : ''}
                  aria-hidden="true"
                />
              ))}
            </div>
          </div>
        </div>
      </header>

      <div className={'question-sheet' + (question.diagram || question.flagId || question.events ? ' with-scene' : '')}>
        <div className="question-meta">
          <p className="eyebrow">{question.category === 'signal' ? '信号の読み取り' : '状況判断'}</p>
          <span>難度 {question.difficulty}</span>
        </div>
        <h1 ref={heading} tabIndex={-1} id="question-title">
          {question.prompt.split(/(?<=。)/u).map((sentence, index) => <span key={index}>{sentence}</span>)}
        </h1>
        {question.context ? (
          <aside className="question-context" role="note" aria-labelledby="context-title">
            <span id="context-title">{question.earlier || question.comparison || question.id === 'zone-unknown' ? 'この場面の条件' : 'ことばの補足'}</span>
            <p>{question.context}</p>
          </aside>
        ) : null}
        {(question.diagram || question.flagId || question.events) && <div className="question-picture">
          <QuestionFlag question={question} />
          {question.diagram && <ScenarioBoard boatClass={boatClass} key={question.id} diagram={question.diagram}
            earlier={question.earlier} initialCurrent={currentFrame} crossing={question.id === 'q-r10-port-starboard'}
            onFrameChange={setCurrentFrame} />}
        </div>}

        <div className="question-work">
          {!answered && <>
            {observation && !decideFirst ? observationStep : null}

            {!observation || decideFirst || observationIndex !== null ? (
              <section className="decision-step" aria-labelledby={observation ? 'decision-step-title' : undefined}>
                {observation ? (
                  <header>
                    <span>{decideFirst ? 'STEP 1' : 'STEP 2'}</span>
                    <strong id="decision-step-title">決める</strong>
                    <small>{decideFirst ? 'ヒントを見る前に、自分の結論を固定' : '確認した材料から、結論を選ぶ'}</small>
                  </header>
                ) : null}
                <div className={question.choices.every(choice => choice.length <= 11) ? 'answer-list brief' : 'answer-list'} role="group" aria-label="選択肢">
                  {question.choices.map((choice, choiceIndex) => {
                    const selectedChoice = choiceIndex === selectedIndex
                    return (
                      <button
                        type="button"
                        key={choice}
                        className={selectedChoice ? 'answer-choice is-selected' : 'answer-choice'}
                        onClick={() => setSelectedIndex(choiceIndex)}
                        disabled={decideFirst && selectedIndex !== null}
                        aria-pressed={selectedChoice}
                      >
                        {choice}
                      </button>
                    )
                  })}
                </div>
              </section>
            ) : null}

            {observation && decideFirst && selectedIndex !== null ? observationStep : null}

            {selectedIndex !== null && (!observation || observationIndex !== null) ? (
              <fieldset className="confidence-check">
                <legend>この判断に、どのくらい自信がありますか？</legend>
                <div>
                  {confidenceOptions.map((option) => (
                    <button
                      type="button"
                      key={option.id}
                      onClick={() => submitConfidence(option.id)}
                    >
                      <strong>{option.label}</strong>
                      <small>{option.note}</small>
                    </button>
                  ))}
                </div>
              </fieldset>
            ) : null}

          </>}
          {answered && selectedIndex !== null ? (
            <div ref={feedback} tabIndex={-1} className={`feedback-sheet${isCorrect ? ' is-correct' : ' is-wrong'}`} aria-live="polite">
              <p className="feedback-sheet__status">{!isCorrect ? '判断を修正' : observation && observationIndex !== observation.correctIndex ? '結論は正解・根拠を見直そう' : '正解'}</p>
              <div className="feedback-row"><span>あなたの答え</span><p>{question.choices[selectedIndex]}</p></div>
              {!isCorrect && <div className="feedback-row"><span>正解</span><p>{question.choices[question.correctIndex]}</p></div>}
              <div className="feedback-row">
                <span>結論</span>
                <p><strong>{question.conclusion}</strong></p>
              </div>
              {observation && observationIndex !== null && <div className="feedback-row">
                <span>判断材料</span>
                <p>{observation.choices[observationIndex]}
                  {observationIndex !== observation.correctIndex && <> → <strong>{observation.choices[observation.correctIndex]}</strong></>}
                  <small>{observation.feedback[observationIndex]}</small>
                </p>
              </div>}
              {question.flagId && <FlagSound id={question.flagId} />}
              {selectedFeedback ? (
                <div className="feedback-row feedback-row--diagnosis">
                  <span>選び方</span>
                  <p>{selectedFeedback}</p>
                </div>
              ) : null}
              <div className="feedback-row">
                <span>見るポイント</span>
                <ul>
                  {question.points.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              </div>
              <div className="feedback-row">
                <span>正式な用語</span>
                <p>{question.formal}</p>
              </div>
              <button type="button" className="button button--ink" onClick={() => moveNext()}>
                {questionIndex === questions.length - 1 ? '結果を見る' : '次の問題へ'}
              </button>
            </div>
          ) : null}
        </div>
      </div>
      <div className="practice-credit">Created by Dit-Lab,(Daiki ITO)</div>
    </section>
  )
}
