'use client'

import { motion } from 'framer-motion'

type CoinType = 'silver' | 'gold' | 'rainbow' | 'rare'

const coinConfig: Record<CoinType, { emoji: string; label: string; color: string }> = {
  silver: { emoji: '🥈', label: 'シルバー', color: 'from-gray-300 to-gray-500' },
  gold: { emoji: '🥇', label: 'ゴールド', color: 'from-yellow-300 to-yellow-600' },
  rainbow: { emoji: '🌈', label: 'レインボー', color: 'from-pink-400 via-purple-400 to-blue-400' },
  rare: { emoji: '💎', label: 'レア', color: 'from-cyan-300 to-blue-600' },
}

interface CoinDisplayProps {
  silver: number
  gold: number
  rainbow: number
  rare: number
}

export default function CoinDisplay({ silver, gold, rainbow, rare }: CoinDisplayProps) {
  const coins: { type: CoinType; value: number }[] = [
    { type: 'silver', value: silver },
    { type: 'gold', value: gold },
    { type: 'rainbow', value: rainbow },
    { type: 'rare', value: rare },
  ]

  return (
    <div className="grid grid-cols-2 gap-3 p-4">
      {coins.map(({ type, value }, i) => {
        const cfg = coinConfig[type]
        return (
          <motion.div
            key={type}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: i * 0.1 }}
            className={`bg-gradient-to-br ${cfg.color} rounded-2xl p-4 flex flex-col items-center shadow-lg`}
          >
            <span className="text-3xl">{cfg.emoji}</span>
            <span className="text-white font-bold text-2xl mt-1">{value}</span>
            <span className="text-white/80 text-xs">{cfg.label}コイン</span>
          </motion.div>
        )
      })}
    </div>
  )
}
