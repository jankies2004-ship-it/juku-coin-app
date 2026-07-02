'use client'

import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { getLocalSession, saveLocalSession, clearLocalSession } from '@/lib/localAuth'
import { normalizeName } from '@/lib/normalizeName'
import LoginForm from '@/components/LoginForm'
import CoinDisplay from '@/components/CoinDisplay'
import RankingList from '@/components/RankingList'
import BonusChallengeCard from '@/components/RainbowChallengeCard'
import { SCHOOLS, getSchoolLabel } from '@/lib/schools'
import { buildRanking, type RankingEntry } from '@/lib/ranking'

type Tab = 'home' | 'ranking' | 'bonus' | 'gacha'
type GachaPhase = 'idle' | 'spinning' | 'result'

interface Student {
  id: string
  name: string
  grade: string
  school?: string
  family_id?: string | null
}

interface Balance {
  silver: number
  gold: number
}

interface Chore {
  id: string
  title: string
  completed: boolean
}

const LEVELS = [
  { min: 0,   next: 1,   emoji: '🥚', name: 'たまご',                    color: 'from-gray-300 to-gray-500',      bg: 'from-gray-50 to-gray-100' },
  { min: 1,   next: 3,   emoji: '🐣', name: 'うまれた！',                 color: 'from-yellow-200 to-yellow-400',  bg: 'from-yellow-50 to-orange-50' },
  { min: 3,   next: 6,   emoji: '🐥', name: 'ひよこ',                     color: 'from-yellow-300 to-orange-400',  bg: 'from-yellow-50 to-orange-100' },
  { min: 6,   next: 10,  emoji: '🐤', name: 'すくすくそだつ！',           color: 'from-orange-300 to-yellow-400',  bg: 'from-orange-50 to-yellow-50' },
  { min: 10,  next: 14,  emoji: '🐓', name: 'たくましいにわとり！',       color: 'from-orange-400 to-red-400',     bg: 'from-orange-50 to-red-50' },
  { min: 14,  next: 18,  emoji: '🦆', name: 'かものこころ',               color: 'from-teal-400 to-cyan-500',      bg: 'from-teal-50 to-cyan-50' },
  { min: 18,  next: 23,  emoji: '🦅', name: 'たかのめ！',                 color: 'from-blue-400 to-indigo-500',    bg: 'from-blue-50 to-indigo-50' },
  { min: 23,  next: 28,  emoji: '🦉', name: 'ちえのふくろう',             color: 'from-indigo-400 to-purple-500',  bg: 'from-indigo-50 to-purple-50' },
  { min: 28,  next: 34,  emoji: '🐺', name: 'かぜのおおかみ！',           color: 'from-purple-400 to-blue-500',    bg: 'from-purple-50 to-blue-50' },
  { min: 34,  next: 40,  emoji: '🦊', name: 'すばしこいきつね！',         color: 'from-orange-400 to-red-500',     bg: 'from-orange-50 to-red-50' },
  { min: 40,  next: 47,  emoji: '🐯', name: 'もりのとら！！',             color: 'from-yellow-500 to-orange-600',  bg: 'from-yellow-50 to-orange-100' },
  { min: 47,  next: 54,  emoji: '🦁', name: 'もりのおうさま！！',         color: 'from-amber-400 to-orange-500',   bg: 'from-amber-50 to-orange-50' },
  { min: 54,  next: 62,  emoji: '🐲', name: 'りゅうのめざめ！',           color: 'from-green-500 to-teal-500',     bg: 'from-green-50 to-teal-50' },
  { min: 62,  next: 70,  emoji: '🐉', name: 'ドラゴン覚醒！！',           color: 'from-purple-500 to-pink-500',    bg: 'from-purple-50 to-pink-50' },
  { min: 70,  next: 79,  emoji: '🔥', name: 'ほのおのつわもの！！',       color: 'from-red-500 to-orange-500',     bg: 'from-red-50 to-orange-50' },
  { min: 79,  next: 88,  emoji: '⚡', name: 'かみなりのかみさま！',       color: 'from-yellow-400 to-blue-500',    bg: 'from-yellow-50 to-blue-50' },
  { min: 88,  next: 95,  emoji: '🌟', name: 'ほしのでんせつ！！',         color: 'from-pink-400 to-purple-500',    bg: 'from-pink-50 to-purple-50' },
  { min: 95,  next: 100, emoji: '💎', name: 'ダイヤモンドのゆうしゃ！',  color: 'from-cyan-400 to-blue-500',      bg: 'from-cyan-50 to-blue-50' },
  { min: 100, next: null, emoji: '👑', name: 'さいきょうのつわもの！！！', color: 'from-yellow-400 to-amber-500',  bg: 'from-yellow-50 to-amber-100' },
]

function getLevel(printCount: number) {
  for (let i = LEVELS.length - 1; i >= 0; i--) {
    if (printCount >= LEVELS[i].min) return { ...LEVELS[i], level: i + 1 }
  }
  return { ...LEVELS[0], level: 1 }
}

export default function ChildPage() {
  const [student, setStudent] = useState<Student | null>(null)
  const [balance, setBalance] = useState<Balance>({ silver: 0, gold: 0 })
  const [printCount, setPrintCount] = useState(0)
  const [tab, setTab] = useState<Tab>('home')
  const [ranking, setRanking] = useState<RankingEntry[]>([])
  const [chores, setChores] = useState<Chore[]>([])
  const [levelUp, setLevelUp] = useState(false)
  const [converting, setConverting] = useState(false)
  const [convertSuccess, setConvertSuccess] = useState(false)
  const [gachaPhase, setGachaPhase] = useState<GachaPhase>('idle')
  const [gachaResult, setGachaResult] = useState<'silver' | 'gold' | null>(null)
  const [gachaUsedToday, setGachaUsedToday] = useState(false)

  // Post-signup sibling registration flow
  const [postSignupStudent, setPostSignupStudent] = useState<Student | null>(null)
  const [sibStep, setSibStep] = useState<'prompt' | 'form' | null>(null)
  const [registeredSiblings, setRegisteredSiblings] = useState<string[]>([])
  const [sibForm, setSibForm] = useState({ name: '', birthdate: '', grade: '', school: '' })
  const [sibFormError, setSibFormError] = useState('')
  const [sibFormLoading, setSibFormLoading] = useState(false)

  const loadData = useCallback(async (studentId: string) => {
    const { data: studentData } = await supabase
      .from('students')
      .select('*')
      .eq('id', studentId)
      .single()
    if (!studentData) return
    setStudent(studentData)

    const { data: bal } = await supabase
      .from('coin_balance')
      .select('silver_coins, gold_coins')
      .eq('student_id', studentData.id)
      .single()
    if (bal) {
      setBalance({ silver: bal.silver_coins, gold: bal.gold_coins })
    } else {
      await supabase.from('coin_balance').insert({ student_id: studentData.id, silver_coins: 0, gold_coins: 0 })
      setBalance({ silver: 0, gold: 0 })
    }

    const { count } = await supabase
      .from('print_submissions')
      .select('id', { count: 'exact', head: true })
      .eq('student_id', studentData.id)
      .eq('status', 'approved')
    setPrintCount(count ?? 0)

    // Ranking: same campus only
    const { data: sameSchoolStudents } = await supabase
      .from('students')
      .select('id, name')
      .eq('school', studentData.school || 'みずほ台')
    const schoolNameMap = Object.fromEntries((sameSchoolStudents || []).map(s => [s.id, s.name]))
    const schoolIds = Object.keys(schoolNameMap)

    const { data: rankData } = await supabase
      .from('coin_balance')
      .select('student_id, silver_coins, gold_coins')
      .in('student_id', schoolIds.length > 0 ? schoolIds : [''])

    if (rankData) {
      setRanking(buildRanking(rankData, schoolNameMap).slice(0, 20))
    }

    const weekStart = getWeekStart()
    const { data: challenge } = await supabase
      .from('rainbow_challenges')
      .select('id, chore_id_1, chore_id_2, chore_id_3, chore_1_complete, chore_2_complete, chore_3_complete')
      .eq('student_id', studentData.id)
      .eq('started_at', weekStart)
      .maybeSingle()

    if (challenge) {
      const choreIds = [challenge.chore_id_1, challenge.chore_id_2, challenge.chore_id_3].filter(Boolean)
      if (choreIds.length > 0) {
        const { data: templates } = await supabase
          .from('chore_templates')
          .select('id, chore_name')
          .in('id', choreIds)
        const titleMap = Object.fromEntries((templates || []).map((t: { id: string; chore_name: string }) => [t.id, t.chore_name]))
        const loaded: Chore[] = []
        if (challenge.chore_id_1) loaded.push({ id: '1', title: titleMap[challenge.chore_id_1] || '', completed: challenge.chore_1_complete || false })
        if (challenge.chore_id_2) loaded.push({ id: '2', title: titleMap[challenge.chore_id_2] || '', completed: challenge.chore_2_complete || false })
        if (challenge.chore_id_3) loaded.push({ id: '3', title: titleMap[challenge.chore_id_3] || '', completed: challenge.chore_3_complete || false })
        setChores(loaded.filter(c => c.title))
      }
    }
  }, [])

  useEffect(() => {
    const session = getLocalSession()
    if (session?.role === 'child') {
      loadData(session.id)
      const today = new Date().toLocaleDateString('ja-JP')
      setGachaUsedToday(localStorage.getItem(`miyachallenge_${session.id}`) === today)
    }
  }, [loadData])

  const handleLogin = async (name: string, birthdate: string) => {
    const { data: candidates, error } = await supabase
      .from('students')
      .select('*')
      .eq('birthdate', birthdate)
    if (error) throw new Error('ログインに失敗しました')
    const studentData = candidates?.find(s => normalizeName(s.name) === normalizeName(name))
    if (!studentData) throw new Error('名前または生年月日が正しくありません')
    saveLocalSession({ id: studentData.id, role: 'child' })
    await loadData(studentData.id)
  }

  // After signup: don't login yet — go to sibling registration prompt
  const handleSignUp = async (name: string, birthdate: string, grade?: string, school?: string) => {
    const res = await fetch('/api/signup/student', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, birthdate, grade, school }),
    })
    const json = await res.json()
    if (!res.ok) throw new Error(json.error || '登録に失敗しました')
    setPostSignupStudent(json.student)
    setSibStep('prompt')
  }

  const handleSiblingRegister = async () => {
    if (!postSignupStudent) return
    setSibFormLoading(true)
    setSibFormError('')
    try {
      if (!/^\d{8}$/.test(sibForm.birthdate)) {
        setSibFormError('生年月日は8桁の数字で入力してください（例：20060412）')
        return
      }
      if (!sibForm.name.trim()) {
        setSibFormError('名前を入力してください')
        return
      }

      // Generate family_id if this is the first sibling link
      let familyId = postSignupStudent.family_id
      if (!familyId) {
        familyId = crypto.randomUUID()
        const { error } = await supabase
          .from('students')
          .update({ family_id: familyId })
          .eq('id', postSignupStudent.id)
        if (error) throw new Error(`DB更新エラー: ${error.message}`)
        setPostSignupStudent(prev => prev ? { ...prev, family_id: familyId } : null)
      }

      // 名前+生年月日で既存の生徒を検索 → いれば紐づけ、いなければ新規作成
      const { data: candidates } = await supabase
        .from('students')
        .select('id, name')
        .eq('birthdate', sibForm.birthdate)
      const alreadyRegistered = candidates?.find(s => normalizeName(s.name) === normalizeName(sibForm.name))

      if (alreadyRegistered) {
        // 既存の生徒を家族グループに紐づけ
        const { error } = await supabase
          .from('students')
          .update({ family_id: familyId })
          .eq('id', alreadyRegistered.id)
        if (error) throw new Error(`DB更新エラー: ${error.message}`)
      } else {
        // 新規登録
        const res = await fetch('/api/signup/student', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: sibForm.name.trim(),
            birthdate: sibForm.birthdate,
            grade: sibForm.grade || '未設定',
            school: sibForm.school || postSignupStudent.school || 'みずほ台',
            family_id: familyId,
          }),
        })
        const json = await res.json()
        if (!res.ok) throw new Error(json.error || '登録に失敗しました')
      }

      setRegisteredSiblings(prev => [...prev, sibForm.name.trim()])
      setSibForm({ name: '', birthdate: '', grade: '', school: '' })
      setSibFormError('')
      setSibStep('prompt')
    } catch (err) {
      setSibFormError(err instanceof Error ? err.message : 'エラーが発生しました')
    } finally {
      setSibFormLoading(false)
    }
  }

  const completeSignup = useCallback(() => {
    if (!postSignupStudent) return
    saveLocalSession({ id: postSignupStudent.id, role: 'child' })
    loadData(postSignupStudent.id)
    setPostSignupStudent(null)
    setSibStep(null)
    setRegisteredSiblings([])
  }, [postSignupStudent, loadData])

  const handleSignOut = () => {
    clearLocalSession()
    setStudent(null)
    setBalance({ silver: 0, gold: 0 })
    setPrintCount(0)
  }

  const handleConvert = async () => {
    if (!student || balance.silver < 5) return
    setConverting(true)
    await supabase
      .from('coin_balance')
      .update({ silver_coins: balance.silver - 5, gold_coins: balance.gold + 1 })
      .eq('student_id', student.id)
    const { data: bal } = await supabase.from('coin_balance').select('silver_coins, gold_coins').eq('student_id', student.id).single()
    if (bal) setBalance({ silver: bal.silver_coins, gold: bal.gold_coins })
    setConverting(false)
    setConvertSuccess(true)
    setTimeout(() => setConvertSuccess(false), 3000)
  }

  const handleGacha = async () => {
    if (!student || balance.silver < 2 || gachaPhase !== 'idle' || gachaUsedToday) return
    setGachaPhase('spinning')
    const isGold = Math.random() < 0.2
    await new Promise(r => setTimeout(r, 2500))
    const newSilver = balance.silver - 2 + (isGold ? 0 : 1)
    const newGold = balance.gold + (isGold ? 1 : 0)
    await supabase.from('coin_balance').update({ silver_coins: newSilver, gold_coins: newGold }).eq('student_id', student.id)
    const today = new Date().toLocaleDateString('ja-JP')
    localStorage.setItem(`miyachallenge_${student.id}`, today)
    setGachaResult(isGold ? 'gold' : 'silver')
    setGachaPhase('result')
    setGachaUsedToday(true)
    setBalance({ silver: newSilver, gold: newGold })
  }

  // ---- Post-signup sibling registration UI ----
  if (!student && postSignupStudent) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-blue-50 to-purple-50 p-4">
        <div className="w-full max-w-md">
          {/* Header */}
          <div className="bg-gradient-to-br from-blue-400 to-purple-500 rounded-3xl p-6 mb-4 text-center text-white shadow-xl">
            <div className="text-5xl mb-2">🎉</div>
            <h1 className="text-2xl font-bold">{postSignupStudent.name} を登録しました！</h1>
            {registeredSiblings.length > 0 && (
              <p className="text-white/80 text-sm mt-2">
                きょうだい: {registeredSiblings.join('・')} も登録済み ✅
              </p>
            )}
          </div>

          {sibStep === 'prompt' && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white rounded-2xl shadow-lg p-6 space-y-4"
            >
              <p className="font-bold text-gray-700 text-center">
                {registeredSiblings.length === 0
                  ? 'きょうだいがいますか？'
                  : 'さらにきょうだいがいますか？'}
              </p>
              <p className="text-xs text-gray-400 text-center">
                登録すると、保護者が一括で確認できます
              </p>
              <div className="flex gap-3">
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setSibStep('form')}
                  className="flex-1 py-3 rounded-xl border-2 border-teal-400 text-teal-600 font-bold text-sm"
                >
                  いる → 登録する
                </motion.button>
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  onClick={completeSignup}
                  className="flex-1 py-3 rounded-xl bg-gradient-to-r from-blue-400 to-purple-500 text-white font-bold text-sm"
                >
                  {registeredSiblings.length === 0 ? 'いない → 完了' : 'これで完了'}
                </motion.button>
              </div>
            </motion.div>
          )}

          {sibStep === 'form' && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white rounded-2xl shadow-lg p-6 space-y-4"
            >
              <h2 className="font-bold text-gray-700">👶 きょうだいの登録</h2>
              <p className="text-xs text-gray-400 -mt-1">すでに登録済みのきょうだいでも、名前と生年月日を入力すれば紐づけできます。</p>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">なまえ</label>
                <input
                  type="text"
                  value={sibForm.name}
                  onChange={e => setSibForm(f => ({ ...f, name: e.target.value }))}
                  className="w-full border border-gray-300 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-purple-400"
                  placeholder="田中 花子"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">生年月日（8桁）</label>
                <input
                  type="text"
                  value={sibForm.birthdate}
                  onChange={e => setSibForm(f => ({ ...f, birthdate: e.target.value.replace(/\D/g, '').slice(0, 8) }))}
                  className="w-full border border-gray-300 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-purple-400 tracking-widest"
                  placeholder="例：20060412"
                  maxLength={8}
                  inputMode="numeric"
                />
                <p className="text-xs text-gray-400 mt-1">西暦で入力（2006年4月12日 → 20060412）</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">校舎</label>
                <select
                  value={sibForm.school}
                  onChange={e => setSibForm(f => ({ ...f, school: e.target.value }))}
                  className="w-full border border-gray-300 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-purple-400"
                >
                  <option value="">校舎を選んでください（省略で同じ校舎）</option>
                  {SCHOOLS.map(s => (
                    <option key={s.value} value={s.value}>{s.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">学年</label>
                <select
                  value={sibForm.grade}
                  onChange={e => setSibForm(f => ({ ...f, grade: e.target.value }))}
                  className="w-full border border-gray-300 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-purple-400"
                >
                  <option value="">学年を選んでください</option>
                  <option value="小1">小学1年生</option>
                  <option value="小2">小学2年生</option>
                  <option value="小3">小学3年生</option>
                  <option value="小4">小学4年生</option>
                  <option value="小5">小学5年生</option>
                  <option value="小6">小学6年生</option>
                </select>
              </div>

              {sibFormError && (
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="text-red-500 text-sm bg-red-50 p-3 rounded-xl"
                >
                  {sibFormError}
                </motion.p>
              )}

              <div className="flex gap-3">
                <button
                  onClick={() => { setSibStep('prompt'); setSibFormError('') }}
                  className="flex-1 py-3 rounded-xl border border-gray-300 text-gray-500 text-sm font-medium"
                >
                  戻る
                </button>
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  onClick={handleSiblingRegister}
                  disabled={sibFormLoading || !sibForm.name.trim() || sibForm.birthdate.length < 8}
                  className="flex-1 py-3 rounded-xl bg-gradient-to-r from-blue-400 to-purple-500 text-white font-bold text-sm disabled:opacity-50"
                >
                  {sibFormLoading ? '登録中...' : '登録する'}
                </motion.button>
              </div>
            </motion.div>
          )}
        </div>
      </div>
    )
  }

  // ---- Normal login ----
  if (!student) {
    return <LoginForm role="child" onLogin={handleLogin} onSignUp={handleSignUp} />
  }

  const currentLevel = getLevel(printCount)
  const nextLevel = currentLevel.next !== null ? LEVELS.find(l => l.min === currentLevel.next) : null
  const progress = nextLevel
    ? ((printCount - currentLevel.min) / (currentLevel.next! - currentLevel.min)) * 100
    : 100

  const tabs: { id: Tab; label: string; emoji: string }[] = [
    { id: 'home', label: 'ホーム', emoji: '🏠' },
    { id: 'ranking', label: 'ランキング', emoji: '🏆' },
    { id: 'bonus', label: 'ボーナス', emoji: '🎯' },
    { id: 'gacha', label: 'ミヤチャレ', emoji: '🎰' },
  ]

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50 to-purple-50 pb-24">
      <div className="bg-gradient-to-r from-blue-400 to-purple-500 p-4 text-white">
        <div className="flex justify-between items-center">
          <div>
            <Link href="/" className="text-white/70 text-xs flex items-center gap-1 mb-1">← TOPへ戻る</Link>
            <p className="text-sm text-white/80">{student.school ? getSchoolLabel(student.school) : ''} こんにちは！</p>
            <h1 className="text-xl font-bold">{student.name} さん</h1>
          </div>
          <button onClick={handleSignOut} className="text-white/70 text-sm">ログアウト</button>
        </div>
      </div>

      <div className="p-4">
        {tab === 'home' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">

            {/* キャラクターカード */}
            <div className={`bg-gradient-to-br ${currentLevel.bg} rounded-3xl p-6 shadow-lg text-center`}>
              <p className="text-xs font-bold text-gray-500 mb-1">Lv. {currentLevel.level}</p>
              <motion.div
                key={currentLevel.emoji}
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 200, damping: 12 }}
              >
                <motion.p
                  className="text-8xl mb-2 select-none"
                  animate={{ y: [0, -8, 0] }}
                  transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
                >
                  {currentLevel.emoji}
                </motion.p>
              </motion.div>
              <p className={`text-xl font-bold bg-gradient-to-r ${currentLevel.color} bg-clip-text text-transparent`}>
                {currentLevel.name}
              </p>
              <p className="text-sm text-gray-500 mt-1">課題・宿題提出 {printCount}枚</p>

              <div className="mt-4">
                <div className="flex justify-between text-xs text-gray-400 mb-1">
                  <span>Lv.{currentLevel.level}</span>
                  {nextLevel ? (
                    <span>次のレベルまで あと{currentLevel.next! - printCount}枚！</span>
                  ) : (
                    <span>👑 最高レベル達成！</span>
                  )}
                  {nextLevel && <span>Lv.{currentLevel.level + 1}</span>}
                </div>
                <div className="h-4 bg-gray-200 rounded-full overflow-hidden">
                  <motion.div
                    className={`h-full rounded-full bg-gradient-to-r ${currentLevel.color}`}
                    initial={{ width: 0 }}
                    animate={{ width: `${progress}%` }}
                    transition={{ duration: 0.8, ease: 'easeOut' }}
                  />
                </div>
              </div>

              {nextLevel && (
                <p className="text-xs text-gray-400 mt-2">
                  次は {nextLevel.emoji} <span className="font-medium">{nextLevel.name}</span> に進化！
                </p>
              )}
            </div>

            {/* コイン残高 */}
            <div>
              <h2 className="text-base font-bold mb-1 text-gray-700">🪙 コイン残高</h2>
              <p className="text-xs text-gray-400 mb-1">🥈シルバー＝1点　🥇ゴールド＝5点</p>
              <CoinDisplay {...balance} />
            </div>

            {/* コイン変換 */}
            <div className="bg-white rounded-2xl shadow p-4 space-y-3">
              <p className="font-bold text-gray-700">🔄 コイン変換</p>
              <p className="text-sm text-gray-500">🥈 シルバー5枚 → 🥇 ゴールド1枚に変換できるよ！</p>
              <div className="flex items-center justify-between bg-gray-50 rounded-xl px-4 py-2 text-sm text-gray-600">
                <span>変換できる回数</span>
                <span className="font-bold text-lg">{Math.floor(balance.silver / 5)} 回</span>
              </div>
              <AnimatePresence>
                {convertSuccess && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    className="bg-yellow-50 border border-yellow-200 rounded-xl p-3 text-center"
                  >
                    <p className="text-yellow-700 font-bold">🥇 ゴールドコイン+1枚！</p>
                  </motion.div>
                )}
              </AnimatePresence>
              <motion.button
                whileTap={{ scale: 0.95 }}
                onClick={handleConvert}
                disabled={balance.silver < 5 || converting}
                className="w-full py-3 rounded-xl font-bold text-white bg-gradient-to-r from-yellow-400 to-orange-400 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {converting ? '変換中...' : '🥈×5 → 🥇×1 に変換する'}
              </motion.button>
              {balance.silver < 5 && (
                <p className="text-center text-xs text-gray-400">あと {5 - balance.silver} 枚でシルバーが変換できるよ！</p>
              )}
            </div>

            {/* コインのもらいかた */}
            <div className="bg-white rounded-2xl shadow p-4 text-sm text-gray-600 space-y-1">
              <p className="font-bold text-gray-700 mb-2">📖 コインのもらいかた</p>
              <p>📄 課題・宿題1枚提出 → 🥈 シルバーコイン1枚</p>
              <p>🏅 がんばったで賞1回 → 🥈 シルバーコイン1枚</p>
              <p>🎯 お手伝い3つ完了 → 🥇 ゴールドコイン1枚</p>
            </div>

            <AnimatePresence>
              {levelUp && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  className="fixed inset-0 z-50 flex items-center justify-center bg-black/60"
                  onClick={() => setLevelUp(false)}
                >
                  <div className="bg-white rounded-3xl p-8 text-center shadow-2xl mx-6">
                    <p className="text-6xl mb-3">{currentLevel.emoji}</p>
                    <p className="text-2xl font-bold text-purple-600">レベルアップ！</p>
                    <p className="text-lg font-bold mt-1">{currentLevel.name}</p>
                    <p className="text-gray-400 text-sm mt-2">タップで閉じる</p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}

        {tab === 'ranking' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <h2 className="text-lg font-bold mb-1">🏆 {student.school ? getSchoolLabel(student.school) : 'みずほ台校舎'}ランキング</h2>
            <p className="text-xs text-gray-400 mb-3">🥈1点・🥇5点の合計で順位が決まるよ！</p>
            <RankingList entries={ranking} currentStudentId={student.id} />
          </motion.div>
        )}

        {tab === 'bonus' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <h2 className="text-lg font-bold mb-1">🎯 ボーナスチャンス</h2>
            {chores.length === 0 ? (
              <div className="bg-white rounded-2xl p-6 text-center text-gray-400 shadow space-y-2">
                <p className="text-3xl">🏠</p>
                <p className="font-medium">まだお手伝いが設定されていません</p>
                <p className="text-sm">保護者の方に「ミッションの設定」をお願いしよう！</p>
              </div>
            ) : (
              <BonusChallengeCard chores={chores} />
            )}
          </motion.div>
        )}

        {tab === 'gacha' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
            <div className="text-center">
              <h2 className="text-2xl font-bold bg-gradient-to-r from-purple-500 to-pink-500 bg-clip-text text-transparent">🎰 ミヤチャレンジ</h2>
              <p className="text-sm text-gray-500 mt-1">🥈シルバー2枚でチャレンジ！1日1回まで</p>
            </div>

            <div className="flex gap-3">
              <div className="flex-1 bg-white rounded-2xl shadow p-4 text-center">
                <p className="text-3xl mb-1">🥈</p>
                <p className="text-2xl font-bold text-gray-700">80%</p>
                <p className="text-xs text-gray-400 mt-1">シルバー+1枚</p>
              </div>
              <div className="flex-1 bg-gradient-to-br from-yellow-50 to-orange-50 rounded-2xl shadow p-4 text-center border-2 border-yellow-300">
                <p className="text-3xl mb-1">🥇</p>
                <p className="text-2xl font-bold text-yellow-600">20%</p>
                <p className="text-xs text-orange-500 mt-1 font-medium">ゴールド+1枚✨</p>
              </div>
            </div>

            <div className="bg-white rounded-3xl shadow-lg min-h-[180px] flex items-center justify-center p-6">
              <AnimatePresence mode="wait">
                {gachaPhase === 'idle' && (
                  <motion.div key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center">
                    <motion.p
                      className="text-8xl select-none"
                      animate={{ rotate: [-5, 5, -5] }}
                      transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
                    >🎰</motion.p>
                    <p className="text-gray-400 text-sm mt-3">ボタンを押してチャレンジ！</p>
                  </motion.div>
                )}

                {gachaPhase === 'spinning' && (
                  <motion.div key="spinning" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center">
                    <motion.p
                      className="text-8xl select-none"
                      animate={{ scale: [1, 1.3, 0.9, 1.2, 1], rotate: [0, 15, -15, 10, 0] }}
                      transition={{ duration: 0.5, repeat: Infinity }}
                    >❓</motion.p>
                    <motion.p
                      className="text-gray-500 font-bold mt-3"
                      animate={{ opacity: [1, 0.3, 1] }}
                      transition={{ duration: 0.6, repeat: Infinity }}
                    >チャレンジ中...！</motion.p>
                  </motion.div>
                )}

                {gachaPhase === 'result' && gachaResult === 'silver' && (
                  <motion.div
                    key="silver"
                    initial={{ scale: 0, rotate: -180 }}
                    animate={{ scale: 1, rotate: 0 }}
                    transition={{ type: 'spring', stiffness: 200, damping: 12 }}
                    className="text-center"
                  >
                    <p className="text-8xl mb-2">🥈</p>
                    <p className="text-xl font-bold text-gray-700">シルバーコイン+1枚！</p>
                    <p className="text-sm text-gray-400 mt-1">また明日もチャレンジしよう！</p>
                  </motion.div>
                )}

                {gachaPhase === 'result' && gachaResult === 'gold' && (
                  <motion.div key="gold" className="text-center">
                    <motion.p
                      className="text-8xl mb-2"
                      initial={{ scale: 0 }}
                      animate={{ scale: [0, 1.4, 0.9, 1.1, 1] }}
                      transition={{ duration: 0.8 }}
                    >🥇</motion.p>
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.5 }}
                    >
                      <p className="text-2xl font-bold text-yellow-500">ゴールドコイン+1枚！！</p>
                      <p className="text-sm text-orange-400 font-bold mt-1">🎊 やったー！レアあたり！！</p>
                      <motion.p
                        className="text-2xl mt-2"
                        animate={{ opacity: [0, 1, 0] }}
                        transition={{ duration: 1, repeat: 3 }}
                      >✨🌟✨</motion.p>
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="bg-gray-50 rounded-xl px-4 py-2 flex justify-between text-sm text-gray-600">
              <span>現在のシルバーコイン</span>
              <span className="font-bold">{balance.silver}枚</span>
            </div>

            {gachaUsedToday ? (
              <div className="bg-purple-50 border border-purple-200 rounded-2xl p-5 text-center space-y-1">
                <p className="text-3xl">🌙</p>
                <p className="font-bold text-purple-600">今日のチャレンジは終わったよ！</p>
                <p className="text-sm text-gray-400">また明日チャレンジしよう</p>
              </div>
            ) : (
              <motion.button
                whileTap={{ scale: 0.95 }}
                onClick={handleGacha}
                disabled={balance.silver < 2 || gachaPhase === 'spinning'}
                className="w-full py-5 rounded-2xl font-bold text-white text-xl bg-gradient-to-r from-purple-500 to-pink-500 disabled:opacity-40 shadow-xl"
              >
                {gachaPhase === 'spinning' ? '🎰 チャレンジ中...！' : '🎰 チャレンジ！（🥈×2）'}
              </motion.button>
            )}
            {!gachaUsedToday && balance.silver < 2 && (
              <p className="text-center text-xs text-gray-400">シルバーコインが2枚必要だよ！あと{2 - balance.silver}枚！</p>
            )}
          </motion.div>
        )}
      </div>

      <div className="fixed bottom-0 left-0 right-0 bg-white border-t flex">
        {tabs.map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex-1 py-3 flex flex-col items-center text-xs ${tab === t.id ? 'text-purple-600' : 'text-gray-400'}`}
          >
            <span className="text-xl">{t.emoji}</span>
            {t.label}
          </button>
        ))}
      </div>
    </div>
  )
}

function getWeekStart(): string {
  const now = new Date()
  const day = now.getDay()
  const diff = now.getDate() - day + (day === 0 ? -6 : 1)
  const monday = new Date(now.setDate(diff))
  return monday.toISOString().split('T')[0]
}
