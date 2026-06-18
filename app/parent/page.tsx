'use client'

import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { supabase } from '@/lib/supabase'
import { getLocalSession, saveLocalSession, clearLocalSession } from '@/lib/localAuth'
import { playApproveSound } from '@/lib/sounds'
import LoginForm from '@/components/LoginForm'
import CoinDisplay from '@/components/CoinDisplay'

type Tab = 'pending' | 'children' | 'chores' | 'messages'

interface Parent {
  id: string
  name: string
}

interface Student {
  id: string
  name: string
  grade: string
}

interface PrintSubmission {
  id: string
  student_id: string
  image_url: string
  status: string
  submitted_at: string
  studentName?: string
}


interface Message {
  id: string
  from_id: string
  content: string
  created_at: string
  read: boolean
}

export default function ParentPage() {
  const [parent, setParent] = useState<Parent | null>(null)
  const [children, setChildren] = useState<Student[]>([])
  const [pendingPrints, setPendingPrints] = useState<PrintSubmission[]>([])
  const [choreInputs, setChoreInputs] = useState(['', '', ''])
  const [messages, setMessages] = useState<Message[]>([])
  const [childBalances, setChildBalances] = useState<Record<string, { silver: number; gold: number; rainbow: number; rare: number }>>({})
  const [tab, setTab] = useState<Tab>('pending')
  const [newMessage, setNewMessage] = useState('')

  const loadData = useCallback(async (parentId: string) => {
    const { data: parentData } = await supabase
      .from('parents')
      .select('*')
      .eq('id', parentId)
      .single()
    if (!parentData) return
    setParent(parentData)

    const { data: childData } = await supabase
      .from('students')
      .select('*')
      .eq('parent_id', parentData.id)
    setChildren(childData || [])

    if (childData && childData.length > 0) {
      const childIds = childData.map(c => c.id)

      const { data: prints } = await supabase
        .from('print_submissions')
        .select('*')
        .in('student_id', childIds)
        .eq('status', 'pending')
        .order('submitted_at', { ascending: false })

      const nameMap = Object.fromEntries(childData.map(c => [c.id, c.name]))
      setPendingPrints((prints || []).map(p => ({ ...p, studentName: nameMap[p.student_id] })))

      const { data: bals } = await supabase
        .from('coin_balance')
        .select('*')
        .in('student_id', childIds)
      const balMap: Record<string, { silver: number; gold: number; rainbow: number; rare: number }> = {}
      ;(bals || []).forEach(b => { balMap[b.student_id] = b })
      setChildBalances(balMap)
    }

    const { data: choreData } = await supabase
      .from('chore_templates')
      .select('title')
      .eq('parent_id', parentData.id)
      .order('created_at')
      .limit(3)
    const titles = (choreData || []).map(c => c.title)
    setChoreInputs([titles[0] ?? '', titles[1] ?? '', titles[2] ?? ''])

    const { data: msgData } = await supabase
      .from('messages')
      .select('*')
      .or(`from_id.eq.${parentData.id},to_id.eq.${parentData.id}`)
      .order('created_at', { ascending: false })
      .limit(20)
    setMessages(msgData || [])
  }, [])

  useEffect(() => {
    const session = getLocalSession()
    if (session?.role === 'parent') {
      loadData(session.id)
    }
  }, [loadData])

  const handleLogin = async (name: string, birthdate: string) => {
    const { data: candidates, error } = await supabase
      .from('parents')
      .select('*')
      .eq('birthdate', birthdate)
    if (error) throw new Error('ログインに失敗しました')
    const parentData = candidates?.find(p => p.name === name)
    if (!parentData) throw new Error('名前または生年月日が正しくありません')
    saveLocalSession({ id: parentData.id, role: 'parent' })
    await loadData(parentData.id)
  }

  const handleSignUp = async (name: string, birthdate: string) => {
    const { data: candidates } = await supabase
      .from('parents')
      .select('id, name')
      .eq('birthdate', birthdate)
    const existing = candidates?.find(p => p.name === name)
    if (existing) throw new Error('この名前と生年月日はすでに登録されています')

    const { data: newParent, error } = await supabase
      .from('parents')
      .insert({
        name,
        birthdate,
        email: `${name.replace(/\s/g, '_')}_${birthdate}@juku.local`,
      })
      .select()
      .single()
    if (error || !newParent) throw new Error('登録に失敗しました: ' + error?.message)

    saveLocalSession({ id: newParent.id, role: 'parent' })
    setParent(newParent)
  }

  const handleSignOut = () => {
    clearLocalSession()
    setParent(null)
    setChildren([])
    setPendingPrints([])
  }

  const handleApprove = async (printId: string, studentId: string) => {
    await supabase
      .from('print_submissions')
      .update({ status: 'approved', coins_awarded: 1, reviewed_at: new Date().toISOString(), reviewer_id: parent!.id })
      .eq('id', printId)

    const { error: rpcError } = await supabase.rpc('increment_coin', { p_student_id: studentId, p_type: 'silver', p_amount: 1 })
    if (rpcError) {
      await supabase.from('coin_history').insert({ student_id: studentId, amount: 1, type: 'silver', reason: 'プリント提出' })
    }

    await playApproveSound()
    setPendingPrints(prev => prev.filter(p => p.id !== printId))
  }

  const handleReject = async (printId: string) => {
    await supabase
      .from('print_submissions')
      .update({ status: 'rejected', reviewed_at: new Date().toISOString(), reviewer_id: parent!.id })
      .eq('id', printId)
    setPendingPrints(prev => prev.filter(p => p.id !== printId))
  }

  const handleSaveChores = async () => {
    if (!parent) return
    await supabase.from('chore_templates').delete().eq('parent_id', parent.id)
    const toInsert = choreInputs
      .map(t => t.trim())
      .filter(t => t.length > 0)
      .map(title => ({ title, parent_id: parent.id, coin_reward: 1, coin_type: 'silver' }))
    if (toInsert.length > 0) {
      await supabase.from('chore_templates').insert(toInsert)
    }
    alert('保存しました！')
  }

  const handleSendMessage = async (toId: string) => {
    if (!newMessage.trim() || !parent) return
    await supabase.from('messages').insert({ from_id: parent.id, to_id: toId, content: newMessage })
    setNewMessage('')
    await loadData(parent.id)
  }

  if (!parent) {
    return <LoginForm role="parent" onLogin={handleLogin} onSignUp={handleSignUp} />
  }

  const tabs: { id: Tab; label: string; emoji: string; badge?: number }[] = [
    { id: 'pending', label: '承認', emoji: '📋', badge: pendingPrints.length },
    { id: 'children', label: 'こども', emoji: '🧒' },
    { id: 'chores', label: 'お手伝い', emoji: '🧹' },
    { id: 'messages', label: 'メッセージ', emoji: '💬' },
  ]

  return (
    <div className="min-h-screen bg-gradient-to-b from-green-50 to-teal-50 pb-24">
      <div className="bg-gradient-to-r from-green-400 to-teal-500 p-4 text-white">
        <div className="flex justify-between items-center">
          <div>
            <p className="text-sm text-white/80">保護者画面</p>
            <h1 className="text-xl font-bold">{parent.name} さん</h1>
          </div>
          <button onClick={handleSignOut} className="text-white/70 text-sm">ログアウト</button>
        </div>
      </div>

      <div className="p-4">
        <AnimatePresence mode="wait">
          {tab === 'pending' && (
            <motion.div key="pending" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <h2 className="text-lg font-bold mb-3">📋 プリント承認</h2>
              {pendingPrints.length === 0 ? (
                <div className="bg-white rounded-2xl p-8 text-center text-gray-400 shadow">
                  承認待ちのプリントはありません
                </div>
              ) : (
                <div className="space-y-4">
                  {pendingPrints.map(print => (
                    <motion.div key={print.id} layout className="bg-white rounded-2xl shadow overflow-hidden">
                      <img src={print.image_url} alt="print" className="w-full max-h-48 object-cover" />
                      <div className="p-4">
                        <p className="font-medium">{print.studentName} さんのプリント</p>
                        <p className="text-xs text-gray-400">{new Date(print.submitted_at).toLocaleString('ja-JP')}</p>
                        <div className="flex gap-2 mt-3">
                          <motion.button
                            whileTap={{ scale: 0.95 }}
                            onClick={() => handleApprove(print.id, print.student_id)}
                            className="flex-1 bg-green-500 text-white font-bold py-2 rounded-xl"
                          >
                            ✅ 承認 (+1コイン)
                          </motion.button>
                          <motion.button
                            whileTap={{ scale: 0.95 }}
                            onClick={() => handleReject(print.id)}
                            className="flex-1 bg-red-400 text-white font-bold py-2 rounded-xl"
                          >
                            ❌ 却下
                          </motion.button>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </motion.div>
          )}

          {tab === 'children' && (
            <motion.div key="children" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <h2 className="text-lg font-bold mb-3">🧒 こどもの状況</h2>
              <div className="space-y-4">
                {children.map(child => {
                  const bal = childBalances[child.id] || { silver: 0, gold: 0, rainbow: 0, rare: 0 }
                  return (
                    <div key={child.id} className="bg-white rounded-2xl shadow p-4">
                      <h3 className="font-bold text-lg">{child.name}</h3>
                      <p className="text-sm text-gray-400">{child.grade}</p>
                      <CoinDisplay {...bal} />
                    </div>
                  )
                })}
              </div>
            </motion.div>
          )}

          {tab === 'chores' && (
            <motion.div key="chores" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <h2 className="text-lg font-bold mb-3">🧹 今週のお手伝い</h2>
              <div className="bg-white rounded-2xl shadow p-4 space-y-4">
                {[0, 1, 2].map(i => (
                  <div key={i}>
                    <label className="block text-sm text-gray-500 mb-1">お手伝い {i + 1}</label>
                    <input
                      value={choreInputs[i]}
                      onChange={e => {
                        const next = [...choreInputs]
                        next[i] = e.target.value
                        setChoreInputs(next)
                      }}
                      placeholder={['例：食器を洗う', '例：部屋を掃除する', '例：洗濯物をたたむ'][i]}
                      className="w-full border rounded-xl px-3 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-teal-400"
                    />
                  </div>
                ))}
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  onClick={handleSaveChores}
                  className="w-full bg-teal-500 text-white font-bold py-3 rounded-xl"
                >
                  保存する
                </motion.button>
              </div>
            </motion.div>
          )}

          {tab === 'messages' && (
            <motion.div key="messages" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <h2 className="text-lg font-bold mb-3">💬 メッセージ</h2>
              <div className="bg-white rounded-2xl shadow p-4 mb-4 space-y-2 max-h-64 overflow-y-auto">
                {messages.length === 0 ? (
                  <p className="text-gray-400 text-sm text-center">メッセージはありません</p>
                ) : (
                  messages.map(msg => (
                    <div key={msg.id} className={`p-2 rounded-lg text-sm ${msg.from_id === parent.id ? 'bg-teal-50 text-right' : 'bg-gray-50'}`}>
                      {msg.content}
                    </div>
                  ))
                )}
              </div>
              {children.map(child => (
                <div key={child.id} className="flex gap-2 mb-2">
                  <input
                    value={newMessage}
                    onChange={e => setNewMessage(e.target.value)}
                    placeholder={`${child.name}へメッセージ`}
                    className="flex-1 border rounded-xl px-3 py-2 text-sm"
                  />
                  <button
                    onClick={() => handleSendMessage(child.id)}
                    className="bg-teal-500 text-white px-4 py-2 rounded-xl text-sm font-bold"
                  >送信</button>
                </div>
              ))}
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
            {t.badge !== undefined && t.badge > 0 && (
              <span className="absolute top-1 right-2 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                {t.badge}
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  )
}
