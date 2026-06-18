'use client'

import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { supabase } from '@/lib/supabase'
import { playApproveSound, playCoinSound } from '@/lib/sounds'
import RankingList from '@/components/RankingList'

type Tab = 'ranking' | 'award' | 'exchange' | 'submissions'

interface Student {
  id: string
  name: string
  grade: string
}

interface RankingEntry {
  rank: number
  name: string
  total_coins: number
  student_id: string
}

interface PrintSubmission {
  id: string
  student_id: string
  image_url: string
  status: string
  submitted_at: string
  studentName?: string
}

const SCHOOL_PASSWORD = 'Cardsystem00'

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
          <div className="text-5xl mb-2">🏫</div>
          <h1 className="text-2xl font-bold">塾スタッフログイン</h1>
          <p className="text-white/80 text-sm mt-1">塾コインアプリ</p>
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
  const [ranking, setRanking] = useState<RankingEntry[]>([])
  const [students, setStudents] = useState<Student[]>([])
  const [submissions, setSubmissions] = useState<PrintSubmission[]>([])
  const [tab, setTab] = useState<Tab>('ranking')
  const [selectedStudent, setSelectedStudent] = useState<string>('')
  const [stampSuccess, setStampSuccess] = useState(false)
  const [exchangeStudent, setExchangeStudent] = useState<string>('')
  const [exchangeAmount, setExchangeAmount] = useState(1)

  const loadData = useCallback(async () => {
    const { data: studentData } = await supabase
      .from('students')
      .select('*')
      .eq('school', 'Mizuhodai')
    setStudents(studentData || [])

    const { data: rankData } = await supabase
      .from('coin_balance')
      .select('student_id, silver, gold, rainbow, rare')
      .order('silver', { ascending: false })

    if (rankData && studentData) {
      const nameMap = Object.fromEntries(studentData.map(s => [s.id, s.name]))
      const ranked = rankData
        .filter(r => nameMap[r.student_id])
        .map((r, i) => ({
          rank: i + 1,
          name: nameMap[r.student_id] || '???',
          total_coins: r.silver + r.gold * 5 + r.rainbow * 10 + r.rare * 20,
          student_id: r.student_id,
        }))
      setRanking(ranked)
    }

    if (studentData) {
      const ids = studentData.map(s => s.id)
      const { data: subs } = await supabase
        .from('print_submissions')
        .select('*')
        .in('student_id', ids)
        .order('submitted_at', { ascending: false })
        .limit(30)
      const nameMap = Object.fromEntries(studentData.map(s => [s.id, s.name]))
      setSubmissions((subs || []).map(s => ({ ...s, studentName: nameMap[s.student_id] })))
    }
  }, [])

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const auth = sessionStorage.getItem('school_auth')
      if (auth === '1') setAuthenticated(true)
    }
  }, [])

  useEffect(() => {
    if (authenticated) loadData()
  }, [authenticated, loadData])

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
    await playApproveSound()
    setStampSuccess(true)
    setTimeout(() => setStampSuccess(false), 2500)
  }

  const handleExchange = async () => {
    if (!exchangeStudent) return
    const { data: bal } = await supabase.from('coin_balance').select('silver').eq('student_id', exchangeStudent).single()
    if (!bal || bal.silver < exchangeAmount) {
      alert('シルバーコインが足りません')
      return
    }
    await supabase.from('coin_balance').update({ silver: bal.silver - exchangeAmount }).eq('student_id', exchangeStudent)
    await supabase.from('coin_history').insert({
      student_id: exchangeStudent,
      amount: -exchangeAmount,
      type: 'silver',
      reason: 'コイン交換（景品）',
    })
    await playCoinSound()
    alert(`${exchangeAmount}枚のシルバーコインを交換しました！`)
    loadData()
  }

  if (!authenticated) {
    return <PasswordGate onAuth={handleAuth} />
  }

  const tabs: { id: Tab; label: string; emoji: string }[] = [
    { id: 'ranking', label: 'ランキング', emoji: '🏆' },
    { id: 'award', label: 'がんばったで賞', emoji: '🏅' },
    { id: 'exchange', label: 'コイン交換', emoji: '🎁' },
    { id: 'submissions', label: '提出一覧', emoji: '📋' },
  ]

  return (
    <div className="min-h-screen bg-gradient-to-b from-orange-50 to-red-50 pb-24">
      <div className="bg-gradient-to-r from-orange-400 to-red-500 p-4 text-white">
        <div className="flex justify-between items-center">
          <div>
            <p className="text-sm text-white/80">塾スタッフ画面</p>
            <h1 className="text-xl font-bold">みずほ台 管理</h1>
          </div>
          <button onClick={handleSignOut} className="text-white/70 text-sm">ログアウト</button>
        </div>
      </div>

      <div className="p-4">
        <AnimatePresence mode="wait">
          {tab === 'ranking' && (
            <motion.div key="ranking" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <h2 className="text-lg font-bold mb-3">🏆 みずほ台ランキング</h2>
              <RankingList entries={ranking} />
            </motion.div>
          )}

          {tab === 'award' && (
            <motion.div key="award" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <h2 className="text-lg font-bold mb-3">🏅 がんばったで賞</h2>
              <div className="bg-white rounded-2xl shadow p-4 space-y-4">
                <select
                  value={selectedStudent}
                  onChange={e => { setSelectedStudent(e.target.value); setStampSuccess(false) }}
                  className="w-full border rounded-xl px-3 py-3"
                >
                  <option value="">生徒を選んでください</option>
                  {students.map(s => (
                    <option key={s.id} value={s.id}>{s.name} ({s.grade})</option>
                  ))}
                </select>

                <AnimatePresence>
                  {stampSuccess && (
                    <motion.div
                      key="stamp"
                      initial={{ scale: 0, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0, opacity: 0 }}
                      className="text-center py-4"
                    >
                      <div className="text-6xl mb-2">🏅</div>
                      <p className="text-orange-500 font-bold text-xl">よくがんばりました！</p>
                    </motion.div>
                  )}
                </AnimatePresence>

                <motion.button
                  whileTap={{ scale: 0.95 }}
                  onClick={handleStamp}
                  disabled={!selectedStudent}
                  className="w-full bg-gradient-to-r from-orange-400 to-red-500 text-white font-bold py-5 rounded-xl disabled:opacity-50 text-xl shadow-lg"
                >
                  🏅 スタンプを押す！
                </motion.button>
              </div>
            </motion.div>
          )}

          {tab === 'exchange' && (
            <motion.div key="exchange" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <h2 className="text-lg font-bold mb-3">🎁 コイン交換管理</h2>
              <div className="bg-white rounded-2xl shadow p-4 space-y-3">
                <select
                  value={exchangeStudent}
                  onChange={e => setExchangeStudent(e.target.value)}
                  className="w-full border rounded-xl px-3 py-3"
                >
                  <option value="">生徒を選んでください</option>
                  {ranking.map(r => (
                    <option key={r.student_id} value={r.student_id}>
                      {r.name} (合計: {r.total_coins}コイン)
                    </option>
                  ))}
                </select>
                <div className="flex items-center gap-3">
                  <label className="text-sm text-gray-600">交換コイン枚数</label>
                  <input
                    type="number"
                    value={exchangeAmount}
                    onChange={e => setExchangeAmount(parseInt(e.target.value))}
                    min={1}
                    className="w-20 border rounded-xl px-3 py-2"
                  />
                </div>
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  onClick={handleExchange}
                  disabled={!exchangeStudent}
                  className="w-full bg-gradient-to-r from-orange-400 to-red-500 text-white font-bold py-3 rounded-xl disabled:opacity-50"
                >
                  🎁 交換する
                </motion.button>
              </div>
            </motion.div>
          )}

          {tab === 'submissions' && (
            <motion.div key="submissions" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <h2 className="text-lg font-bold mb-3">📋 プリント提出一覧</h2>
              <div className="space-y-3">
                {submissions.map(sub => (
                  <div key={sub.id} className="bg-white rounded-xl shadow p-3 flex gap-3 items-center">
                    <img src={sub.image_url} alt="" className="w-16 h-16 object-cover rounded-lg" />
                    <div className="flex-1">
                      <p className="font-medium">{sub.studentName}</p>
                      <p className="text-xs text-gray-400">{new Date(sub.submitted_at).toLocaleString('ja-JP')}</p>
                      <span className={`text-xs px-2 py-0.5 rounded-full ${
                        sub.status === 'approved' ? 'bg-green-100 text-green-700' :
                        sub.status === 'rejected' ? 'bg-red-100 text-red-700' :
                        'bg-yellow-100 text-yellow-700'
                      }`}>
                        {sub.status === 'approved' ? '承認済' : sub.status === 'rejected' ? '却下' : '保留中'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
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
    </div>
  )
}
