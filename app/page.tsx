import Link from 'next/link'

export default function Home() {
  return (
    <main className="min-h-screen bg-gradient-to-b from-indigo-50 to-purple-50 flex flex-col items-center justify-center p-6">
      <div className="text-center mb-10">
        <div className="text-6xl mb-4">🪙</div>
        <h1 className="text-3xl font-bold text-gray-800">塾コインアプリ</h1>
        <p className="text-gray-500 mt-2">みずほ台校</p>
      </div>

      <div className="w-full max-w-sm space-y-4">
        <Link href="/child">
          <div className="bg-gradient-to-r from-blue-400 to-purple-500 text-white rounded-2xl p-5 shadow-lg flex items-center gap-4 hover:scale-105 transition-transform cursor-pointer">
            <span className="text-4xl">🧒</span>
            <div>
              <p className="font-bold text-lg">こども</p>
              <p className="text-white/80 text-sm">プリント提出・コイン確認</p>
            </div>
          </div>
        </Link>

        <Link href="/parent">
          <div className="bg-gradient-to-r from-green-400 to-teal-500 text-white rounded-2xl p-5 shadow-lg flex items-center gap-4 hover:scale-105 transition-transform cursor-pointer">
            <span className="text-4xl">👨‍👩‍👧</span>
            <div>
              <p className="font-bold text-lg">保護者</p>
              <p className="text-white/80 text-sm">承認・お手伝い設定</p>
            </div>
          </div>
        </Link>

        <Link href="/school">
          <div className="bg-gradient-to-r from-orange-400 to-red-500 text-white rounded-2xl p-5 shadow-lg flex items-center gap-4 hover:scale-105 transition-transform cursor-pointer">
            <span className="text-4xl">🏫</span>
            <div>
              <p className="font-bold text-lg">塾スタッフ</p>
              <p className="text-white/80 text-sm">ランキング・賞の管理</p>
            </div>
          </div>
        </Link>
      </div>
    </main>
  )
}
