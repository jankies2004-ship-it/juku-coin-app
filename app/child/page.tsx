'use client'

import { useState, useEffect, useCallback } from 'react'
import { motion } from 'framer-motion'
import { supabase } from '@/lib/supabase'
import { getLocalSession, saveLocalSession, clearLocalSession } from '@/lib/localAuth'
import { playCoinSound } from '@/lib/sounds'
import LoginForm from '@/components/LoginForm'
import CoinDisplay from '@/components/CoinDisplay'
import RankingList from '@/components/RankingList'
import RareDropAnimation from '@/components/RareDropAnimation'
import RainbowChallengeCard from '@/components/RainbowChallengeCard'

type Tab = 'home' | 'submit' | 'ranking' | 'challenge'

interface Student {
  id: string
  name: string
  grade: string
}

interface Balance {
  silver: number
  gold: number
  rainbow: number
  rare: number
}

interface Chore {
  id: string
  title: string
  completed: boolean
}

interface RankingEntry {
  rank: number
  name: string
  total_coins: number
  student_id: string
}

export default function ChildPage() {
  const [student, setStudent] = useState<Student | null>(null)
  const [balance, setBalance] = useState<Balance>({ silver: 0, gold: 0, rainbow: 0, rare: 0 })
  const [tab, setTab] = useState<Tab>('home')
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [showRareDrop, setShowRareDrop] = useState(false)
  const [ranking, setRanking] = useState<RankingEntry[]>([])
  const [chores, setChores] = useState<Chore[]>([])

  const loadData = useCallback(async (studentId: string) => {
    const { data: studentData } = await supabase
      .from('students')
      .select('*')
      .eq('id', studentId)
      .single()
    if (studentData) {
      setStudent(studentData)
      const { data: bal } = await supabase
        .from('coin_balance')
        .select('*')
        .eq('student_id', studentData.id)
        .single()
      if (bal) setBalance(bal)

      const { data: rankData } = await supabase
        .from('coin_balance')
        .select('student_id, silver, gold, rainbow, rare')
        .order('silver', { ascending: false })
        .limit(20)

      if (rankData) {
        const studentIds = rankData.map(r => r.student_id)
        const { data: names } = await supabase
          .from('students')
          .select('id, name')
          .in('id', studentIds)
        const nameMap = Object.fromEntries((names || []).map(s => [s.id, s.name]))
        const ranked = rankData.map((r, i) => ({
          rank: i + 1,
          name: nameMap[r.student_id] || '???',
          total_coins: r.silver + r.gold * 5 + r.rainbow * 10 + r.rare * 20,
          student_id: r.student_id,
        }))
        setRanking(ranked)
      }

      const weekStart = getWeekStart()
      const { data: choreData } = await supabase
        .from('rainbow_challenges')
        .select('*, chore_templates(title)')
        .eq('student_id', studentData.id)
        .eq('week_start', weekStart)
      if (choreData) {
        setChores(choreData.map(c => ({
          id: c.id,
          title: (c.chore_templates as { title: string })?.title || '',
          completed: c.completed,
        })))
      }
    }
  }, [])

  useEffect(() => {
    const session = getLocalSession()
    if (session?.role === 'child') {
      loadData(session.id)
    }
  }, [loadData])

  const handleLogin = async (name: string, birthdate: string) => {
    const { data: candidates, error } = await supabase
      .from('students')
      .select('*')
      .eq('birthdate', birthdate)
    if (error) throw new Error('ログインに失敗しました')
    const studentData = candidates?.find(s => s.name === name)
    if (!studentData) throw new Error('名前または生年月日が正しくありません')
    saveLocalSession({ id: studentData.id, role: 'child' })
    await loadData(studentData.id)
  }

  const handleSignUp = async (name: string, birthdate: string, grade?: string) => {
    const { data: candidates } = await supabase
      .from('students')
      .select('id, name')
      .eq('birthdate', birthdate)
    const existing = candidates?.find(s => s.name === name)
    if (existing) throw new Error('この名前と生年月日はすでに登録されています')

    const { data: newStudent, error } = await supabase
      .from('students')
      .insert({ name, birthdate, grade: grade || '未設定', school: 'Mizuhodai' })
      .select()
      .single()
    if (error || !newStudent) throw new Error('登録に失敗しました: ' + error?.message)

    await supabase.from('coin_balance').insert({
      student_id: newStudent.id,
      silver: 0,
      gold: 0,
      rainbow: 0,
      rare: 0,
    })

    saveLocalSession({ id: newStudent.id, role: 'child' })
    setStudent(newStudent)
  }

  const handleSignOut = () => {
    clearLocalSession()
    setStudent(null)
    setBalance({ silver: 0, gold: 0, rainbow: 0, rare: 0 })
  }

  const handleSubmitPrint = async () => {
    if (!imageFile || !student) return
    setUploading(true)
    try {
      const fileName = `${student.id}/${Date.now()}.jpg`
      const { error: uploadError } = await supabase.storage
        .from('prints')
        .upload(fileName, imageFile)
      if (uploadError) throw uploadError

      const { data: { publicUrl } } = supabase.storage.from('prints').getPublicUrl(fileName)
      await supabase.from('print_submissions').insert({
        student_id: student.id,
        image_url: publicUrl,
        status: 'pending',
        coins_awarded: 1,
      })
      await playCoinSound()
      setImageFile(null)
      alert('提出しました！保護者の承認をお待ちください。')

      const weekStart = getWeekStart()
      const { data: existing } = await supabase
        .from('rare_drop_tracker')
        .select('*')
        .eq('student_id', student.id)
        .eq('week_start', weekStart)
        .single()
      if (!existing && Math.random() < 0.1) {
        await supabase.from('rare_drop_tracker').insert({
          student_id: student.id,
          week_start: weekStart,
          dropped: true,
        })
        setShowRareDrop(true)
      }
    } finally {
      setUploading(false)
    }
  }

  const handleChoreComplete = async (choreId: string) => {
    await supabase.from('rainbow_challenges').update({ completed: true, completed_at: new Date().toISOString() }).eq('id', choreId)
    setChores(prev => prev.map(c => c.id === choreId ? { ...c, completed: true } : c))
  }

  if (!student) {
    return <LoginForm role="child" onLogin={handleLogin} onSignUp={handleSignUp} />
  }

  const tabs: { id: Tab; label: string; emoji: string }[] = [
    { id: 'home', label: 'ホーム', emoji: '🏠' },
    { id: 'submit', label: 'プリント', emoji: '📄' },
    { id: 'ranking', label: 'ランキング', emoji: '🏆' },
    { id: 'challenge', label: 'チャレンジ', emoji: '🌈' },
  ]

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50 to-purple-50 pb-24">
      <RareDropAnimation show={showRareDrop} onClose={() => setShowRareDrop(false)} />

      <div className="bg-gradient-to-r from-blue-400 to-purple-500 p-4 text-white">
        <div className="flex justify-between items-center">
          <div>
            <p className="text-sm text-white/80">こんにちは！</p>
            <h1 className="text-xl font-bold">{student.name} さん</h1>
          </div>
          <button onClick={handleSignOut} className="text-white/70 text-sm">ログアウト</button>
        </div>
      </div>

      <div className="p-4">
        {tab === 'home' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <h2 className="text-lg font-bold mb-2">コインざんだか</h2>
            <CoinDisplay {...balance} />
          </motion.div>
        )}

        {tab === 'submit' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
            <h2 className="text-lg font-bold">プリントを提出する</h2>
            <div className="bg-white rounded-2xl p-4 shadow">
              <label className="block">
                <span className="text-sm text-gray-600 mb-2 block">写真を選んでね 📸</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={e => setImageFile(e.target.files?.[0] || null)}
                  className="w-full text-sm"
                />
              </label>
              {imageFile && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-3">
                  <img src={URL.createObjectURL(imageFile)} alt="preview" className="w-full rounded-xl max-h-48 object-cover" />
                </motion.div>
              )}
              <motion.button
                whileTap={{ scale: 0.97 }}
                onClick={handleSubmitPrint}
                disabled={!imageFile || uploading}
                className="mt-3 w-full bg-gradient-to-r from-blue-400 to-purple-500 text-white font-bold py-3 rounded-xl disabled:opacity-50"
              >
                {uploading ? 'アップロード中...' : '提出する (+1シルバー)'}
              </motion.button>
            </div>
          </motion.div>
        )}

        {tab === 'ranking' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <h2 className="text-lg font-bold mb-3">🏆 みずほ台ランキング</h2>
            <RankingList entries={ranking} currentStudentId={student.id} />
          </motion.div>
        )}

        {tab === 'challenge' && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <h2 className="text-lg font-bold mb-3">🌈 チャレンジ</h2>
            {chores.length === 0 ? (
              <div className="bg-white rounded-2xl p-6 text-center text-gray-400 shadow">
                お家のひとがチャレンジを設定してくれるのを待ってね！
              </div>
            ) : (
              <RainbowChallengeCard chores={chores} onComplete={handleChoreComplete} />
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
