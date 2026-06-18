-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Students table
CREATE TABLE students (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  grade TEXT NOT NULL,
  school TEXT NOT NULL DEFAULT 'Mizuhodai',
  parent_id UUID,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Parents table
CREATE TABLE parents (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add foreign key for parent_id after parents table exists
ALTER TABLE students ADD CONSTRAINT students_parent_id_fkey
  FOREIGN KEY (parent_id) REFERENCES parents(id) ON DELETE SET NULL;

-- Print submissions
CREATE TABLE print_submissions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  coins_awarded INTEGER DEFAULT 0,
  submitted_at TIMESTAMPTZ DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ,
  reviewer_id UUID REFERENCES auth.users(id)
);

-- Coin history
CREATE TABLE coin_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  amount INTEGER NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('silver', 'gold', 'rainbow', 'rare')),
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Coin balance (denormalized for fast reads)
CREATE TABLE coin_balance (
  student_id UUID PRIMARY KEY REFERENCES students(id) ON DELETE CASCADE,
  silver INTEGER DEFAULT 0,
  gold INTEGER DEFAULT 0,
  rainbow INTEGER DEFAULT 0,
  rare INTEGER DEFAULT 0,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Rare drop tracker (one per student per week)
CREATE TABLE rare_drop_tracker (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  week_start DATE NOT NULL,
  dropped BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(student_id, week_start)
);

-- Chore templates (set by parents)
CREATE TABLE chore_templates (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  parent_id UUID NOT NULL REFERENCES parents(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  coin_reward INTEGER DEFAULT 1,
  coin_type TEXT DEFAULT 'silver' CHECK (coin_type IN ('silver', 'gold')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Rainbow challenges (3 chores per week = rainbow coin)
CREATE TABLE rainbow_challenges (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  chore_id UUID NOT NULL REFERENCES chore_templates(id) ON DELETE CASCADE,
  completed BOOLEAN DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  week_start DATE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Messages
CREATE TABLE messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  from_id UUID NOT NULL REFERENCES auth.users(id),
  to_id UUID NOT NULL REFERENCES auth.users(id),
  content TEXT NOT NULL,
  read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Storage bucket for print images
INSERT INTO storage.buckets (id, name, public) VALUES ('prints', 'prints', true);

-- RLS Policies
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE parents ENABLE ROW LEVEL SECURITY;
ALTER TABLE print_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE coin_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE coin_balance ENABLE ROW LEVEL SECURITY;
ALTER TABLE rare_drop_tracker ENABLE ROW LEVEL SECURITY;
ALTER TABLE chore_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE rainbow_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

-- Students can read their own data
CREATE POLICY "Students read own" ON students FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Parents read children" ON students FOR SELECT USING (
  parent_id IN (SELECT id FROM parents WHERE user_id = auth.uid())
);

-- Coin balance readable by student and parent
CREATE POLICY "Read own balance" ON coin_balance FOR SELECT USING (
  student_id IN (SELECT id FROM students WHERE user_id = auth.uid())
  OR student_id IN (SELECT id FROM students WHERE parent_id IN (SELECT id FROM parents WHERE user_id = auth.uid()))
);

-- Print submissions
CREATE POLICY "Student submit print" ON print_submissions FOR INSERT WITH CHECK (
  student_id IN (SELECT id FROM students WHERE user_id = auth.uid())
);
CREATE POLICY "Student read own prints" ON print_submissions FOR SELECT USING (
  student_id IN (SELECT id FROM students WHERE user_id = auth.uid())
);
CREATE POLICY "Parent review prints" ON print_submissions FOR UPDATE USING (
  student_id IN (SELECT id FROM students WHERE parent_id IN (SELECT id FROM parents WHERE user_id = auth.uid()))
);

-- Coin history readable by student and parent
CREATE POLICY "Read own coin history" ON coin_history FOR SELECT USING (
  student_id IN (SELECT id FROM students WHERE user_id = auth.uid())
  OR student_id IN (SELECT id FROM students WHERE parent_id IN (SELECT id FROM parents WHERE user_id = auth.uid()))
);

-- Chore templates managed by parents
CREATE POLICY "Parent manage chores" ON chore_templates FOR ALL USING (
  parent_id IN (SELECT id FROM parents WHERE user_id = auth.uid())
);
CREATE POLICY "Student read chores" ON chore_templates FOR SELECT USING (true);

-- Rainbow challenges
CREATE POLICY "Student read own challenges" ON rainbow_challenges FOR SELECT USING (
  student_id IN (SELECT id FROM students WHERE user_id = auth.uid())
);

-- Messages
CREATE POLICY "Read own messages" ON messages FOR SELECT USING (
  from_id = auth.uid() OR to_id = auth.uid()
);
CREATE POLICY "Send messages" ON messages FOR INSERT WITH CHECK (from_id = auth.uid());

-- Rankings: all students readable for ranking display
CREATE POLICY "Public ranking" ON coin_balance FOR SELECT USING (true);
CREATE POLICY "Public students" ON students FOR SELECT USING (true);
