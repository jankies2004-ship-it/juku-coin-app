'use client'

import { motion } from 'framer-motion'

interface Chore {
  id: string
  title: string
  completed: boolean
}

interface BonusChallengeCardProps {
  chores: Chore[]
}

export default function BonusChallengeCard({ chores }: BonusChallengeCardProps) {
  const completedCount = chores.filter(c => c.completed).length
  const allDone = completedCount === chores.length && chores.length > 0

  return (
    <div className="bg-white rounded-2xl shadow-lg p-4">
      <div className="flex items-center justify-between mb-1">
        <h3 className="font-bold text-lg">🎯 ボーナスチャンス</h3>
        <span className="text-sm text-gray-500">{completedCount}/{chores.length}</span>
      </div>
      <p className="text-xs text-gray-400 mb-3">3つ全部完了すると🥇ゴールドコイン1枚もらえる！</p>

      <div className="flex gap-2 mb-4">
        {chores.map((_, i) => (
          <motion.div
            key={i}
            className={`flex-1 h-2 rounded-full ${i < completedCount ? 'bg-gradient-to-r from-yellow-400 to-orange-400' : 'bg-gray-200'}`}
            animate={i < completedCount ? { scale: [1, 1.1, 1] } : {}}
            transition={{ duration: 0.3 }}
          />
        ))}
      </div>

      <div className="space-y-2">
        {chores.map(chore => (
          <div
            key={chore.id}
            className={`w-full text-left p-3 rounded-xl border-2 ${
              chore.completed
                ? 'border-green-400 bg-green-50 text-green-700'
                : 'border-orange-200 bg-white text-gray-700'
            }`}
          >
            <span className="mr-2">{chore.completed ? '✅' : '🎯'}</span>
            {chore.title}
            {chore.completed
              ? <span className="float-right text-xs text-green-500 font-medium">達成！</span>
              : <span className="float-right text-xs text-orange-400 font-medium">ミッション中</span>
            }
          </div>
        ))}
        {!allDone && <p className="text-center text-xs text-gray-400 pt-1">お家の人がチェックすると達成になるよ！</p>}
      </div>

      {allDone && (
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className="text-center py-4 mt-2 bg-gradient-to-br from-yellow-50 to-orange-50 rounded-xl"
        >
          <div className="text-5xl mb-2">🎉</div>
          <p className="font-bold text-orange-500 text-lg">全部達成！すごい！</p>
          <p className="text-base font-bold text-yellow-600 mt-1">🥇 ゴールドコインゲット！</p>
        </motion.div>
      )}
    </div>
  )
}
