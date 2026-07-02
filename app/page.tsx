import Link from 'next/link'

export default function Home() {
  return (
    <main className="min-h-screen bg-gradient-to-b from-indigo-50 to-purple-50 flex flex-col items-center justify-center p-6">
      <div className="text-center mb-8">
        <div className="text-6xl mb-4">🪙</div>
        <h1 className="text-3xl font-bold text-gray-800">小学部アプリ</h1>
      </div>

      <div className="w-full max-w-sm bg-white rounded-2xl shadow p-4 mb-6 text-sm text-gray-600 space-y-1">
        <p>📄 課題・宿題を出す → 🪙 コインをもらう → 🏆 ランキング上位を目指そう！</p>
        <p className="text-xs text-gray-400">①保護者が課題・宿題を写真で提出　②コインがすぐもらえる　③ランキングで競おう</p>
      </div>

      <div className="w-full max-w-sm space-y-4">
        <Link href="/child">
          <div className="bg-gradient-to-r from-blue-400 to-purple-500 text-white rounded-2xl p-5 shadow-lg flex items-center gap-4 hover:scale-105 transition-transform cursor-pointer">
            <span className="text-4xl">🧒</span>
            <div>
              <p className="font-bold text-lg">こども</p>
              <p className="text-white/80 text-sm">課題・宿題を出してコインをもらおう！</p>
            </div>
          </div>
        </Link>

        <Link href="/parent">
          <div className="bg-gradient-to-r from-green-400 to-teal-500 text-white rounded-2xl p-5 shadow-lg flex items-center gap-4 hover:scale-105 transition-transform cursor-pointer">
            <span className="text-4xl">👨‍👩‍👧</span>
            <div>
              <p className="font-bold text-lg">保護者</p>
              <p className="text-white/80 text-sm">プリント提出・こどものコイン確認</p>
            </div>
          </div>
        </Link>

        <Link href="/school">
          <div className="bg-gradient-to-r from-orange-400 to-red-500 text-white rounded-2xl p-5 shadow-lg flex items-center gap-4 hover:scale-105 transition-transform cursor-pointer">
            <span className="text-4xl">👩‍🏫</span>
            <div>
              <p className="font-bold text-lg">先生用</p>
              <p className="text-white/80 text-sm">ランキング・コイン管理</p>
            </div>
          </div>
        </Link>
      </div>
    </main>
  )
}
