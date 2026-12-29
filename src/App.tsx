import { useEffect, useMemo, useRef, useState } from 'react'
import { LearningPath } from './components/LearningPath'
import { PracticeSession } from './components/PracticeSession'
import { RuleLibrary } from './components/RuleLibrary'
import { SignalLibrary } from './components/SignalLibrary'
import { StartSequenceTrainer } from './components/StartSequenceTrainer'
import { TeamChallenge } from './components/TeamChallenge'
import { boatDrill, startDrill, startDrillFor, type Preparation } from './data/decisionCases'
import { questionsById } from './domain/practicePairs'
import { getCourse, type LearningCourse } from './data/courses'
import {
  RULESET,
  getSignal,
  type SignalStage,
  quizQuestions,
  skillDefinitions,
  type QuestionCategory,
  type QuizQuestion,
  type SkillId,
} from './data/content'
import {
  arrangeChoices,
  completeDiagnostic,
  createEmptyProgress,
  getDashboardStats,
  getSkillStats,
  loadProgress,
  recordAnswer,
  saveProgress,
  selectPracticeQuestions,
  selectTeamChallengeQuestions,
  type Confidence,
  type LearningProgress,
} from './domain/learningEngine'
import {
  buildTeamChallengeUrl,
  teamChallengeCodeFromHash,
  type TeamChallengeData,
} from './domain/teamChallenge'
import {
  loadBoatClass,
  saveBoatClass,
  type BoatClass,
} from './domain/boatClass'

type Page = 'home' | 'learn' | 'signals' | 'rules' | 'progress' | 'practice' | 'team'
type ReasoningOrder = 'observe-first' | 'decide-first'

interface SessionConfig {
  label: string
  size: number
  category?: QuestionCategory
  skills?: SkillId[]
  difficulties?: Array<QuizQuestion['difficulty']>
  requiresObservation?: boolean
  reasoningOrder?: ReasoningOrder
  diagnostic?: boolean
  shared?: boolean
  fixedSeed?: string
  questionIds?: string[]
  challengeCode?: string
  signalStage?: SignalStage | 'すべて'
  returnTo?: Exclude<Page, 'practice'>
}

const pageFromHash = (): Page => {
  const page = window.location.hash.replace('#/', '').split('?')[0]
  if (
    page === 'learn' ||
    page === 'signals' ||
    page === 'rules' ||
    page === 'progress' ||
    page === 'practice' ||
    page === 'team'
  ) {
    return page
  }
  return 'home'
}

// Bind attempts to the browser history entry, not to the day's changing ranking.
// Do not restore URLs, explanations or answer keys from storage.
function restoreSession() {
  if (pageFromHash() !== 'practice') return
  try {
    const state = window.history.state
    if (state?.version !== 1 || !Array.isArray(state.ids) || !state.ids.length ||
        typeof state.seed !== 'string' || typeof state.config?.label !== 'string') return
    const config: SessionConfig = state.config
    const questions = arrangeChoices(questionsById(state.ids), state.seed, config.shared)
    return { config, questions }
  } catch {
    // An old entry may contain a retired question.
    return
  }
}

const navItems: Array<{ id: Exclude<Page, 'practice'>; number: string; label: string }> = [
  { id: 'home', number: '01', label: 'ホーム' },
  { id: 'learn', number: '02', label: 'コース' },
  { id: 'signals', number: '03', label: '信号旗' },
  { id: 'rules', number: '04', label: 'ルール' },
  { id: 'progress', number: '05', label: '記録' },
]

const dailySession: SessionConfig = { label: '今日の5問', size: 5 }

const courseBySkill: Record<SkillId, string> = {
  'start-signals': 'start-line',
  'course-signals': 'signal-watch',
  'safety-signals': 'signal-watch',
  'right-of-way': 'boats-meet',
  'rule-limitations': 'right-with-limits',
  'mark-room': 'mark-room',
  penalties: 'after-incident',
  'obstructions-safety': 'obstacles-safety',
  'race-conduct': 'fair-racing',
}

const loadInitialProgress = (): LearningProgress => {
  try {
    return loadProgress(window.localStorage)
  } catch {
    return createEmptyProgress()
  }
}

const loadInitialBoatClass = (): BoatClass => {
  try {
    return loadBoatClass(window.localStorage)
  } catch {
    return '420'
  }
}

export default function App() {
  const [page, setPage] = useState<Page>(pageFromHash)
  const [progress, setProgress] = useState<LearningProgress>(loadInitialProgress)
  const [boatClass, setBoatClass] = useState<BoatClass>(loadInitialBoatClass)
  const [sessionId, setSessionId] = useState(0)
  const [initial] = useState(restoreSession)
  const [sessionConfig, setSessionConfig] = useState<SessionConfig>(initial?.config ?? dailySession)
  const [sessionQuestions, setSessionQuestions] = useState<QuizQuestion[]>(() =>
    initial?.questions ?? [],
  )

  const stats = useMemo(() => getDashboardStats(progress), [progress])

  useEffect(() => {
    const handleHashChange = () => {
      const next = pageFromHash()
      if (next === 'practice') {
        const saved = restoreSession()
        if (!saved) {
          window.location.replace('#/')
          return
        }
        setSessionConfig(saved.config)
        setSessionQuestions(saved.questions)
        setSessionId(id => id + 1)
      }
      setPage(next)
    }
    window.addEventListener('hashchange', handleHashChange)
    return () => window.removeEventListener('hashchange', handleHashChange)
  }, [])

  const navigate = (nextPage: Exclude<Page, 'practice'>) => {
    window.location.hash = nextPage === 'home' ? '#/' : `#/${nextPage}`
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleBoatClassChange = (nextBoatClass: BoatClass) => {
    setBoatClass(nextBoatClass)
    try {
      saveBoatClass(window.localStorage, nextBoatClass)
    } catch {
      // The model still changes for this visit when storage is unavailable.
    }
  }

  const beginSession = (options: SessionConfig, retry = false) => {
    const config = { ...options, returnTo: page === 'practice' ? options.returnTo : page }
    const seed = retry ? String(Date.now()) :
      config.fixedSeed ?? `${new Date().toLocaleDateString('sv-SE')}:${config.label}`
    setSessionId((id) => id + 1)
    setSessionConfig(config)
    const questions = retry && config.shared
        ? arrangeChoices(questionsById(sessionQuestions.map(q => q.id)), seed, true)
        : config.questionIds
        ? arrangeChoices(questionsById(config.questionIds), seed)
        : config.shared && config.skills
        ? selectTeamChallengeQuestions(quizQuestions, {
            skills: config.skills,
            size: config.size,
            seed,
          })
        : selectPracticeQuestions(config.signalStage && config.signalStage !== 'すべて' ? quizQuestions.filter(q =>
            q.id.startsWith('q-') && q.flagId && getSignal(q.flagId)?.stage === config.signalStage,
          ) : quizQuestions, progress, {
            category: config.category,
            skills: config.skills,
            difficulties: config.difficulties,
            requiresObservation: config.requiresObservation,
            size: config.size,
            seed,
            diagnostic: config.diagnostic,
          })
    setSessionQuestions(questions)
    const state = { version: 1, config, seed, ids: questions.map(q => q.id) }
    if (retry) window.history.replaceState(state, '')
    else window.history.pushState(state, '', '#/practice')
    setPage('practice')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const startPractice = () => beginSession(dailySession)

  const startDiagnostic = () =>
    beginSession({
      label: `${skillDefinitions.length}領域の現在地チェック`,
      size: skillDefinitions.length,
      diagnostic: true,
    })

  const startIntermediate = () =>
    beginSession({
      label: '中級ケース判定｜先に決める',
      size: 5,
      category: 'rule',
      skills: [
        'right-of-way',
        'rule-limitations',
        'mark-room',
        'penalties',
        'obstructions-safety',
        'race-conduct',
      ],
      difficulties: [2, 3],
      requiresObservation: true,
      reasoningOrder: 'decide-first',
    })

  const startCourse = (course: LearningCourse) =>
    beginSession({
      label: course.title,
      size: course.questionCount,
      skills: course.skills,
      questionIds: course.id === 'start-line' ? startDrill : undefined,
    })

  const openTeamChallenge = (code?: string) => {
    window.location.hash = code ? `#/team?code=${encodeURIComponent(code)}` : '#/team'
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const startTeamChallenge = (challenge: TeamChallengeData) => {
    const course = getCourse(challenge.courseId)
    if (!course) return
    beginSession({
      label: `部活チャレンジ ${challenge.code}｜${course.title}`,
      size: 6,
      skills: course.skills,
      shared: true,
      fixedSeed: challenge.seed,
      challengeCode: challenge.code,
    })
  }

  const finishSession = () => {
    if (sessionConfig.challengeCode) {
      openTeamChallenge(sessionConfig.challengeCode)
      return
    }
    navigate(sessionConfig.diagnostic ? 'learn' : sessionConfig.returnTo ?? 'home')
  }

  const [saveFailed, setSaveFailed] = useState(false)
  // A blind round commits its decisions together, including the diagnostic.
  const latest = useRef(progress)
  const updateProgress = (next: LearningProgress) => {
    latest.current = next
    setProgress(next)
    try {
      setSaveFailed(!saveProgress(next, window.localStorage))
    } catch {
      setSaveFailed(true)
    }
  }

  const handleAnswer = (
    questionId: string,
    result: { isCorrect: boolean; confidence: Confidence; observationCorrect?: boolean },
  ) => {
    updateProgress(recordAnswer(latest.current, questionId, result))
  }

  const handleSessionComplete = (correct: number, total: number, missedSkills: SkillId[]) => {
    if (!sessionConfig.diagnostic) return
    const recommendedCourseId = missedSkills[0] ? courseBySkill[missedSkills[0]] : 'race-ready'
    updateProgress(completeDiagnostic(latest.current, correct, total, new Date(), recommendedCourseId))
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content" onClick={(event) => {
        event.preventDefault()
        document.getElementById('main-content')?.focus()
      }}>
        本文へ移動
      </a>
      {page !== 'practice' ? (
        <header className="site-header">
          <a className="dit-lab" href="https://dit-lab.jp/" target="_blank" rel="noopener noreferrer" aria-label="DIT-Lab（新しいタブで開く）">
            <img src={`${import.meta.env.BASE_URL}dit-lab.png`} alt="" />
          </a>
          <button className="brand" type="button" onClick={() => navigate('home')}>
            <span>
              <strong>セーリング・ルール練習帳</strong>
              <span className="brand__meta">
                <small className="brand__edition">{RULESET.edition}</small>
              </span>
            </span>
          </button>
          <nav className="desktop-nav" aria-label="メイン">
            {navItems.map((item) => (
              <button
                type="button"
                key={item.id}
                className={page === item.id ? 'is-active' : ''}
                aria-current={page === item.id ? 'page' : undefined}
                onClick={() => navigate(item.id)}
              >
                <span>{item.number}</span>
                {item.label}
              </button>
            ))}
          </nav>
        </header>
      ) : null}

      <main id="main-content" tabIndex={-1} className={page === 'practice' ? 'main main--practice' : 'main'}>
        {saveFailed && <p className="save-warning" role="status">端末に保存できません。学習記録はこの画面を閉じるまで有効です。</p>}
        {page === 'home' ? (
          <HomePage
            progress={progress}
            stats={stats}
            onStart={() => startPractice()}
            onIntermediate={startIntermediate}
            onCompare={() => beginSession({
              label: '追い越しと回航｜2つの時点で判断', size: boatDrill.length,
              questionIds: boatDrill, reasoningOrder: 'decide-first',
            })}
            onDiagnostic={startDiagnostic}
            onNavigate={navigate}
            onStartSequence={prep => beginSession({
              label: 'スタート信号｜標準の5分方式', size: 5, questionIds: startDrillFor(prep),
            })}
            onTeam={() => openTeamChallenge()}
          />
        ) : null}
        {page === 'learn' ? (
          <LearningPath
            boatClass={boatClass}
            progress={progress}
            questions={quizQuestions}
            onDiagnostic={startDiagnostic}
            onStartCourse={startCourse}
            onStartIntermediate={startIntermediate}
          />
        ) : null}
        {page === 'signals' ? <SignalLibrary
          initialStage={sessionConfig.signalStage}
          onPractice={stage => beginSession({
            label: stage === 'すべて' ? '信号旗チェック' : stage + 'の信号', category: 'signal', size: 5,
            signalStage: stage,
          })} /> : null}
        {page === 'rules' ? (
          <RuleLibrary
            boatClass={boatClass}
            onBoatClassChange={handleBoatClassChange}
            onPractice={() => beginSession({
              label: '風と艇の位置を読む', size: 5,
              questionIds: ['q-r10-port-starboard', 'q-r11-windward', 'q-r12-astern', 'q-r13-tacking', 'q-r16-course-change'],
            })}
          />
        ) : null}
        {page === 'progress' ? (
          <ProgressPage
            progress={progress}
            stats={stats}
            onStart={() => startPractice()}
            onReview={ids => beginSession({
              label: '記録から復習', size: ids.length, questionIds: ids, reasoningOrder: 'decide-first',
            })}
          />
        ) : null}
        {page === 'team' ? (
          <TeamChallenge
            key={teamChallengeCodeFromHash(window.location.hash) ?? 'new'}
            initialCode={teamChallengeCodeFromHash(window.location.hash)}
            onStart={startTeamChallenge}
            onCodeChange={openTeamChallenge}
            onBack={() => navigate('home')}
          />
        ) : null}
        {page === 'practice' ? (
          <PracticeSession
            boatClass={boatClass}
            key={sessionId}
            questions={sessionQuestions}
            sessionLabel={sessionConfig.label}
            diagnostic={sessionConfig.diagnostic}
            onAnswer={handleAnswer}
            onComplete={handleSessionComplete}
            shared={sessionConfig.shared}
            reasoningOrder={sessionConfig.reasoningOrder}
            remember
            returnLabel={sessionConfig.returnTo && navItems.find(n => n.id === sessionConfig.returnTo)?.label}
            shareUrl={sessionConfig.challengeCode ? buildTeamChallengeUrl(window.location.href, sessionConfig.challengeCode) : undefined}
            onFinish={finishSession}
            retryLabel={sessionConfig.questionIds ? '同じ問題を解き直す' : undefined}
            onRetry={() => beginSession(sessionConfig, true)}
          />
        ) : null}
      </main>

      {page !== 'practice' ? (
        <>
          <footer className="site-footer">
            <p>
              このサイトは非公式の学習補助です。判断に迷う場合は、帆走指示書と公式規則を確認してください。
            </p>
            <div>
              <a href={RULESET.officialUrl} target="_blank" rel="noreferrer">
                World Sailing 公式規則
              </a>
              <a href={RULESET.jsafUrl} target="_blank" rel="noreferrer">
                JSAF 正誤表・規則情報
              </a>
              <a
                href="https://github.com/itou-daiki/sailing-rules-trainer/issues/new"
                target="_blank"
                rel="noreferrer"
              >
                問題の改善を提案
              </a>
              <span>Created by Dit-Lab,(Daiki ITO)</span>
              <span>
                内容確認：{RULESET.currentThrough}／{RULESET.checkedAt}
              </span>
            </div>
          </footer>
          <nav className="bottom-nav" aria-label="メイン">
            {navItems.map((item) => (
              <button
                type="button"
                key={item.id}
                className={page === item.id ? 'is-active' : ''}
                aria-current={page === item.id ? 'page' : undefined}
                onClick={() => navigate(item.id)}
              >
                <span>{item.number}</span>
                {item.label}
              </button>
            ))}
          </nav>
        </>
      ) : null}
    </div>
  )
}

interface HomePageProps {
  progress: LearningProgress
  stats: ReturnType<typeof getDashboardStats>
  onStart: () => void
  onIntermediate: () => void
  onCompare: () => void
  onDiagnostic: () => void
  onNavigate: (page: 'learn' | 'signals' | 'rules') => void
  onStartSequence: (prep: Preparation) => void
  onTeam: () => void
}

function HomePage({
  progress,
  stats,
  onStart,
  onIntermediate,
  onCompare,
  onDiagnostic,
  onNavigate,
  onStartSequence,
  onTeam,
}: HomePageProps) {
  const hasDiagnostic = progress.diagnostic !== null
  return (
    <>
      <section className="hero">
        <div className="hero__content">
          <h1>信号旗と艇の位置から判断する</h1>
          <p className="hero__lead">
            解答後に、判断の根拠と規則番号を確認できます。
          </p>
          <div className="hero__actions">
            <button
              type="button"
              className="button button--signal"
              onClick={hasDiagnostic ? onStart : onDiagnostic}
            >
              {hasDiagnostic ? '今日の5問を始める' : `初めての人向け・${skillDefinitions.length}問で現在地を測る`}
              <span aria-hidden="true">→</span>
            </button>
            <p>登録不要・記録はこの端末だけに保存</p>
          </div>
          <button type="button" className="hero__intermediate" onClick={onIntermediate}>
            中級ケースを5問で判定 <span aria-hidden="true">→</span>
          </button>
          <button type="button" className="hero__intermediate" onClick={onCompare}>
            追い越しと回航を図で比べる（5問） <span aria-hidden="true">→</span>
          </button>
        </div>
        <aside className="hero__status" aria-label="学習状況">
          <p>学習状況</p>
          <dl>
            <div>
              <dt>今日の復習</dt>
              <dd>{stats.due}<small>問</small></dd>
            </div>
            <div>
              <dt>正答率</dt>
              <dd>{stats.accuracy}%</dd>
            </div>
            <div>
              <dt>連続日数</dt>
              <dd>{stats.currentStreak}<small>日</small></dd>
            </div>
          </dl>
        </aside>
      </section>

      <StartSequenceTrainer onPractice={onStartSequence} />

      <section className="team-invite" aria-labelledby="team-invite-title">
        <div className="team-invite__body">
          <p className="eyebrow">部活チャレンジ</p>
          <h2 id="team-invite-title">部活で、全員に同じ6問を配る</h2>
          <p>
            アカウントも順位表も不要。まず各自で答え、最後に「どこを見たか」を比べます。
          </p>
        </div>
        <ol className="team-invite__steps" aria-label="利用手順">
          <li><span>01</span>コードを作る</li>
          <li><span>02</span>一人で解く</li>
          <li><span>03</span>理由を話す</li>
        </ol>
        <button type="button" className="button button--signal" onClick={onTeam}>
          部活チャレンジを作る <span aria-hidden="true">→</span>
        </button>
      </section>

      <section className="home-route" aria-labelledby="route-title">
        <div className="section-heading">
          <p className="eyebrow">練習メニュー</p>
          <h2 id="route-title">テーマを選んで練習する</h2>
        </div>
        <div className="route-grid">
          <button type="button" className="route-panel route-panel--course" onClick={() => onNavigate('learn')}>
            <span className="route-panel__number">01</span>
            <span className="mini-log" aria-hidden="true"><i /><i /><i /><i /></span>
            <span className="route-panel__body">
              <strong>学習コース</strong>
              <small>現在地 → 5分練習 → 復習</small>
            </span>
            <span className="route-panel__arrow" aria-hidden="true">→</span>
          </button>
          <button type="button" className="route-panel route-panel--signal" onClick={() => onNavigate('signals')}>
            <span className="route-panel__number">02</span>
            <span className="mini-flag" aria-hidden="true"><i /><i /><i /></span>
            <span className="route-panel__body">
              <strong>信号旗</strong>
              <small>形 → 意味 → 艇上での行動</small>
            </span>
            <span className="route-panel__arrow" aria-hidden="true">→</span>
          </button>
          <button type="button" className="route-panel route-panel--rule" onClick={() => onNavigate('rules')}>
            <span className="route-panel__number">03</span>
            <span className="mini-course" aria-hidden="true"><i>A</i><i>B</i></span>
            <span className="route-panel__body">
              <strong>基本ルール</strong>
              <small>タック → 重なり → マーク回航</small>
            </span>
            <span className="route-panel__arrow" aria-hidden="true">→</span>
          </button>
        </div>
      </section>

      <section className="learning-loop" aria-labelledby="loop-title">
        <div>
          <p className="eyebrow">TRAINING LOOP</p>
          <h2 id="loop-title">答えて終わりにしない</h2>
        </div>
        <ol>
          <li><span>01</span><strong>見る</strong><small>旗・風・艇の位置</small></li>
          <li><span>02</span><strong>決める</strong><small>まず自分で選ぶ</small></li>
          <li><span>03</span><strong>説明する</strong><small>判断の根拠を確認</small></li>
          <li><span>04</span><strong>また解く</strong><small>苦手問題を優先</small></li>
        </ol>
      </section>
    </>
  )
}

interface ProgressPageProps {
  progress: LearningProgress
  stats: ReturnType<typeof getDashboardStats>
  onStart: () => void
  onReview: (ids: string[]) => void
}

function ProgressPage({ progress, stats, onStart, onReview }: ProgressPageProps) {
  const skillStats = getSkillStats(progress, quizQuestions)
  const now = Date.now()
  const weakQuestions = quizQuestions.flatMap(question => {
    const record = progress.answers[question.id]
    if (!record?.attempts) return []
    const due = Date.parse(record.dueAt) <= now
    const reason = record.lastIssue === 'choice' ? '結論を復習'
      : record.lastIssue === 'observation' ? '根拠を復習'
      : record.lastIssue === 'guess' ? '推測を復習'
      : due ? '復習時期'
      : record.correctStreak === 0 ? '再確認'
      : record.correct / record.attempts < 0.8 ? '結論を復習'
      : (record.observationCorrect ?? 0) < (record.observationAttempts ?? 0) && record.correctStreak < 2
        ? '根拠を復習' : ''
    return reason ? [{ question, record, reason, due }] : []
  }).sort((a, b) => Number(b.due) - Number(a.due) || b.record.lastAnswered.localeCompare(a.record.lastAnswered))

  return (
    <section className="page-section progress-page" aria-labelledby="progress-title">
      <div className="section-heading section-heading--split">
        <div>
          <p className="eyebrow">PERSONAL LOG</p>
          <h1 id="progress-title">この端末の学習記録</h1>
          <p className="lead">記録はブラウザ内だけに保存され、外部へ送信しません。</p>
        </div>
        <button type="button" className="button button--ink" onClick={onStart}>
          今日の5問を始める
        </button>
      </div>

      <dl className="stats-ledger">
        <div><dt>今日の復習</dt><dd>{stats.due}<small>問</small></dd></div>
        <div><dt>正答率</dt><dd>{stats.accuracy}<small>%</small></dd></div>
        <div><dt>習得した問題</dt><dd>{stats.mastered}<small>問</small></dd></div>
        <div><dt>連続学習</dt><dd>{stats.currentStreak}<small>日</small></dd></div>
      </dl>

      <div className="progress-skills">
        <h2>{skillDefinitions.length}領域の習熟度</h2>
        <dl>
          {skillDefinitions.map((skill) => {
            const skillStat = skillStats.find((item) => item.id === skill.id)
            const mastery = skillStat?.mastery ?? 0
            return (
              <div key={skill.id}>
                <dt>
                  <span>{skill.name}</span>
                  <div aria-hidden="true"><i style={{ width: `${mastery}%` }} /></div>
                </dt>
                <dd>{mastery}%</dd>
              </div>
            )
          })}
        </dl>
      </div>

      <div className="weak-list">
        <h2>もう一度見る問題</h2>
        {weakQuestions.length > 0 && <button type="button" className="button button--ink"
          onClick={() => onReview(weakQuestions.slice(0, 5).map(({ question }) => question.id))}>
          上から{Math.min(5, weakQuestions.length)}問を復習
        </button>}
        {weakQuestions.length > 0 ? (
          <ol>
            {weakQuestions.map(({ question, reason }) => {
              return (
                <li key={question.id}>
                  <span>{reason}</span>
                  <p>{question.reviewTitle ?? question.prompt}</p>
                  <button type="button" className="cue-button" onClick={() => onReview([question.id])}>解く</button>
                </li>
              )
            })}
          </ol>
        ) : (
          <div className="empty-log">
            <p>まだ復習問題はありません。</p>
            <small>復習期限が来た問題や、根拠を誤った問題、推測で答えた問題がここに並びます。</small>
          </div>
        )}
      </div>
    </section>
  )
}
