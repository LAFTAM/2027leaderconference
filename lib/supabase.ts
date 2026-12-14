import { createClient } from '@supabase/supabase-js';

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

export type MealSlotKey = string;

export interface SeminarSettings {
  id: number;
  badge_text: string;
  main_title: string;
  sub_title: string;
  admin_pin: string;
  updated_at?: string;
}

export interface Participant {
  user_key: string;
  name: string;
  cell_corps?: string;
  cell_group?: string;
  phone: string;
  phone_last4: string;
  airport_arrival?: string;
  airport_departure?: string;
  accompanying_children?: string;
  note?: string;
  updated_at?: string;
}

export interface MealConfig {
  slot_key: string;
  label: string;
  menu: string;
  is_locked: boolean;
  sort_order: number;
}

export interface MealRegistration {
  user_key: string;
  name: string;
  phone_last4: string;
  meals: Record<string, string | boolean>;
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

export function parseMenuOptions(menuStr: string): string[] {
  if (!menuStr) return ['기본 식단'];
  const items = menuStr
    .split(/[,|]/)
    .map((s) => s.trim())
    .filter(Boolean);
  return items.length > 0 ? items : ['기본 식단'];
}

export function getSelectedMealLabel(
  val: string | boolean | undefined,
  options: string[]
): string {
  if (!val || val === '미신청') return '';
  if (val === true) return options[0] || '신청함';
  return String(val);
}
