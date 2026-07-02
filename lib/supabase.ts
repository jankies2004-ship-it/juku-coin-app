import { createClient } from '@supabase/supabase-js'

const stripBom = (s: string) => s.charCodeAt(0) === 0xFEFF ? s.slice(1) : s

const supabaseUrl = stripBom(process.env.NEXT_PUBLIC_SUPABASE_URL!)
const supabaseAnonKey = stripBom(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!)

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

export type Database = {
  public: {
    Tables: {
      students: {
        Row: {
          id: string
          name: string
          grade: string
          school: string
          parent_id: string | null
          birthdate: string
          created_at: string
        }
        Insert: Omit<Database['public']['Tables']['students']['Row'], 'id' | 'created_at'>
        Update: Partial<Database['public']['Tables']['students']['Insert']>
      }
      parents: {
        Row: {
          id: string
          name: string
          email: string
          birthdate: string
          created_at: string
        }
        Insert: Omit<Database['public']['Tables']['parents']['Row'], 'id' | 'created_at'>
        Update: Partial<Database['public']['Tables']['parents']['Insert']>
      }
      print_submissions: {
        Row: {
          id: string
          student_id: string
          image_url: string
          status: 'pending' | 'approved' | 'rejected'
          coins_awarded: number
          submitted_at: string
          reviewed_at: string | null
          reviewer_id: string | null
        }
        Insert: Omit<Database['public']['Tables']['print_submissions']['Row'], 'id' | 'submitted_at'>
        Update: Partial<Database['public']['Tables']['print_submissions']['Insert']>
      }
      coin_history: {
        Row: {
          id: string
          student_id: string
          amount: number
          type: 'silver' | 'gold' | 'rainbow' | 'rare'
          reason: string
          created_at: string
        }
        Insert: Omit<Database['public']['Tables']['coin_history']['Row'], 'id' | 'created_at'>
        Update: Partial<Database['public']['Tables']['coin_history']['Insert']>
      }
      coin_balance: {
        Row: {
          student_id: string
          silver: number
          gold: number
          rainbow: number
          rare: number
          updated_at: string
        }
        Insert: Omit<Database['public']['Tables']['coin_balance']['Row'], 'updated_at'>
        Update: Partial<Database['public']['Tables']['coin_balance']['Insert']>
      }
      rare_drop_tracker: {
        Row: {
          id: string
          student_id: string
          week_start: string
          dropped: boolean
          created_at: string
        }
        Insert: Omit<Database['public']['Tables']['rare_drop_tracker']['Row'], 'id' | 'created_at'>
        Update: Partial<Database['public']['Tables']['rare_drop_tracker']['Insert']>
      }
      chore_templates: {
        Row: {
          id: string
          parent_id: string
          title: string
          description: string | null
          coin_reward: number
          coin_type: 'silver' | 'gold'
          created_at: string
        }
        Insert: Omit<Database['public']['Tables']['chore_templates']['Row'], 'id' | 'created_at'>
        Update: Partial<Database['public']['Tables']['chore_templates']['Insert']>
      }
      rainbow_challenges: {
        Row: {
          id: string
          student_id: string
          chore_id: string
          completed: boolean
          completed_at: string | null
          week_start: string
          created_at: string
        }
        Insert: Omit<Database['public']['Tables']['rainbow_challenges']['Row'], 'id' | 'created_at'>
        Update: Partial<Database['public']['Tables']['rainbow_challenges']['Insert']>
      }
      messages: {
        Row: {
          id: string
          from_id: string
          to_id: string
          content: string
          read: boolean
          created_at: string
        }
        Insert: Omit<Database['public']['Tables']['messages']['Row'], 'id' | 'created_at'>
        Update: Partial<Database['public']['Tables']['messages']['Insert']>
      }
    }
  }
}
