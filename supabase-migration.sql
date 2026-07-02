-- messages テーブル作成（未存在の場合）
CREATE TABLE IF NOT EXISTS messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  from_id UUID NOT NULL,
  to_id UUID NOT NULL,
  content TEXT NOT NULL,
  read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- birthdateカラム追加
ALTER TABLE students ADD COLUMN IF NOT EXISTS birthdate VARCHAR(8);
ALTER TABLE parents  ADD COLUMN IF NOT EXISTS birthdate VARCHAR(8);

-- auth.users参照のFK制約を削除（localStorage認証に変更したため）
ALTER TABLE print_submissions DROP CONSTRAINT IF EXISTS print_submissions_reviewer_id_fkey;

-- 古いRLSポリシーを削除
DROP POLICY IF EXISTS "Students read own" ON students;
DROP POLICY IF EXISTS "Parents read children" ON students;
DROP POLICY IF EXISTS "Public students" ON students;
DROP POLICY IF EXISTS "Read own balance" ON coin_balance;
DROP POLICY IF EXISTS "Public ranking" ON coin_balance;
DROP POLICY IF EXISTS "Student submit print" ON print_submissions;
DROP POLICY IF EXISTS "Student read own prints" ON print_submissions;
DROP POLICY IF EXISTS "Parent review prints" ON print_submissions;
DROP POLICY IF EXISTS "Read own coin history" ON coin_history;
DROP POLICY IF EXISTS "Parent manage chores" ON chore_templates;
DROP POLICY IF EXISTS "Student read chores" ON chore_templates;
DROP POLICY IF EXISTS "Student read own challenges" ON rainbow_challenges;
DROP POLICY IF EXISTS "Read own messages" ON messages;
DROP POLICY IF EXISTS "Send messages" ON messages;

-- RLS を有効化（未設定テーブルのため）
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

-- アプリ側で認証するので全テーブルをオープンに
CREATE POLICY "allow all" ON students           FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "allow all" ON parents            FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "allow all" ON print_submissions  FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "allow all" ON coin_history       FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "allow all" ON coin_balance       FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "allow all" ON rare_drop_tracker  FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "allow all" ON chore_templates    FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "allow all" ON rainbow_challenges FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "allow all" ON messages           FOR ALL USING (true) WITH CHECK (true);
