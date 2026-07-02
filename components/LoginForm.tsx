'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { SCHOOLS } from '@/lib/schools'

interface LoginFormProps {
  role: 'child' | 'parent'
  onLogin: (name: string, birthdate: string) => Promise<void>
  onSignUp?: (name: string, birthdate: string, grade?: string, school?: string) => Promise<void>
}

const roleConfig = {
  child: {
    title: 'こどもログイン',
    signUpTitle: 'こども登録',
    emoji: '🧒',
    color: 'from-blue-400 to-purple-500',
    subtitle: '小学部アプリ',
    hint: '',
  },
  parent: {
    title: '保護者ログイン',
    signUpTitle: '保護者登録',
    emoji: '👨‍👩‍👧',
    color: 'from-green-400 to-teal-500',
    subtitle: 'こどもと同じ名前・生年月日でログインできます',
    hint: 'こどもの新規登録がまだの場合は、先にこどもページから登録してください。',
  },
}

export default function LoginForm({ role, onLogin, onSignUp }: LoginFormProps) {
  const [name, setName] = useState('')
  const [birthdate, setBirthdate] = useState('')
  const [grade, setGrade] = useState('')
  const [school, setSchool] = useState('')
  const [isSignUp, setIsSignUp] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const cfg = roleConfig[role]

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!/^\d{8}$/.test(birthdate)) {
      setError('生年月日は8桁の数字で入力してください（例：20040715）')
      return
    }
    if (isSignUp && role === 'child' && !school) {
      setError('校舎を選んでください')
      return
    }
    setLoading(true)
    setError('')
    try {
      if (isSignUp && onSignUp) {
        await onSignUp(name.trim(), birthdate, grade || undefined, school || undefined)
      } else {
        await onLogin(name.trim(), birthdate)
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'エラーが発生しました')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md"
      >
        <div className={`bg-gradient-to-br ${cfg.color} rounded-3xl p-6 mb-4 text-center text-white shadow-xl`}>
          <div className="text-5xl mb-2">{cfg.emoji}</div>
          <h1 className="text-2xl font-bold">{isSignUp ? cfg.signUpTitle : cfg.title}</h1>
          <p className="text-white/90 text-sm mt-1 font-medium">{cfg.subtitle}</p>
        </div>

        {cfg.hint && !isSignUp && (
          <div className="bg-teal-50 border border-teal-200 rounded-xl px-4 py-3 mb-3 text-sm text-teal-700">
            💡 {cfg.hint}
          </div>
        )}

        <div className="bg-white rounded-2xl shadow-lg p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">なまえ</label>
              <input
                type="text"
                value={name}
                onChange={e => setName(e.target.value)}
                className="w-full border border-gray-300 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-purple-400"
                placeholder="田中 太郎"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">生年月日（8桁）</label>
              <input
                type="text"
                value={birthdate}
                onChange={e => setBirthdate(e.target.value.replace(/\D/g, '').slice(0, 8))}
                className="w-full border border-gray-300 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-purple-400 tracking-widest"
                placeholder="例：20040715"
                maxLength={8}
                inputMode="numeric"
                required
              />
              <p className="text-xs text-gray-400 mt-1">西暦で入力（2004年7月15日 → 20040715）</p>
            </div>

            {isSignUp && role === 'child' && (
              <>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">校舎</label>
                  <select
                    value={school}
                    onChange={e => setSchool(e.target.value)}
                    className="w-full border border-gray-300 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-purple-400"
                    required
                  >
                    <option value="">校舎を選んでください</option>
                    {SCHOOLS.map(s => (
                      <option key={s.value} value={s.value}>{s.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">学年</label>
                  <select
                    value={grade}
                    onChange={e => setGrade(e.target.value)}
                    className="w-full border border-gray-300 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-purple-400"
                    required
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
              </>
            )}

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
              disabled={loading}
              className={`w-full bg-gradient-to-r ${cfg.color} text-white font-bold py-3 rounded-xl shadow-lg disabled:opacity-50`}
            >
              {loading ? '処理中...' : isSignUp ? '登録する' : 'ログイン'}
            </motion.button>
          </form>

          {onSignUp && (
            <button
              onClick={() => { setIsSignUp(!isSignUp); setError('') }}
              className="w-full mt-3 text-sm text-gray-500 hover:text-gray-700"
            >
              {isSignUp ? 'ログインに戻る' : 'はじめて使う方はこちら（新規登録）'}
            </button>
          )}
        </div>
      </motion.div>
    </div>
  )
}
