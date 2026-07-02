'use client'

import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { getLocalSession, saveLocalSession, clearLocalSession } from '@/lib/localAuth'
import { normalizeName } from '@/lib/normalizeName'
import { getSchoolLabel } from '@/lib/schools'
import { playCoinSound } from '@/lib/sounds'
import LoginForm from '@/components/LoginForm'
import CoinDisplay from '@/components/CoinDisplay'
import RankingList from '@/components/RankingList'
import ImageLightbox from '@/components/ImageLightbox'
import { buildRanking, type RankingEntry } from '@/lib/ranking'

type Tab = 'submit' | 'children' | 'chores' | 'ranking'
type SubmitSubTab = 'form' | 'history'

interface Student {
  id: string
  name: string
  grade: string
  school?: string
  family_id?: string | null
}

interface PrintSubmission {
  id: string
  student_id: string
  image_url: string
  status: string
  submitted_at: string
}

export default function ParentPage() {
  const [student, setStudent] = useState<Student | null>(null)
  const [siblings, setSiblings] = useState<Student[]>([])
  const [childBalance, setChildBalance] = useState<{ silver: number; gold: number }>({ silver: 0, gold: 0 })
  const [familyBalances, setFamilyBalances] = useState<Record<string, { silver: number; gold: number }>>({})
  const [ranking, setRanking] = useState<RankingEntry[]>([])
  const [choreInputs, setChoreInputs] = useState(['', '', ''])
  const [choreStatus, setChoreStatus] = useState<{ title: string; field: string; completed: boolean }[]>([])
  const [choresAchievedThisWeek, setChoresAchievedThisWeek] = useState(false)
  const [choresDoneAlert, setChoresDoneAlert] = useState(false)
  const [achieveLoading, setAchieveLoading] = useState(false)
  const [tab, setTab] = useState<Tab>('submit')
  const [submitSubTab, setSubmitSubTab] = useState<SubmitSubTab>('form')
  const [choreSaved, setChoreSaved] = useState(false)
  const [imageFiles, setImageFiles] = useState<File[]>([])
  const [previewUrls, setPreviewUrls] = useState<string[]>([])
  const [uploading, setUploading] = useState(false)
  const [submitSuccess, setSubmitSuccess] = useState(false)
  const [submittedCount, setSubmittedCount] = useState(0)
  const [submitError, setSubmitError] = useState('')
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null)

  // Submission history
  const [submissions, setSubmissions] = useState<PrintSubmission[]>([])
  const [selectedWeek, setSelectedWeek] = useState<string>('')
  const [historyStudentFilter, setHistoryStudentFilter] = useState<string>('all')

  // Which child to submit for
  const [submitForStudentId, setSubmitForStudentId] = useState<string>('')

  // Sibling management
  const [addSibName, setAddSibName] = useState('')
  const [addSibBirthdate, setAddSibBirthdate] = useState('')
  const [addSibError, setAddSibError] = useState('')
  const [addSibLoading, setAddSibLoading] = useState(false)
  const [addSibSuccess, setAddSibSuccess] = useState(false)

  const loadSubmissions = useCallback(async (studentIds: string[]) => {
    if (studentIds.length === 0) return
    const { data } = await supabase
      .from('print_submissions')
      .select('*')
      .in('student_id', studentIds)
      .order('submitted_at', { ascending: false })
    const list = data || []
    setSubmissions(list)
    if (list.length > 0) {
      setSelectedWeek(getWeekStartFromDate(new Date(list[0].submitted_at)))
    }
  }, [])

  const loadData = useCallback(async (studentId: string) => {
    const { data: studentData } = await supabase
      .from('students')
      .select('*')
      .eq('id', studentId)
      .single()
    if (!studentData) return
    setStudent(studentData)

    // Load siblings via family_id
    let siblingList: Student[] = []
    if (studentData.family_id) {
      const { data: sibData } = await supabase
        .from('students')
        .select('*')
        .eq('family_id', studentData.family_id)
        .neq('id', studentId)
      siblingList = sibData || []
    }
    setSiblings(siblingList)

    const allIds = [studentId, ...siblingList.map(s => s.id)]

    // Coin balances for all family members
    const { data: balData } = await supabase
      .from('coin_balance')
      .select('student_id, silver_coins, gold_coins')
      .in('student_id', allIds)

    const balMap: Record<string, { silver: number; gold: number }> = {}
    for (const b of balData || []) {
      balMap[b.student_id] = { silver: b.silver_coins, gold: b.gold_coins }
    }
    for (const id of allIds) {
      if (!balMap[id]) {
        await supabase.from('coin_balance').insert({ student_id: id, silver_coins: 0, gold_coins: 0 })
        balMap[id] = { silver: 0, gold: 0 }
      }
    }
    setFamilyBalances(balMap)
    setChildBalance(balMap[studentId] || { silver: 0, gold: 0 })
    setSubmitForStudentId(studentId)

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
      setRanking(buildRanking(rankData, schoolNameMap))
    }

    // Chores
    const { data: choreData } = await supabase
      .from('chore_templates')
      .select('id, chore_name')
      .eq('student_id', studentId)
      .order('created_at')
      .limit(3)
    const titles = (choreData || []).map((c: { id: string; chore_name: string }) => c.chore_name)
    setChoreInputs([titles[0] ?? '', titles[1] ?? '', titles[2] ?? ''])

    const { data: challenge } = await supabase
      .from('rainbow_challenges')
      .select('chore_id_1, chore_id_2, chore_id_3, chore_1_complete, chore_2_complete, chore_3_complete')
      .eq('student_id', studentId)
      .order('started_at', { ascending: false })
      .limit(1)
      .maybeSingle()
    if (challenge) {
      const choreIds = [challenge.chore_id_1, challenge.chore_id_2, challenge.chore_id_3].filter(Boolean)
      if (choreIds.length > 0) {
        const { data: tpls } = await supabase.from('chore_templates').select('id, chore_name').in('id', choreIds)
        const titleMap = Object.fromEntries((tpls || []).map((t: { id: string; chore_name: string }) => [t.id, t.chore_name]))
        const statuses: { title: string; field: string; completed: boolean }[] = []
        if (challenge.chore_id_1) statuses.push({ title: titleMap[challenge.chore_id_1] || '', field: 'chore_1_complete', completed: challenge.chore_1_complete || false })
        if (challenge.chore_id_2) statuses.push({ title: titleMap[challenge.chore_id_2] || '', field: 'chore_2_complete', completed: challenge.chore_2_complete || false })
        if (challenge.chore_id_3) statuses.push({ title: titleMap[challenge.chore_id_3] || '', field: 'chore_3_complete', completed: challenge.chore_3_complete || false })
        const filtered = statuses.filter(s => s.title)
        setChoreStatus(filtered)
        setChoresAchievedThisWeek(filtered.length > 0 && filtered.every(s => s.completed))
      } else {
        setChoreStatus([])
        setChoresAchievedThisWeek(false)
      }
    } else {
      setChoreStatus([])
      setChoresAchievedThisWeek(false)
    }

    await loadSubmissions(allIds)
  }, [loadSubmissions])

  useEffect(() => {
    const session = getLocalSession()
    if (session?.role === 'parent') {
      loadData(session.id)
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
    saveLocalSession({ id: studentData.id, role: 'parent' })
    await loadData(studentData.id)
  }

  const handleSignOut = () => {
    clearLocalSession()
    setStudent(null)
    setSiblings([])
    setChildBalance({ silver: 0, gold: 0 })
    setFamilyBalances({})
    setSubmissions([])
  }

  const handleSubmitPrint = async () => {
    if (imageFiles.length === 0 || !student) return
    const targetId = submitForStudentId || student.id
    setUploading(true)
    setSubmitError('')
    try {
      let submittedCoins = 0
      for (const imageFile of imageFiles) {
        let resized: File
        try {
          resized = await resizeImage(imageFile)
        } catch {
          resized = imageFile
        }

        const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`
        const { error: uploadError } = await supabase.storage
          .from('prints')
          .upload(fileName, resized, { contentType: 'image/jpeg', upsert: false })
        if (uploadError) {
          setSubmitError(`アップロードエラー: ${uploadError.message}`)
          return
        }

        const { data: { publicUrl } } = supabase.storage.from('prints').getPublicUrl(fileName)

        const { error: insertError } = await supabase.from('print_submissions').insert({
          student_id: targetId,
          image_url: publicUrl,
          status: 'approved',
        })
        if (insertError) {
          setSubmitError(`DB登録エラー: ${insertError.message}`)
          return
        }

        const { error: rpcError } = await supabase.rpc('increment_coin', { p_student_id: targetId, p_type: 'silver', p_amount: 1 })
        if (rpcError) {
          const { data: cur } = await supabase.from('coin_balance').select('silver_coins, gold_coins').eq('student_id', targetId).single()
          if (cur) {
            const { error: updErr } = await supabase.from('coin_balance').update({ silver_coins: cur.silver_coins + 1 }).eq('student_id', targetId)
            if (updErr) {
              setSubmitError(`コイン付与エラー: ${updErr.message}`)
              return
            }
          } else {
            await supabase.from('coin_balance').insert({ student_id: targetId, silver_coins: 1, gold_coins: 0 })
          }
        }
        submittedCoins += 1
      }

      await playCoinSound()
      setImageFiles([])
      setPreviewUrls([])
      setSubmittedCount(submittedCoins)
      setSubmitSuccess(true)
      setTimeout(() => setSubmitSuccess(false), 4000)
      await loadData(student.id)
    } catch (err) {
      setSubmitError(`エラー: ${err instanceof Error ? err.message : '不明なエラー'}`)
    } finally {
      setUploading(false)
    }
  }

  const handleChoreCheck = (field: string) => {
    if (choresAchievedThisWeek) return
    setChoreStatus(prev => prev.map(c => c.field === field ? { ...c, completed: !c.completed } : c))
  }

  const handleAchieveChores = async () => {
    if (!student || choresAchievedThisWeek || choreStatus.length === 0) return
    if (!choreStatus.every(c => c.completed)) return
    setAchieveLoading(true)
    try {
      const weekStart = getWeekStart()
      const updateFields = Object.fromEntries(choreStatus.map(c => [c.field, true]))
      await supabase.from('rainbow_challenges')
        .update(updateFields)
        .eq('student_id', student.id)
        .eq('started_at', weekStart)
      await supabase.rpc('increment_coin', { p_student_id: student.id, p_type: 'gold', p_amount: 1 })
      const { data: bal } = await supabase.from('coin_balance').select('silver_coins, gold_coins').eq('student_id', student.id).single()
      if (bal) setChildBalance({ silver: bal.silver_coins, gold: bal.gold_coins })
      setChoresAchievedThisWeek(true)
      setChoresDoneAlert(true)
      setTimeout(() => setChoresDoneAlert(false), 5000)
    } finally {
      setAchieveLoading(false)
    }
  }

  const handleSaveChores = async () => {
    if (!student) return
    await supabase.from('chore_templates').delete().eq('student_id', student.id)
    const weekStart = getWeekStart()
    await supabase.from('rainbow_challenges').delete()
      .eq('student_id', student.id)
      .eq('started_at', weekStart)

    const titles = choreInputs.map(t => t.trim()).filter(t => t.length > 0)
    if (titles.length > 0) {
      const { data: inserted } = await supabase
        .from('chore_templates')
        .insert(titles.map(chore_name => ({ chore_name, student_id: student.id })))
        .select('id')

      if (inserted && inserted.length > 0) {
        await supabase.from('rainbow_challenges').insert({
          student_id: student.id,
          chore_id_1: inserted[0]?.id ?? null,
          chore_id_2: inserted[1]?.id ?? null,
          chore_id_3: inserted[2]?.id ?? null,
          chore_1_complete: false,
          chore_2_complete: false,
          chore_3_complete: false,
          started_at: weekStart,
        })
      }
    }

    await loadData(student.id)
    setChoreSaved(true)
    setTimeout(() => setChoreSaved(false), 3000)
  }

  const handleAddSibling = async () => {
    if (!student) return
    setAddSibError('')
    setAddSibLoading(true)
    try {
      if (!/^\d{8}$/.test(addSibBirthdate)) {
        setAddSibError('生年月日は8桁の数字で入力してください（例：20060412）')
        return
      }

      const { data: candidates } = await supabase
        .from('students')
        .select('*')
        .eq('birthdate', addSibBirthdate)
      const sibling = candidates?.find(s => normalizeName(s.name) === normalizeName(addSibName))
      if (!sibling) {
        setAddSibError('生徒が見つかりません。名前または生年月日を確認してください。')
        return
      }
      if (sibling.id === student.id) {
        setAddSibError('自分自身は追加できません。')
        return
      }
      if (siblings.some(s => s.id === sibling.id)) {
        setAddSibError('すでに登録済みのきょうだいです。')
        return
      }

      // Determine or generate family_id
      let familyId = student.family_id
      if (!familyId) {
        familyId = crypto.randomUUID()
        const { error: e1 } = await supabase.from('students').update({ family_id: familyId }).eq('id', student.id)
        if (e1) throw new Error(`DB更新エラー: ${e1.message}`)
        setStudent({ ...student, family_id: familyId })
      }

      const { error: e2 } = await supabase.from('students').update({ family_id: familyId }).eq('id', sibling.id)
      if (e2) throw new Error(`DB更新エラー: ${e2.message}`)

      setAddSibName('')
      setAddSibBirthdate('')
      setAddSibSuccess(true)
      setTimeout(() => setAddSibSuccess(false), 3000)
      await loadData(student.id)
    } catch (err) {
      setAddSibError(`エラー: ${err instanceof Error ? err.message : '不明なエラー'}`)
    } finally {
      setAddSibLoading(false)
    }
  }

  const handleRemoveSibling = async (siblingId: string) => {
    await supabase.from('students').update({ family_id: null }).eq('id', siblingId)
    await loadData(student!.id)
  }

  if (!student) {
    return <LoginForm role="parent" onLogin={handleLogin} />
  }

  // Submission history derived data
  const allFamilyStudents = [student, ...siblings]
  const studentNameMap = Object.fromEntries(allFamilyStudents.map(s => [s.id, s.name]))

  const filteredSubmissions =
    historyStudentFilter === 'all'
      ? submissions
      : submissions.filter(s => s.student_id === historyStudentFilter)

  const groupedByWeek = filteredSubmissions.reduce<Record<string, PrintSubmission[]>>((acc, sub) => {
    const week = getWeekStartFromDate(new Date(sub.submitted_at))
    if (!acc[week]) acc[week] = []
    acc[week].push(sub)
    return acc
  }, {})

  const availableWeeks = Object.keys(groupedByWeek).sort((a, b) => b.localeCompare(a))
  const currentWeekSubmissions = selectedWeek ? (groupedByWeek[selectedWeek] || []) : []

  const tabs: { id: Tab; label: string; emoji: string }[] = [
    { id: 'submit', label: '課題提出', emoji: '📄' },
    { id: 'children', label: 'コイン確認', emoji: '🪙' },
    { id: 'ranking', label: 'ランキング', emoji: '🏆' },
    { id: 'chores', label: 'ミッション', emoji: '🎯' },
  ]

  return (
    <div className="min-h-screen bg-gradient-to-b from-green-50 to-teal-50 pb-24">
      <div className="bg-gradient-to-r from-green-400 to-teal-500 p-4 text-white">
        <div className="flex justify-between items-center">
          <div>
            <Link href="/" className="text-white/70 text-xs flex items-center gap-1 mb-1">← TOPへ戻る</Link>
            <p className="text-sm text-white/80">保護者画面 · {student.school ? getSchoolLabel(student.school) : ''}</p>
            <h1 className="text-xl font-bold">{student.name} さん</h1>
            {siblings.length > 0 && (
              <p className="text-xs text-white/70 mt-0.5">
                きょうだい: {siblings.map(s => s.name).join('・')}
              </p>
            )}
          </div>
          <button onClick={handleSignOut} className="text-white/70 text-sm">ログアウト</button>
        </div>
      </div>

      <div className="p-4">
        <AnimatePresence mode="wait">
          {tab === 'submit' && (
            <motion.div key="submit" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-4">
              {/* Sub tab toggle */}
              <div className="flex bg-white rounded-xl shadow overflow-hidden">
                <button
                  onClick={() => setSubmitSubTab('form')}
                  className={`flex-1 py-2.5 text-sm font-medium transition-colors ${submitSubTab === 'form' ? 'bg-teal-500 text-white' : 'text-gray-500'}`}
                >
                  📤 提出する
                </button>
                <button
                  onClick={() => setSubmitSubTab('history')}
                  className={`flex-1 py-2.5 text-sm font-medium transition-colors ${submitSubTab === 'history' ? 'bg-teal-500 text-white' : 'text-gray-500'}`}
                >
                  📋 提出履歴
                </button>
              </div>

              {submitSubTab === 'form' && (
                <>
                  <h2 className="text-lg font-bold">📄 課題・宿題を提出する</h2>
                  <p className="text-sm text-gray-500">課題や宿題を写真に撮って提出してください。写真1枚につきシルバーコイン1枚が即座に付与されます🥈</p>
                  <div className="bg-white rounded-2xl p-4 shadow space-y-3">
                    {/* 提出対象の子ども選択（きょうだいがいる場合のみ） */}
                    {allFamilyStudents.length > 1 && (
                      <div>
                        <label className="block text-sm text-gray-600 mb-2 font-medium">👤 誰の課題ですか？</label>
                        <select
                          value={submitForStudentId}
                          onChange={e => setSubmitForStudentId(e.target.value)}
                          className="w-full border rounded-xl px-3 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-teal-400 bg-white"
                        >
                          {allFamilyStudents.map(s => (
                            <option key={s.id} value={s.id}>
                              {s.name}（{s.grade}）
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                    <label className="block">
                      <span className="text-sm text-gray-600 mb-2 block font-medium">📸 課題・宿題の写真を選ぶ（複数枚選択できます）</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={e => {
                          const files = Array.from(e.target.files || [])
                          setImageFiles(files)
                          setPreviewUrls(files.map(f => URL.createObjectURL(f)))
                          setSubmitSuccess(false)
                          setSubmitError('')
                        }}
                        className="w-full text-sm"
                      />
                    </label>
                    {previewUrls.length > 0 && (
                      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid grid-cols-3 gap-2">
                        {previewUrls.map((url, i) => (
                          <img key={i} src={url} alt={`preview-${i}`} className="w-full aspect-square rounded-xl object-cover" />
                        ))}
                      </motion.div>
                    )}
                    {imageFiles.length > 0 && (
                      <p className="text-xs text-teal-600 font-medium">{imageFiles.length}枚選択中 → 提出で🥈+{imageFiles.length}枚</p>
                    )}
                    {submitSuccess && (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="bg-green-50 border border-green-200 rounded-xl p-4 text-center"
                      >
                        <p className="text-2xl mb-1">🎉</p>
                        <p className="text-green-700 font-bold">
                          {allFamilyStudents.length > 1
                            ? `${studentNameMap[submitForStudentId] || student.name} の課題を提出！🥈 シルバーコイン+${submittedCount}枚`
                            : `提出完了！🥈 シルバーコイン+${submittedCount}枚`}
                        </p>
                      </motion.div>
                    )}
                    {submitError && (
                      <p className="text-red-500 text-sm bg-red-50 p-3 rounded-xl">{submitError}</p>
                    )}
                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      onClick={handleSubmitPrint}
                      disabled={imageFiles.length === 0 || uploading}
                      className="w-full bg-gradient-to-r from-green-400 to-teal-500 text-white font-bold py-3 rounded-xl disabled:opacity-50"
                    >
                      {uploading ? 'アップロード中...' : `📤 提出する（+🥈${imageFiles.length || 1}枚）`}
                    </motion.button>
                  </div>
                </>
              )}

              {submitSubTab === 'history' && (
                <div className="space-y-3">
                  <h2 className="text-lg font-bold">📋 提出履歴</h2>

                  {/* Student filter chips */}
                  {siblings.length > 0 && (
                    <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
                      <button
                        onClick={() => setHistoryStudentFilter('all')}
                        className={`flex-shrink-0 px-3 py-1 rounded-full text-sm ${historyStudentFilter === 'all' ? 'bg-teal-500 text-white' : 'bg-white text-gray-500 border'}`}
                      >
                        全員
                      </button>
                      {allFamilyStudents.map(s => (
                        <button
                          key={s.id}
                          onClick={() => setHistoryStudentFilter(s.id)}
                          className={`flex-shrink-0 px-3 py-1 rounded-full text-sm ${historyStudentFilter === s.id ? 'bg-teal-500 text-white' : 'bg-white text-gray-500 border'}`}
                        >
                          {s.name}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Week dropdown */}
                  {availableWeeks.length > 0 ? (
                    <>
                      <select
                        value={selectedWeek}
                        onChange={e => setSelectedWeek(e.target.value)}
                        className="w-full border rounded-xl px-3 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-teal-400 bg-white"
                      >
                        {availableWeeks.map(week => (
                          <option key={week} value={week}>
                            {formatWeekLabel(week)}（{groupedByWeek[week].length}件）
                          </option>
                        ))}
                      </select>

                      <div className="space-y-3">
                        {currentWeekSubmissions.length === 0 ? (
                          <p className="text-center text-gray-400 text-sm py-6">この週の提出はありません</p>
                        ) : (
                          currentWeekSubmissions.map(sub => (
                            <div key={sub.id} className="bg-white rounded-2xl shadow p-3">
                              {siblings.length > 0 && (
                                <p className="text-xs text-teal-600 font-medium mb-2">
                                  👤 {studentNameMap[sub.student_id] || '不明'}
                                </p>
                              )}
                              <button onClick={() => setLightboxUrl(sub.image_url)} className="block w-full">
                                <img
                                  src={sub.image_url}
                                  alt="提出した課題"
                                  className="w-full rounded-xl max-h-48 object-cover mb-2"
                                />
                              </button>
                              <div className="flex justify-between items-center text-xs text-gray-500">
                                <span>{formatDateTime(sub.submitted_at)}</span>
                                <span className={`px-2 py-0.5 rounded-full font-medium ${
                                  sub.status === 'approved' ? 'bg-green-100 text-green-600' :
                                  sub.status === 'rejected' ? 'bg-red-100 text-red-600' :
                                  'bg-yellow-100 text-yellow-600'
                                }`}>
                                  {sub.status === 'approved' ? '✅ 承認済み' : sub.status === 'rejected' ? '❌ 却下' : '⏳ 確認中'}
                                </span>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="bg-white rounded-2xl shadow p-8 text-center text-gray-400">
                      <p className="text-3xl mb-2">📭</p>
                      <p className="text-sm">まだ提出履歴がありません</p>
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          )}

          {tab === 'children' && (
            <motion.div key="children" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-4">
              <h2 className="text-lg font-bold">🪙 コイン残高</h2>

              {/* Coin balances for all family members */}
              <div className="space-y-3">
                {allFamilyStudents.map(s => (
                  <div key={s.id} className="bg-white rounded-2xl shadow p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <h3 className="font-bold text-lg">{s.name}</h3>
                      <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">{s.grade}</span>
                      {s.id === student.id && (
                        <span className="text-xs text-teal-600 bg-teal-50 px-2 py-0.5 rounded-full">メイン</span>
                      )}
                    </div>
                    <CoinDisplay
                      silver={familyBalances[s.id]?.silver ?? 0}
                      gold={familyBalances[s.id]?.gold ?? 0}
                    />
                  </div>
                ))}
              </div>

              {/* Sibling management */}
              <div className="bg-white rounded-2xl shadow p-4">
                <h3 className="font-bold mb-3">👨‍👩‍👧 きょうだいの管理</h3>

                {siblings.length > 0 && (
                  <div className="mb-4 space-y-2">
                    {siblings.map(s => (
                      <div key={s.id} className="flex items-center justify-between bg-gray-50 rounded-xl p-3">
                        <div>
                          <span className="font-medium text-sm">{s.name}</span>
                          <span className="text-xs text-gray-400 ml-2">{s.grade}</span>
                        </div>
                        <button
                          onClick={() => handleRemoveSibling(s.id)}
                          className="text-xs text-red-400 hover:text-red-600"
                        >
                          解除
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-3">
                  <p className="text-xs text-gray-400">きょうだいを追加すると、コイン残高・提出履歴を一緒に確認できます。</p>
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">きょうだいの名前</label>
                    <input
                      value={addSibName}
                      onChange={e => setAddSibName(e.target.value)}
                      placeholder="田中 花子"
                      className="w-full border rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">生年月日（8桁）</label>
                    <input
                      value={addSibBirthdate}
                      onChange={e => setAddSibBirthdate(e.target.value.replace(/\D/g, '').slice(0, 8))}
                      placeholder="例：20060412"
                      maxLength={8}
                      inputMode="numeric"
                      className="w-full border rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-400 tracking-widest"
                    />
                  </div>
                  {addSibError && (
                    <p className="text-red-500 text-xs bg-red-50 p-2 rounded-lg">{addSibError}</p>
                  )}
                  {addSibSuccess && (
                    <motion.p
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="text-green-600 text-xs bg-green-50 p-2 rounded-lg"
                    >
                      ✅ きょうだいを追加しました！
                    </motion.p>
                  )}
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    onClick={handleAddSibling}
                    disabled={addSibLoading || !addSibName.trim() || addSibBirthdate.length < 8}
                    className="w-full bg-teal-500 text-white font-bold py-2.5 rounded-xl text-sm disabled:opacity-50"
                  >
                    {addSibLoading ? '確認中...' : '➕ きょうだいを追加する'}
                  </motion.button>
                </div>
              </div>
            </motion.div>
          )}

          {tab === 'ranking' && (
            <motion.div key="ranking" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <h2 className="text-lg font-bold mb-1">🏆 {student.school ? getSchoolLabel(student.school) : 'みずほ台校舎'}ランキング</h2>
              <p className="text-xs text-gray-400 mb-3">🥈シルバー1点・🥇ゴールド5点の合計</p>
              <RankingList entries={ranking} currentStudentId={student.id} />
            </motion.div>
          )}

          {tab === 'chores' && (
            <motion.div key="chores" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-4">
              {choreStatus.length > 0 && (
                <div className="bg-white rounded-2xl shadow p-4 space-y-3">
                  <h2 className="text-base font-bold">✅ 今週のミッション確認</h2>
                  <p className="text-xs text-gray-400">
                    {choresAchievedThisWeek
                      ? '今週分はすでに達成ずみです！'
                      : '完了したものにチェックを入れて、3つ全部チェックしたら「達成！」を押してください。'}
                  </p>
                  {choresDoneAlert && (
                    <motion.div
                      initial={{ scale: 0.9, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="bg-yellow-50 border border-yellow-300 rounded-xl p-3 text-center"
                    >
                      <p className="text-2xl mb-1">🎉</p>
                      <p className="font-bold text-yellow-700">全部達成！🥇 ゴールドコイン+1枚</p>
                    </motion.div>
                  )}
                  {choreStatus.map((chore, i) => (
                    <button
                      key={i}
                      onClick={() => handleChoreCheck(chore.field)}
                      disabled={choresAchievedThisWeek}
                      className={`w-full text-left p-3 rounded-xl border-2 transition-all ${
                        chore.completed
                          ? 'border-green-400 bg-green-50 text-green-700'
                          : 'border-orange-200 bg-white hover:border-orange-400 active:scale-95'
                      }`}
                    >
                      <span className="mr-2">{chore.completed ? '✅' : '⬜'}</span>
                      {chore.title}
                    </button>
                  ))}
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    onClick={handleAchieveChores}
                    disabled={choresAchievedThisWeek || achieveLoading || !choreStatus.every(c => c.completed)}
                    className="w-full bg-yellow-400 text-yellow-900 font-bold py-3 rounded-xl disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {choresAchievedThisWeek ? '達成ずみ！' : achieveLoading ? '送信中...' : '🏆 達成！'}
                  </motion.button>
                </div>
              )}

              <div>
                <h2 className="text-lg font-bold mb-1">🎯 ミッションの設定</h2>
                <p className="text-xs text-gray-400 mb-3">こどもの「ボーナス」タブに表示されます。3つ全部完了するとゴールドコイン+1！</p>
                <div className="bg-white rounded-2xl shadow p-4 space-y-4">
                  {[0, 1, 2].map(i => (
                    <div key={i}>
                      <label className="block text-sm text-gray-500 mb-1">ミッション {i + 1}</label>
                      <input
                        value={choreInputs[i]}
                        onChange={e => {
                          const next = [...choreInputs]
                          next[i] = e.target.value
                          setChoreInputs(next)
                        }}
                        placeholder={['例：9時までに寝る', '例：部屋を掃除する', '例：洗濯物をたたむ'][i]}
                        className="w-full border rounded-xl px-3 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-teal-400"
                      />
                    </div>
                  ))}
                  {choreSaved && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="bg-green-50 border border-green-200 rounded-xl p-3 text-center text-green-700 font-medium text-sm"
                    >
                      ✅ 保存しました！こどものボーナスタブに反映されます
                    </motion.div>
                  )}
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    onClick={handleSaveChores}
                    className="w-full bg-teal-500 text-white font-bold py-3 rounded-xl"
                  >
                    保存する
                  </motion.button>
                </div>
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
            className={`flex-1 py-3 flex flex-col items-center text-xs relative ${tab === t.id ? 'text-teal-600' : 'text-gray-400'}`}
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

function getWeekStart(): string {
  const now = new Date()
  const day = now.getDay()
  const diff = now.getDate() - day + (day === 0 ? -6 : 1)
  const monday = new Date(now.setDate(diff))
  return monday.toISOString().split('T')[0]
}

function getWeekStartFromDate(date: Date): string {
  const d = new Date(date)
  const day = d.getDay()
  const diff = d.getDate() - day + (day === 0 ? -6 : 1)
  d.setDate(diff)
  d.setHours(0, 0, 0, 0)
  return d.toISOString().split('T')[0]
}

function formatWeekLabel(weekStart: string): string {
  const start = new Date(weekStart + 'T00:00:00')
  const end = new Date(weekStart + 'T00:00:00')
  end.setDate(end.getDate() + 6)
  const fmt = (d: Date) => `${d.getMonth() + 1}/${d.getDate()}`
  return `${start.getFullYear()}年 ${fmt(start)}（月）〜 ${fmt(end)}（日）`
}

function formatDateTime(isoString: string): string {
  const d = new Date(isoString)
  return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`
}

function resizeImage(file: File, maxPx = 1600, quality = 0.85): Promise<File> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      URL.revokeObjectURL(url)
      let { width, height } = img
      if (width > maxPx || height > maxPx) {
        if (width > height) {
          height = Math.round(height * maxPx / width)
          width = maxPx
        } else {
          width = Math.round(width * maxPx / height)
          height = maxPx
        }
      }
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      if (!ctx) { resolve(file); return }
      ctx.drawImage(img, 0, 0, width, height)
      canvas.toBlob(blob => {
        if (!blob) { resolve(file); return }
        resolve(new File([blob], file.name.replace(/\.[^.]+$/, '.jpg'), { type: 'image/jpeg' }))
      }, 'image/jpeg', quality)
    }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('画像の読み込みに失敗しました')) }
    img.src = url
  })
}
