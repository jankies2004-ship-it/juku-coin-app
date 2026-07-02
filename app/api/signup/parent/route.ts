import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const stripBom = (s: string) => s.charCodeAt(0) === 0xFEFF ? s.slice(1) : s

const supabase = createClient(
  stripBom(process.env.NEXT_PUBLIC_SUPABASE_URL!),
  stripBom(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!)
)

export async function POST(req: NextRequest) {
  const { name, birthdate } = await req.json()

  if (!name || !birthdate) {
    return NextResponse.json({ error: '名前と生年月日は必須です' }, { status: 400 })
  }

  const { data: candidates } = await supabase
    .from('parents')
    .select('id, name')
    .eq('birthdate', birthdate)

  const existing = (candidates ?? []).find((p: { id: string; name: string }) => p.name === name)
  if (existing) {
    return NextResponse.json({ error: 'この名前と生年月日はすでに登録されています' }, { status: 409 })
  }

  const { data: newParent, error } = await supabase
    .from('parents')
    .insert({
      name,
      birthdate,
      email: `user_${birthdate}@juku.local`,
    })
    .select()
    .single()

  if (error || !newParent) {
    return NextResponse.json({ error: error?.message ?? '登録に失敗しました' }, { status: 500 })
  }

  return NextResponse.json({ parent: newParent })
}
