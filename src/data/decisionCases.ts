import type { QuizQuestion, ScenarioDiagram } from './content'

export const startDrill = ['start-warning', 'start-prep', 'start-minute', 'start-silent', 'q-x-recall']
export const boatDrill = ['pass-low', 'pass-high', 'zone-unknown', 'zone-early', 'zone-late']

const start = { category: 'signal', skill: 'start-signals', difficulty: 2 } as const
const timeline: QuizQuestion[] = [
  {
    ...start, id: 'start-warning',
    prompt: '標準の5分方式。自分のクラス旗が揚がり、1声。何をする？',
    choices: ['5分前として計時を始める', '4分前として準備旗を探す', 'すぐラインを切る'],
    correctIndex: 0,
    conclusion: 'クラス旗の掲揚が予告です。標準ではここから5分を計ります。',
    points: ['自分のクラスか確かめる', '予告時刻の変更はレース公示と帆走指示書で確認する'],
    formal: '規則26 予告信号',
  },
  {
    ...start, id: 'start-prep', flagId: 'i',
    prompt: '標準の予告から1分後。クラス旗のほかにこの旗が揚がり、1声。何を確認する？',
    choices: ['スタートまで1分。直ちに戻る', 'スタートまで4分。最後の1分に越えたときの戻り方', 'スタートまで5分。時計を合わせ直す'],
    correctIndex: 1,
    conclusion: '4分前の準備信号はI旗。最後の1分はラインだけでなく、その延長線も見ます。',
    points: ['黄地の黒い丸を見分ける', '艇体がコース側へ出たら、延長線を横切って艇体全部を戻す'],
    formal: '規則26 準備信号・規則30.1',
  },
  {
    ...start, id: 'start-minute',
    prompt: '標準の手順で準備旗が降り、クラス旗だけが残りました。通常の音と残り時間は？',
    choices: ['長音1声で残り1分', '2声で残り4分', '1声でスタート'],
    correctIndex: 0,
    conclusion: '準備旗を降ろすのが1分前です。準備旗で示された制限がある場合、この1分に注意します。',
    points: ['降りた旗と残った旗を区別する', '長音が聞こえなくても旗で時刻を取る'],
    formal: '規則26 1分信号・規則30',
  },
  {
    ...start, id: 'start-silent',
    prompt: '準備旗が降りて1分。予定どおり自分のクラス旗が降りましたが、音がありません。延期や中止の旗もありません。いつがスタート信号？',
    choices: ['音が聞こえた時', '次のクラスの準備旗が揚がった時', '自分のクラス旗が降りた時'],
    correctIndex: 2,
    conclusion: 'クラス旗が降りた時がスタート信号。音を待たず、自艇とラインの位置を確認します。',
    points: ['通常は1声を伴う', '視覚信号で時刻を取るので、音の欠落だけで延期とはしない'],
    formal: '規則26 スタート信号',
  },
  {
    ...start, id: 'start-zi', difficulty: 3,
    prompt: '準備はZ旗とI旗の同時掲揚。残り30秒に艇体が三角形に入り識別されました。延期や中止はありません。どうする？',
    choices: ['ライン中央から戻れば減点はない', '延長線を横切って戻る。20%の得点ペナルティーも受ける', '失格なので直ちに帰着する'],
    correctIndex: 1,
    conclusion: 'I旗の戻り方とZ旗の得点ペナルティーが両方適用されます。',
    points: ['スタート前に延長線を横切り、艇体全部をスタート前の側へ戻す', '戻っても、識別された三角形への進入は消えない'],
    formal: '規則26・30.1・30.2・44.3(c)',
  },
  {
    ...start, id: 'start-u-recall', difficulty: 3, flagId: 'u',
    prompt: 'この準備旗の下で、残り30秒に艇体が三角形に入り識別されました。ゼネラル・リコールで同じレースを再スタート。出走できる？',
    choices: ['この違反だけなら再出走できる', 'この違反で再出走できない', '20%の得点ペナルティーを受けて再出走する'],
    correctIndex: 0,
    conclusion: 'U旗での失格は再スタートに持ち越しません。新しい予告を待ち、次の準備旗を確認します。',
    points: ['赤と白の4分割がU旗', '黒旗なら同じ状況でも再出走できない'],
    formal: '規則29.2・30.3・30.4',
  },
]

const chase = (wind: 'east' | 'west', before: boolean): ScenarioDiagram => {
  const tack = wind === 'east' ? 'starboard' : 'port'
  return {
    windDirection: wind,
    boats: [
      { id: 'A', label: before ? 'B艇より後ろ' : 'B艇と横に並ぶ', x: 36, y: before ? 80 : 39, heading: 0, tack },
      { id: 'B', label: '直進', x: 64, y: before ? 51 : 39, heading: 0, tack },
    ],
  }
}

const passChoices = ['最初はA艇、並んだらB艇', 'どちらの時点でもA艇', '最初はB艇、並んだらA艇']
const pass: QuizQuestion[] = (['east', 'west'] as const).map(wind => {
  const low = wind === 'east'
  return {
    id: low ? 'pass-low' : 'pass-high', category: 'rule', skill: 'right-of-way', difficulty: 2,
    reviewTitle: low ? '右からの風で追いつくとき、誰が避ける？' : '左からの風で追いつくとき、誰が避ける？',
    prompt: 'スタート後、同じタックのA艇がB艇に追いつきました。2つの時点で、相手を避ける艇は？',
    earlier: { title: '追いつく前', diagram: chase(wind, true) },
    diagram: chase(wind, false),
    choices: passChoices,
    correctIndex: low ? 0 : 1,
    conclusion: low
      ? '最初は後ろのA艇が避けます。A艇が風下に重なると風上のB艇が避けます。航路権を得たA艇も、まずB艇に避ける余地を残します。'
      : '最初は後ろのA艇が避けます。左から風を受け、重なってからも風上のA艇が避けます。理由が前後関係から風上・風下へ変わります。',
    points: ['初めはB艇の装備を含む後端よりA艇が完全に後ろ', low ? '右からの風で、左のA艇が風下' : '左からの風で、左のA艇が風上', 'どちらも合理的に可能なら接触を避ける'],
    formal: low ? '規則12 → 11・15、規則14。風下艇の進路には規則17も確認。' : '規則12 → 11、規則14',
    observation: {
      prompt: '横に並んだ時の風とA艇の位置は？',
      choices: ['右から風、A艇は風下', '左から風、A艇は風上', 'A艇はまだ完全に後ろ'],
      correctIndex: low ? 0 : 1,
      feedback: [
        low ? '風が来る右にB艇がいます。' : '矢印の向きに注目。風は左からです。',
        low ? '風は右から左へ吹いています。' : '風が来る左にA艇がいます。',
        '現在の図では両艇の船首が横に並んでいます。',
      ],
    },
  }
})

// Matching final positions with two different histories. The bows reach
// the 36-unit circle at different places, with 12 units per hull length.
export const zoneScene = (a: number, b: number): ScenarioDiagram => ({
  windDirection: 'east',
  mark: { x: 55, y: 37, zone: true },
  boats: [
    { id: 'A', label: a === b ? 'B艇と横に並ぶ' : a > b ? 'B艇より後ろ' : '内側', x: 43, y: a, heading: 0, tack: 'starboard' },
    { id: 'B', label: '外側', x: 27, y: b, heading: 0, tack: 'starboard' },
  ],
})

const finish = zoneScene(54, 54)
const markChoices = ['B艇がA艇に与える', 'A艇がB艇に与える', 'この記録だけでは決められない']
const marks: QuizQuestion[] = [
  {
    id: 'zone-unknown', category: 'rule', skill: 'mark-room', difficulty: 3,
    prompt: '2艇が同じ側に回るマーク。記録は現在の1枚だけです。今はA艇が内側。どちらがマークルームを与える？',
    diagram: finish, choices: markChoices, correctIndex: 2,
    conclusion: 'この写真だけでは決められません。最初の艇がゾーンに達した瞬間の映像や証言を確認します。',
    points: ['その時すでにA艇が内側で重なっていたのか', 'B艇が先に重なりなしで入り、後からA艇が追いついたのか', '事実を集めた後も重なりの成立・解消が間に合ったか合理的な疑いが残れば、間に合わなかったと扱う'],
    formal: '規則18.1・18.2(a)(b)(d)(e)',
    observation: {
      prompt: '最初に追加で確かめる事実は？',
      choices: ['現在のマークまでの距離だけ', '最初のゾーン到達時の順序と重なり', 'どちらの艇が先に声をかけたか'],
      correctIndex: 1,
      feedback: ['今の位置だけから進入時の関係は復元できません。', 'その時の前後・内外で結論が変わります。', '声をかけた順番は判定の基準ではありません。'],
    },
  },
  ...([true, false] as const).map((early): QuizQuestion => ({
    id: early ? 'zone-early' : 'zone-late', category: 'rule', skill: 'mark-room', difficulty: 3,
    reviewTitle: early ? 'A艇が先にゾーンに到達。マークルームを与えるのは？' : 'B艇が先にゾーンに到達。マークルームを与えるのは？',
    prompt: '両艇は同じタックのまま、マークを右に見て回ります。最初の艇がゾーンに達した時と現在を比べてください。誰がマークルームを与える？',
    context: '進入後にゾーンを出た艇はなく、回航はこれから。初めから十分な余地があります。',
    earlier: { title: '最初の到達', diagram: early ? zoneScene(77.4, 80) : zoneScene(86, 66) },
    diagram: finish, choices: markChoices, correctIndex: early ? 0 : 1,
    conclusion: early
      ? 'A艇がゾーンに達した時にすでに重なっています。その時の外側艇Bが、内側艇Aにマークルームを与えます。'
      : 'B艇がゾーンに達した時、A艇は完全に後ろです。後から内側に入っても、A艇が先着のB艇にマークルームを与えます。',
    points: ['破線の円に最初に艇体が入る時に戻る', '現在の内外だけで判断しない。マークルームと航路権は別に考える'],
    formal: early ? '定義「ゾーン」・規則18.2(a)(1)' : '定義「ゾーン」・規則18.2(a)(2)',
    observation: {
      prompt: '最初に艇体がゾーンに達した時の関係は？',
      choices: ['A艇が内側ですでに重なる', 'B艇が先で重なりなし', 'A艇が先で重なりなし'],
      correctIndex: early ? 0 : 1,
      feedback: [
        early ? 'その時点から外側艇に義務があります。' : 'それは現在の図です。最初の到達時に戻ります。',
        early ? '最初の図では前後に離れ切っていません。' : 'B艇の後端よりA艇全体が後ろです。',
        early ? 'A艇の後端に対してB艇の船首がどこまで来ているかを見ます。' : '先に破線へ届いたのはB艇です。',
      ],
    },
  })),
]

// RRS 2025–2028, definitions Clear Astern and Proper Course, rules 11, 16.1, 17.
// 20 units per hull. A 30-unit longitudinal gap clears both hull and rudder.
function parallel(a: number, b: number): ScenarioDiagram {
  return {
    windDirection: 'west',
    positionDescription: '船首は上向き。' + (a === b
      ? '船首は横一列。'
      : (a < b ? 'A艇の船首はB艇' : 'B艇の船首はA艇') + 'の船首より1.5艇身上。'),
    boats: [
      { id: 'A', label: '左側', x: 36, y: a, heading: 0, tack: 'port' },
      { id: 'B', label: '右側', x: 64, y: b, heading: 0, tack: 'port' },
    ],
  }
}

const alongside = parallel(31, 31)
const histories = [
  {
    id: 'course-from-leeward', before: parallel(50, 80), answer: 0,
    conclusion: '風下のB艇が完全に後ろから重なったので、B艇はプロパー・コースより風上を帆走しません。',
    reason: '同じタックで重なり、2艇身以内のままです。上ることですぐにA艇の後ろを通る例外にも当たりません。',
  },
  {
    id: 'course-from-windward', before: parallel(80, 50), answer: 1,
    conclusion: '後ろから重なったのは風上のA艇。風下のB艇には、この制限はかかりません。',
    reason: 'B艇は最初から前にいました。航路権のあるB艇も進路変更時はA艇に避ける余地を残します。',
  },
  {
    id: 'course-unseen', answer: 2,
    conclusion: '今の風下艇はB艇です。重なる前にどちらが完全に後ろだったかは、今の位置からは決められません。',
    reason: '直前の映像や両艇の証言で、どちらの船首が相手の通常位置の装備を含む最後端より後ろだったかを確かめます。',
  },
]

export const courseComparison = histories.map(item => item.id)
const courseCases = histories.map((record, index): QuizQuestion => ({
  id: record.id, category: 'rule', skill: 'rule-limitations', difficulty: 3,
  comparison: 'proper-course',
  reviewTitle: '並走の記録' + ['ア', 'イ', 'ウ'][index] + '｜B艇の進路',
  prompt: 'B艇に「プロパー・コースより上らない」という制限がかかる？',
  context: 'スタート信号後、同じタックで直進。重なってからはB艇の2艇身以内で並走を続けています。B艇は上ってもすぐにはA艇の後ろを通りません。'
    + (record.before ? '' : '（直前の記録なし）'),
  earlier: record.before ? { title: '重なる前', diagram: record.before, startAtCurrent: true } : undefined,
  diagram: alongside,
  choices: ['制限がかかる', 'この制限はかからない', 'この記録だけでは決められない'],
  correctIndex: record.answer,
  observation: {
    prompt: '重なる直前について、記録から言えることは？',
    choices: ['B艇が後ろにいた', 'A艇が後ろにいた', 'どちらが後ろか分からない'],
    correctIndex: record.answer,
    feedback: [
      record.before ? '直前の船首と相手の最後端を比べます。' : '今の風下艇が後ろにいたとは限りません。',
      record.before ? '風の来る側と、直前の前後関係は別に見ます。' : '今の風上艇が後ろにいたとは限りません。',
      record.before ? '「重なる前」に戻り、両艇の前後を確かめましょう。' : '今の位置と、記録にない経過を区別できています。',
    ],
  },
  conclusion: record.conclusion,
  points: [
    record.reason,
    'プロパー・コースは、ここではA艇がいなければB艇が最も早くコースを帆走するために選ぶ進路です。',
    '今は風上のA艇が避けます。B艇の進路の制限とは別の判断です。',
  ],
  formal: '規則17・11・16.1、定義「クリア・アスターン」「プロパー・コース」',
}))

export const decisionCases = [...timeline, ...pass, ...marks, ...courseCases]
