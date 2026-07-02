-- Add family_id to students for sibling grouping
ALTER TABLE students ADD COLUMN IF NOT EXISTS family_id UUID;
CREATE INDEX IF NOT EXISTS idx_students_family_id ON students(family_id);
