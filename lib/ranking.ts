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
// 同点の生徒には同じ順位を割り当て、次の順位は同点人数分スキップする（例: 1, 1, 1, 4）。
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
  let prevRank = 0
  sorted.forEach((r, i) => {
    const total = r.silver_coins + r.gold_coins * 5
    const rank = total === prevTotal ? prevRank : i + 1
    entries.push({
      rank,
      name: nameMap[r.student_id],
      total_coins: total,
      silver: r.silver_coins,
      gold: r.gold_coins,
      student_id: r.student_id,
    })
    prevTotal = total
    prevRank = rank
  })

  return entries
}
