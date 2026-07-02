'use client'

import { motion } from 'framer-motion'

interface CoinDisplayProps {
  silver: number
  gold: number
  rainbow?: number
  rare?: number
}

export default function CoinDisplay({ silver, gold }: CoinDisplayProps) {
  const coins = [
    { emoji: '🥈', label: 'シルバーコイン', value: silver, color: 'from-gray-300 to-gray-500' },
    { emoji: '🥇', label: 'ゴールドコイン', value: gold, color: 'from-yellow-300 to-yellow-600' },
  ]

  return (
    <div className="grid grid-cols-2 gap-3 p-4">
      {coins.map(({ emoji, label, value, color }, i) => (
        <motion.div
          key={label}
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: i * 0.1 }}
          className={`bg-gradient-to-br ${color} rounded-2xl p-4 flex flex-col items-center shadow-lg`}
        >
          <span className="text-3xl">{emoji}</span>
          <span className="text-white font-bold text-2xl mt-1">{value}</span>
          <span className="text-white/80 text-xs">{label}</span>
        </motion.div>
      ))}
    </div>
  )
}
