'use client'

import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { playApproveSound, playCoinSound } from '@/lib/sounds'
import RankingList from '@/components/RankingList'
import ImageLightbox from '@/components/ImageLightbox'
import { SCHOOLS, getSchoolLabel } from '@/lib/schools'
import { buildRanking, type RankingEntry } from '@/lib/ranking'

type Tab = 'ranking' | 'award' | 'exchange' | 'submissions' | 'missions' | 'students'

interface Student {
  id: string
  name: string
  grade: string
  school: string
}

interface PrintSubmission {
  id: string
  student_id: string
  image_url: string
  status: string
  submitted_at: string
  studentName?: string
}

interface MissionItem {
  title: string
  completed: boolean
}

const SCHOOL_PASSWORD = process.env.NEXT_PUBLIC_SCHOOL_PASSWORD ?? ''

function getWeekStart(): string {
  const now = new Date()
  const day = now.getDay()
  const diff = now.getDate() - day + (day === 0 ? -6 : 1)
  const monday = new Date(now.setDate(diff))
  return monday.toISOString().split('T')[0]
}

function PasswordGate({ onAuth }: { onAuth: () => void }) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (password === SCHOOL_PASSWORD) {
      onAuth()
    } else {
      setError('パスワードが正しくありません')
      setPassword('')
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md"
      >
        <div className="bg-gradient-to-br from-orange-400 to-red-500 rounded-3xl p-6 mb-4 text-center text-white shadow-xl">
          <div className="text-5xl mb-2">👩‍🏫</div>
          <h1 className="text-2xl font-bold">先生用ログイン</h1>
          <p className="text-white/80 text-sm mt-1">小学部アプリ</p>
        </div>

        <div className="bg-white rounded-2xl shadow-lg p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">パスワード</label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="w-full border border-gray-300 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-orange-400"
                placeholder="••••••••••••"
                required
                autoFocus
              />
            </div>

            {error && (
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="text-red-500 text-sm bg-red-50 p-3 rounded-xl"
              >
                {error}
              </motion.p>
            )}

            <motion.button
              whileTap={{ scale: 0.97 }}
              type="submit"
              className="w-full bg-gradient-to-r from-orange-400 to-red-500 text-white font-bold py-3 rounded-xl shadow-lg"
            >
              ログイン
            </motion.button>
          </form>
        </div>
      </motion.div>
    </div>
  )
}

export default function SchoolPage() {
  const [authenticated, setAuthenticated] = useState(false)
  const [selectedSchool, setSelectedSchool] = useState<string>(SCHOOLS[0].value)
  const [ranking, setRanking] = useState<RankingEntry[]>([])
  const [students, setStudents] = useState<Student[]>([])
  const [submissions, setSubmissions] = useState<PrintSubmission[]>([])
  const [missionStatus, setMissionStatus] = useState<Record<string, MissionItem[]>>({})
  const [tab, setTab] = useState<Tab>('ranking')
  const [selectedStudent, setSelectedStudent] = useState<string>('')
  const [stampSuccess, setStampSuccess] = useState(false)
  const [exchangeStudent, setExchangeStudent] = useState<string>('')
  const [exchangeBalance, setExchangeBalance] = useState<{ silver: number; gold: number } | null>(null)
  const [exchangeSilver, setExchangeSilver] = useState(0)
  const [exchangeGold, setExchangeGold] = useState(0)
  const [exchangeResult, setExchangeResult] = useState<{ ok: boolean; message: string } | null>(null)
  const [confirmExchange, setConfirmExchange] = useState(false)
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null)
  const [deleteTargetId, setDeleteTargetId] = useState<string>('')
  const [deleteConfirmText, setDeleteConfirmText] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  const loadData = useCallback(async (school: string) => {
    const { data: studentData } = await supabase
      .from('students')
      .select('*')
      .eq('school', school)
    setStudents(studentData || [])
    setSelectedStudent('')
    setExchangeStudent('')

    if (studentData && studentData.length > 0) {
      const ids = studentData.map(s => s.id)
      const { data: rankData } = await supabase
        .from('coin_balance')
        .select('student_id, silver_coins, gold_coins')
        .in('student_id', ids)

      if (rankData) {
        const nameMap = Object.fromEntries(studentData.map(s => [s.id, s.name]))
        setRanking(buildRanking(rankData, nameMap))
      }

      const { data: subs } = await supabase
        .from('print_submissions')
        .select('*')
        .in('student_id', ids)
        .order('submitted_at', { ascending: false })
        .limit(30)
      const nameMap = Object.fromEntries(studentData.map(s => [s.id, s.name]))
      setSubmissions((subs || []).map(s => ({ ...s, studentName: nameMap[s.student_id] })))

      const weekStart = getWeekStart()
      const { data: challenges } = await supabase
        .from('rainbow_challenges')
        .select('student_id, chore_id_1, chore_id_2, chore_id_3, chore_1_complete, chore_2_complete, chore_3_complete')
        .in('student_id', ids)
        .eq('started_at', weekStart)

      const choreIds = Array.from(
        new Set((challenges || []).flatMap(c => [c.chore_id_1, c.chore_id_2, c.chore_id_3]).filter(Boolean))
      )
      let titleMap: Record<string, string> = {}
      if (choreIds.length > 0) {
        const { data: tpls } = await supabase.from('chore_templates').select('id, chore_name').in('id', choreIds)
        titleMap = Object.fromEntries((tpls || []).map((t: { id: string; chore_name: string }) => [t.id, t.chore_name]))
      }
      const missionMap: Record<string, MissionItem[]> = {}
      for (const c of challenges || []) {
        const list: MissionItem[] = []
        if (c.chore_id_1 && titleMap[c.chore_id_1]) list.push({ title: titleMap[c.chore_id_1], completed: c.chore_1_complete || false })
        if (c.chore_id_2 && titleMap[c.chore_id_2]) list.push({ title: titleMap[c.chore_id_2], completed: c.chore_2_complete || false })
        if (c.chore_id_3 && titleMap[c.chore_id_3]) list.push({ title: titleMap[c.chore_id_3], completed: c.chore_3_complete || false })
        missionMap[c.student_id] = list
      }
      setMissionStatus(missionMap)
    } else {
      setRanking([])
      setSubmissions([])
      setMissionStatus({})
    }
  }, [])

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const auth = sessionStorage.getItem('school_auth')
      if (auth === '1') setAuthenticated(true)
    }
  }, [])

  useEffect(() => {
    if (authenticated) loadData(selectedSchool)
  }, [authenticated, selectedSchool, loadData])

  useEffect(() => {
    if (!exchangeStudent) { setExchangeBalance(null); setConfirmExchange(false); setExchangeSilver(0); setExchangeGold(0); return }
    supabase.from('coin_balance').select('silver_coins, gold_coins').eq('student_id', exchangeStudent).single()
      .then(({ data }) => setExchangeBalance(data ? { silver: data.silver_coins, gold: data.gold_coins } : null))
    setConfirmExchange(false)
    setExchangeResult(null)
    setExchangeSilver(0)
    setExchangeGold(0)
  }, [exchangeStudent])

  const handleAuth = () => {
    sessionStorage.setItem('school_auth', '1')
    setAuthenticated(true)
  }

  const handleSignOut = () => {
    sessionStorage.removeItem('school_auth')
    setAuthenticated(false)
  }

  const handleStamp = async () => {
    if (!selectedStudent) return
    const { error: rpcError } = await supabase.rpc('increment_coin', { p_student_id: selectedStudent, p_type: 'silver', p_amount: 1 })
    if (rpcError) {
      await supabase.from('coin_history').insert({
        student_id: selectedStudent,
        amount: 1,
        type: 'silver',
        reason: 'がんばったで賞',
      })
    }
    await playApproveSound()
    setStampSuccess(true)
    setTimeout(() => setStampSuccess(false), 3000)
    loadData(selectedSchool)
  }

  const handleExchange = async () => {
    if (!exchangeStudent || !exchangeBalance) return
    if (exchangeSilver === 0 && exchangeGold === 0) return
    const newSilver = exchangeBalance.silver - exchangeSilver
    const newGold = exchangeBalance.gold - exchangeGold
    const { error } = await supabase
      .from('coin_balance')
      .update({ silver_coins: newSilver, gold_coins: newGold })
      .eq('student_id', exchangeStudent)
    if (error) {
      setExchangeResult({ ok: false, message: '換金に失敗しました。もう一度お試しください。' })
      return
    }
    await supabase.from('coin_history').insert({
      student_id: exchangeStudent,
      amount: -(exchangeSilver + exchangeGold * 5),
      type: 'silver',
      reason: `換金: 🥈${exchangeSilver}枚・🥇${exchangeGold}枚`,
    })
    await playCoinSound()
    setExchangeResult({ ok: true, message: `換金完了！🥈${exchangeSilver}枚・🥇${exchangeGold}枚を換金しました` })
    setExchangeBalance({ silver: newSilver, gold: newGold })
    setExchangeSilver(0)
    setExchangeGold(0)
    setConfirmExchange(false)
    loadData(selectedSchool)
  }

  const handleDeleteStudent = async (studentId: string) => {
    setDeleting(true)
    setDeleteError('')
    try {
      await Promise.all([
        supabase.from('coin_history').delete().eq('student_id', studentId),
        supabase.from('print_submissions').delete().eq('student_id', studentId),
        supabase.from('chore_templates').delete().eq('student_id', studentId),
        supabase.from('rainbow_challenges').delete().eq('student_id', studentId),
        supabase.from('coin_balance').delete().eq('student_id', studentId),
      ])
      const { error } = await supabase.from('students').delete().eq('id', studentId)
      if (error) {
        setDeleteError(`削除に失敗しました: ${error.message}`)
        return
      }
      setDeleteTargetId('')
      setDeleteConfirmText('')
      loadData(selectedSchool)
    } catch (err) {
      setDeleteError(`エラー: ${err instanceof Error ? err.message : '不明なエラー'}`)
    } finally {
      setDeleting(false)
    }
  }

  if (!authenticated) {
    return <PasswordGate onAuth={handleAuth} />
  }

  const tabs: { id: Tab; label: string; emoji: string }[] = [
    { id: 'ranking', label: 'ランキング', emoji: '🏆' },
    { id: 'award', label: 'がんばったで賞', emoji: '🏅' },
    { id: 'exchange', label: '換金', emoji: '💴' },
    { id: 'submissions', label: '提出一覧', emoji: '📋' },
    { id: 'missions', label: 'ミッション', emoji: '🎯' },
    { id: 'students', label: '生徒管理', emoji: '👤' },
  ]

  return (
    <div className="min-h-screen bg-gradient-to-b from-orange-50 to-red-50 pb-24">
      <div className="bg-gradient-to-r from-orange-400 to-red-500 p-4 text-white">
        <div className="flex justify-between items-center">
          <div>
            <Link href="/" className="text-white/70 text-xs flex items-center gap-1 mb-1">← TOPへ戻る</Link>
            <p className="text-sm text-white/80">先生用画面</p>
            <h1 className="text-xl font-bold">{getSchoolLabel(selectedSchool)} 管理</h1>
          </div>
          <button onClick={handleSignOut} className="text-white/70 text-sm">ログアウト</button>
        </div>

        {/* 校舎切り替え */}
        <div className="flex gap-2 mt-3 overflow-x-auto pb-1">
          {SCHOOLS.map(s => (
            <button
              key={s.value}
              onClick={() => {
                setSelectedSchool(s.value)
                setTab('ranking')
                setStampSuccess(false)
                setExchangeResult(null)
              }}
              className={`flex-shrink-0 px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                selectedSchool === s.value
                  ? 'bg-white text-orange-600'
                  : 'bg-white/20 text-white/80'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="p-4">
        <AnimatePresence mode="wait">
          {tab === 'ranking' && (
            <motion.div key="ranking" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <h2 className="text-lg font-bold mb-1">🏆 {getSchoolLabel(selectedSchool)}ランキング</h2>
              <p className="text-xs text-gray-400 mb-3">🥈シルバー1点・🥇ゴールド5点の合計</p>
              {ranking.length === 0 ? (
                <div className="bg-white rounded-2xl p-8 text-center text-gray-400 shadow">
                  <p className="text-3xl mb-2">👥</p>
                  <p>この校舎の生徒がまだいません</p>
                </div>
              ) : (
                <RankingList entries={ranking} />
              )}
            </motion.div>
          )}

          {tab === 'award' && (
            <motion.div key="award" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <h2 className="text-lg font-bold mb-1">🏅 がんばったで賞</h2>
              <p className="text-xs text-gray-400 mb-3">シルバーコイン1枚を付与します</p>
              <div className="bg-white rounded-2xl shadow p-4 space-y-4">
                <select
                  value={selectedStudent}
                  onChange={e => { setSelectedStudent(e.target.value); setStampSuccess(false) }}
                  className="w-full border rounded-xl px-3 py-3 text-base"
                >
                  <option value="">生徒を選んでください</option>
                  {students.map(s => (
                    <option key={s.id} value={s.id}>{s.name}（{s.grade}）</option>
                  ))}
                </select>

                <AnimatePresence>
                  {stampSuccess && (
                    <motion.div
                      key="stamp"
                      initial={{ scale: 0, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0, opacity: 0 }}
                      className="text-center py-4 bg-yellow-50 rounded-xl"
                    >
                      <div className="text-6xl mb-2">🏅</div>
                      <p className="text-orange-500 font-bold text-xl">よくがんばりました！</p>
                      <p className="text-sm text-gray-500 mt-1">シルバーコイン1枚を付与しました</p>
                    </motion.div>
                  )}
                </AnimatePresence>

                <motion.button
                  whileTap={{ scale: 0.95 }}
                  onClick={handleStamp}
                  disabled={!selectedStudent}
                  className="w-full bg-gradient-to-r from-orange-400 to-red-500 text-white font-bold py-5 rounded-xl disabled:opacity-50 text-xl shadow-lg"
                >
                  🏅 がんばったで賞を渡す！
                </motion.button>
              </div>
            </motion.div>
          )}

          {tab === 'exchange' && (
            <motion.div key="exchange" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <h2 className="text-lg font-bold mb-1">💴 換金</h2>
              <p className="text-xs text-gray-400 mb-3">実際にコインを渡したら、その枚数分を差し引いてください</p>
              <div className="bg-white rounded-2xl shadow p-4 space-y-4">
                <select
                  value={exchangeStudent}
                  onChange={e => setExchangeStudent(e.target.value)}
                  className="w-full border rounded-xl px-3 py-3 text-base"
                >
                  <option value="">生徒を選んでください</option>
                  {ranking.map(r => (
                    <option key={r.student_id} value={r.student_id}>
                      {r.name}（🥈{r.silver}枚・🥇{r.gold}枚）
                    </option>
                  ))}
                </select>

                {exchangeBalance && (
                  <>
                    <div className="bg-gray-50 rounded-xl px-4 py-3 space-y-1 text-sm">
                      <p className="font-medium text-gray-500 text-xs mb-1">現在の残高</p>
                      <p>🥈 シルバーコイン: <span className="font-bold text-base">{exchangeBalance.silver}枚</span></p>
                      <p>🥇 ゴールドコイン: <span className="font-bold text-base">{exchangeBalance.gold}枚</span></p>
                    </div>

                    <div className="space-y-3">
                      <p className="font-medium text-gray-700 text-sm">換金するコイン枚数</p>

                      <div className="flex items-center justify-between bg-gray-50 rounded-xl px-4 py-3">
                        <span className="text-sm font-medium">🥈 シルバー</span>
                        <div className="flex items-center gap-3">
                          <button
                            onClick={() => setExchangeSilver(Math.max(0, exchangeSilver - 1))}
                            className="w-9 h-9 rounded-full bg-gray-200 text-gray-700 font-bold text-lg flex items-center justify-center"
                          >－</button>
                          <span className="w-8 text-center font-bold text-lg">{exchangeSilver}</span>
                          <button
                            onClick={() => setExchangeSilver(Math.min(exchangeBalance.silver, exchangeSilver + 1))}
                            className="w-9 h-9 rounded-full bg-orange-400 text-white font-bold text-lg flex items-center justify-center"
                          >＋</button>
                          <span className="text-sm text-gray-400">枚</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between bg-gray-50 rounded-xl px-4 py-3">
                        <span className="text-sm font-medium">🥇 ゴールド</span>
                        <div className="flex items-center gap-3">
                          <button
                            onClick={() => setExchangeGold(Math.max(0, exchangeGold - 1))}
                            className="w-9 h-9 rounded-full bg-gray-200 text-gray-700 font-bold text-lg flex items-center justify-center"
                          >－</button>
                          <span className="w-8 text-center font-bold text-lg">{exchangeGold}</span>
                          <button
                            onClick={() => setExchangeGold(Math.min(exchangeBalance.gold, exchangeGold + 1))}
                            className="w-9 h-9 rounded-full bg-yellow-400 text-white font-bold text-lg flex items-center justify-center"
                          >＋</button>
                          <span className="text-sm text-gray-400">枚</span>
                        </div>
                      </div>

                      {(exchangeSilver > 0 || exchangeGold > 0) && (
                        <div className="bg-orange-50 border border-orange-200 rounded-xl px-4 py-2 text-sm text-orange-700">
                          換金後の残高 → 🥈{exchangeBalance.silver - exchangeSilver}枚・🥇{exchangeBalance.gold - exchangeGold}枚
                        </div>
                      )}
                    </div>
                  </>
                )}

                <AnimatePresence>
                  {exchangeResult && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className={`rounded-xl p-3 text-sm font-medium text-center ${exchangeResult.ok ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600'}`}
                    >
                      {exchangeResult.ok ? '✅ ' : '❌ '}{exchangeResult.message}
                    </motion.div>
                  )}
                </AnimatePresence>

                {!confirmExchange ? (
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    onClick={() => setConfirmExchange(true)}
                    disabled={!exchangeStudent || (exchangeSilver === 0 && exchangeGold === 0)}
                    className="w-full bg-gradient-to-r from-orange-400 to-red-500 text-white font-bold py-3 rounded-xl disabled:opacity-40"
                  >
                    💴 換金する
                  </motion.button>
                ) : (
                  <div className="space-y-2">
                    <p className="text-center text-sm text-orange-600 font-medium">
                      🥈{exchangeSilver}枚・🥇{exchangeGold}枚を差し引きますか？
                    </p>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setConfirmExchange(false)}
                        className="flex-1 border border-gray-300 text-gray-600 font-bold py-3 rounded-xl"
                      >
                        キャンセル
                      </button>
                      <motion.button
                        whileTap={{ scale: 0.97 }}
                        onClick={handleExchange}
                        className="flex-1 bg-orange-500 text-white font-bold py-3 rounded-xl"
                      >
                        換金実行
                      </motion.button>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {tab === 'submissions' && (
            <motion.div key="submissions" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <h2 className="text-lg font-bold mb-1">📋 プリント提出一覧</h2>
              <p className="text-xs text-gray-400 mb-3">{getSchoolLabel(selectedSchool)} · 最新30件</p>
              {submissions.length === 0 ? (
                <div className="bg-white rounded-2xl p-8 text-center text-gray-400 shadow">
                  提出されたプリントはありません
                </div>
              ) : (
                <div className="space-y-3">
                  {submissions.map(sub => (
                    <div key={sub.id} className="bg-white rounded-xl shadow p-3 flex gap-3 items-center">
                      <button onClick={() => setLightboxUrl(sub.image_url)} className="flex-shrink-0">
                        <img src={sub.image_url} alt="" className="w-16 h-16 object-cover rounded-lg" />
                      </button>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate">{sub.studentName}</p>
                        <p className="text-xs text-gray-400">{new Date(sub.submitted_at).toLocaleString('ja-JP')}</p>
                        <span className={`inline-block text-xs px-2 py-0.5 rounded-full mt-1 ${
                          sub.status === 'approved' ? 'bg-green-100 text-green-700' :
                          sub.status === 'rejected' ? 'bg-red-100 text-red-700' :
                          'bg-yellow-100 text-yellow-700'
                        }`}>
                          {sub.status === 'approved' ? '✅ 承認済' : sub.status === 'rejected' ? '❌ 却下' : '⏳ 保護者確認待ち'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          )}

          {tab === 'missions' && (
            <motion.div key="missions" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <h2 className="text-lg font-bold mb-1">🎯 今週のミッション状況</h2>
              <p className="text-xs text-gray-400 mb-3">{getSchoolLabel(selectedSchool)} · 保護者が設定した内容と達成度（閲覧のみ）</p>
              {students.length === 0 ? (
                <div className="bg-white rounded-2xl p-8 text-center text-gray-400 shadow">
                  <p className="text-3xl mb-2">👥</p>
                  <p>この校舎の生徒がまだいません</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {students.map(s => {
                    const missions = missionStatus[s.id] || []
                    const allDone = missions.length > 0 && missions.every(m => m.completed)
                    return (
                      <div key={s.id} className="bg-white rounded-xl shadow p-4">
                        <div className="flex items-center justify-between mb-2">
                          <p className="font-medium">{s.name}（{s.grade}）</p>
                          {allDone && (
                            <span className="text-xs font-medium text-yellow-700 bg-yellow-100 px-2 py-0.5 rounded-full">🏆 達成済み</span>
                          )}
                        </div>
                        {missions.length === 0 ? (
                          <p className="text-xs text-gray-400">ミッション未設定</p>
                        ) : (
                          <div className="space-y-1.5">
                            {missions.map((m, i) => (
                              <div key={i} className="flex items-center gap-2 text-sm">
                                <span>{m.completed ? '✅' : '⬜'}</span>
                                <span className={m.completed ? 'text-green-700' : 'text-gray-600'}>{m.title}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </motion.div>
          )}

          {tab === 'students' && (
            <motion.div key="students" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <h2 className="text-lg font-bold mb-1">👤 生徒管理</h2>
              <p className="text-xs text-gray-400 mb-3">{getSchoolLabel(selectedSchool)} · 削除するとコイン・提出履歴などすべてのデータが失われます</p>
              {students.length === 0 ? (
                <div className="bg-white rounded-2xl p-8 text-center text-gray-400 shadow">
                  <p className="text-3xl mb-2">👥</p>
                  <p>この校舎の生徒がまだいません</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {students.map(s => (
                    <div key={s.id} className="bg-white rounded-xl shadow p-4">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="font-medium">{s.name}</p>
                          <p className="text-xs text-gray-400">{s.grade}</p>
                        </div>
                        {deleteTargetId !== s.id && (
                          <button
                            onClick={() => { setDeleteTargetId(s.id); setDeleteConfirmText(''); setDeleteError('') }}
                            className="text-red-500 text-sm font-medium border border-red-200 rounded-xl px-3 py-2"
                          >
                            🗑️ 削除
                          </button>
                        )}
                      </div>

                      {deleteTargetId === s.id && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          className="mt-3 pt-3 border-t space-y-3"
                        >
                          <p className="text-sm text-red-600 font-medium">
                            本当に「{s.name}」を削除しますか？コイン残高・提出履歴・お手伝いミッションなど全データが失われ、元に戻せません。
                          </p>
                          <div>
                            <label className="block text-xs text-gray-500 mb-1">確認のため生徒の「なまえ」を入力してください</label>
                            <input
                              type="text"
                              value={deleteConfirmText}
                              onChange={e => setDeleteConfirmText(e.target.value)}
                              placeholder={s.name}
                              className="w-full border rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-400"
                            />
                          </div>
                          {deleteError && (
                            <p className="text-red-500 text-xs bg-red-50 p-2 rounded-lg">{deleteError}</p>
                          )}
                          <div className="flex gap-2">
                            <button
                              onClick={() => { setDeleteTargetId(''); setDeleteConfirmText(''); setDeleteError('') }}
                              className="flex-1 border border-gray-300 text-gray-600 font-bold py-2.5 rounded-xl text-sm"
                            >
                              キャンセル
                            </button>
                            <button
                              onClick={() => handleDeleteStudent(s.id)}
                              disabled={deleteConfirmText !== s.name || deleting}
                              className="flex-1 bg-red-500 text-white font-bold py-2.5 rounded-xl text-sm disabled:opacity-40"
                            >
                              {deleting ? '削除中...' : '完全に削除する'}
                            </button>
                          </div>
                        </motion.div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="fixed bottom-0 left-0 right-0 bg-white border-t flex">
        {tabs.map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex-1 py-3 flex flex-col items-center text-xs ${tab === t.id ? 'text-orange-600' : 'text-gray-400'}`}
          >
            <span className="text-xl">{t.emoji}</span>
            {t.label}
          </button>
        ))}
      </div>

      <ImageLightbox src={lightboxUrl} onClose={() => setLightboxUrl(null)} />
    </div>
  )
}
