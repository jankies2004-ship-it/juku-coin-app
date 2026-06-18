'use client'

import { motion } from 'framer-motion'
import { playRainbowSound } from '@/lib/sounds'

interface Chore {
  id: string
  title: string
  completed: boolean
}

interface RainbowChallengeCardProps {
  chores: Chore[]
  onComplete: (choreId: string) => void
}

export default function RainbowChallengeCard({ chores, onComplete }: RainbowChallengeCardProps) {
  const completedCount = chores.filter(c => c.completed).length
  const allDone = completedCount >= 3

  const handleComplete = async (id: string) => {
    onComplete(id)
    if (completedCount + 1 >= 3) {
      await playRainbowSound()
    }
  }

  return (
    <div className="bg-white rounded-2xl shadow-lg p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-bold text-lg">🌈 レインボーチャレンジ</h3>
        <span className="text-sm text-gray-500">{completedCount}/3</span>
      </div>

      <div className="flex gap-2 mb-4">
        {[0, 1, 2].map(i => (
          <motion.div
            key={i}
            className={`flex-1 h-2 rounded-full ${i < completedCount ? 'bg-gradient-to-r from-pink-400 to-purple-500' : 'bg-gray-200'}`}
            animate={i < completedCount ? { scale: [1, 1.1, 1] } : {}}
            transition={{ duration: 0.3 }}
          />
        ))}
      </div>

      {allDone ? (
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className="text-center py-4"
        >
          <div className="text-4xl">🌈</div>
          <p className="font-bold text-purple-600 mt-2">レインボーコインゲット！</p>
        </motion.div>
      ) : (
        <div className="space-y-2">
          {chores.map(chore => (
            <motion.button
              key={chore.id}
              whileTap={{ scale: 0.95 }}
              onClick={() => !chore.completed && handleComplete(chore.id)}
              className={`w-full text-left p-3 rounded-xl border-2 transition-all ${
                chore.completed
                  ? 'border-green-400 bg-green-50 text-green-700'
                  : 'border-gray-200 bg-white hover:border-purple-300'
              }`}
            >
              <span className="mr-2">{chore.completed ? '✅' : '⬜'}</span>
              {chore.title}
            </motion.button>
          ))}
        </div>
      )}
    </div>
  )
}
