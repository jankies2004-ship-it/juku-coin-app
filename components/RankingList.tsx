'use client'

import { motion } from 'framer-motion'

interface RankingEntry {
  rank: number
  name: string
  total_coins: number
  silver: number
  gold: number
  student_id: string
}

interface RankingListProps {
  entries: RankingEntry[]
  currentStudentId?: string
}

const medalEmoji = ['🥇', '🥈', '🥉']

export default function RankingList({ entries, currentStudentId }: RankingListProps) {
  return (
    <div className="space-y-2">
      {entries.map((entry, i) => {
        const isMe = entry.student_id === currentStudentId
        return (
          <motion.div
            key={entry.student_id}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.05 }}
            className={`flex items-center gap-3 p-3 rounded-xl ${
              isMe ? 'bg-yellow-50 border-2 border-yellow-400' : 'bg-white border border-gray-100'
            } shadow-sm`}
          >
            <div className="w-8 text-center font-bold text-lg">
              {entry.rank <= 3 ? medalEmoji[entry.rank - 1] : `${entry.rank}`}
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-medium">
                {entry.name}
                {isMe && <span className="ml-2 text-xs text-yellow-600">（あなた）</span>}
              </div>
              <div className="text-xs text-gray-400 mt-0.5">🥈{entry.silver}枚・🥇{entry.gold}枚</div>
            </div>
            <div className="font-bold text-yellow-600 shrink-0">{entry.total_coins} 点</div>
          </motion.div>
        )
      })}
    </div>
  )
}
