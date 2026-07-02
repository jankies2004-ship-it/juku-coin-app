import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { SCHOOLS } from '@/lib/schools'

const stripBom = (s: string) => s.charCodeAt(0) === 0xFEFF ? s.slice(1) : s

const supabase = createClient(
  stripBom(process.env.NEXT_PUBLIC_SUPABASE_URL!),
  stripBom(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!)
)

const VALID_SCHOOLS = SCHOOLS.map(s => s.value)

export async function POST(req: NextRequest) {
  const { name, birthdate, grade, family_id, school } = await req.json()

  if (!name || !birthdate) {
    return NextResponse.json({ error: '名前と生年月日は必須です' }, { status: 400 })
  }

  const schoolValue = VALID_SCHOOLS.includes(school) ? school : 'みずほ台'

  const { data: candidates } = await supabase
    .from('students')
    .select('id, name')
    .eq('birthdate', birthdate)

  const existing = (candidates ?? []).find((s: { id: string; name: string }) => s.name === name)
  if (existing) {
    return NextResponse.json({ error: 'この名前と生年月日はすでに登録されています' }, { status: 409 })
  }

  const { data: newStudent, error } = await supabase
    .from('students')
    .insert({
      name,
      birthdate,
      grade: grade || '未設定',
      school: schoolValue,
      ...(family_id ? { family_id } : {}),
    })
    .select()
    .single()

  if (error || !newStudent) {
    return NextResponse.json({ error: error?.message ?? '登録に失敗しました' }, { status: 500 })
  }

  await supabase.from('coin_balance').insert({
    student_id: newStudent.id,
    silver_coins: 0,
    gold_coins: 0,
  })

  return NextResponse.json({ student: newStudent })
}
