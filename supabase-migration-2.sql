-- Add missing columns to students table
ALTER TABLE students ADD COLUMN IF NOT EXISTS grade TEXT DEFAULT '未設定';
ALTER TABLE students ADD COLUMN IF NOT EXISTS school TEXT DEFAULT 'Mizuhodai';

-- Make school_id nullable since we use school text field instead
ALTER TABLE students ALTER COLUMN school_id DROP NOT NULL;
