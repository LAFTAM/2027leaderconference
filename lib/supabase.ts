import { createClient } from '@supabase/supabase-js';

// Vercel 연동 시 접두사가 붙은 환경변수까지 자동으로 탐색
const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SEMINAR_SUPABASE_URL ||
  process.env.NEXT_PUBLIC_STORAGE_SUPABASE_URL ||
  '';

const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SEMINAR_SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_STORAGE_SUPABASE_ANON_KEY ||
  '';

export const isSupabaseConfigured =
  Boolean(supabaseUrl) &&
  Boolean(supabaseAnonKey) &&
  !supabaseUrl.includes('placeholder');

export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-key'
);

export type MealSlotKey =
  | '24_dinner'
  | '25_lunch'
  | '25_dinner'
  | '26_lunch'
  | '26_dinner'
  | '27_lunch';

export interface SeminarSettings {
  id: number;
  badge_text: string;
  main_title: string;
  sub_title: string;
  admin_pin: string;
  updated_at?: string;
}

export interface MealConfig {
  slot_key: MealSlotKey;
  label: string;
  menu: string;
  is_locked: boolean;
  sort_order: number;
}

export interface MealRegistration {
  user_key: string;
  name: string;
  phone_last4: string;
  meals: Record<MealSlotKey, boolean>;
  updated_at?: string;
}

export interface SeminarLocation {
  id: number;
  title: string;
  address: string;
  lat: number;
  lng: number;
  note?: string;
}

export interface SeminarSchedule {
  id: number;
  day_key: string;
  time_range: string;
  title: string;
  location?: string;
  speaker?: string;
  sort_order: number;
}
