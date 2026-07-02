export interface RankingEntry {
  rank: number
  name: string
  total_coins: number
  silver: number
  gold: number
  student_id: string
}

interface CoinBalanceRow {
  student_id: string
  silver_coins: number
  gold_coins: number
}

// 点数（シルバー+ゴールド×5）の降順、同点は名前の五十音順。
// 同点の生徒には同じ順位を割り当て、番号は飛ばさない（例: 1, 2, 2, 3）。
export function buildRanking(rows: CoinBalanceRow[], nameMap: Record<string, string>): RankingEntry[] {
  const withNames = rows.filter(r => nameMap[r.student_id])

  const sorted = [...withNames].sort((a, b) => {
    const totalA = a.silver_coins + a.gold_coins * 5
    const totalB = b.silver_coins + b.gold_coins * 5
    if (totalB !== totalA) return totalB - totalA
    return nameMap[a.student_id].localeCompare(nameMap[b.student_id], 'ja')
  })

  const entries: RankingEntry[] = []
  let prevTotal: number | null = null
  let rank = 0
  for (const r of sorted) {
    const total = r.silver_coins + r.gold_coins * 5
    if (total !== prevTotal) {
      rank += 1
      prevTotal = total
    }
    entries.push({
      rank,
      name: nameMap[r.student_id],
      total_coins: total,
      silver: r.silver_coins,
      gold: r.gold_coins,
      student_id: r.student_id,
    })
  }

  return entries
}
