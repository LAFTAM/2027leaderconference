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
  age?: string;
  gender?: string;
  cell_group?: string;
  phone: string;
  phone_last4: string;
  airport_arrival?: string;
  airport_departure?: string;
  note?: string;
  updated_at?: string;
}

export interface MealConfig {
  slot_key: string;
  label: string;
  menu: string; // 쉼표(,)로 구분된 복수 메뉴 목록
  is_locked: boolean;
  sort_order: number;
}

export interface MealRegistration {
  user_key: string;
  name: string;
  phone_last4: string;
  // 기존 boolean 값(true/false)과 새로운 선택 메뉴명(string) 모두 호환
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

// 쉼표(,) 또는 슬래시(|)로 구분된 메뉴 문자열을 배열로 파싱
export function parseMenuOptions(menuStr: string): string[] {
  if (!menuStr) return ['기본 식단'];
  const items = menuStr
    .split(/[,|]/)
    .map((s) => s.trim())
    .filter(Boolean);
  return items.length > 0 ? items : ['기본 식단'];
}

// 저장된 meals[slot_key] 값을 표시용 메뉴 문자열로 정규화 (''이면 미신청)
export function getSelectedMealLabel(
  val: string | boolean | undefined,
  options: string[]
): string {
  if (!val || val === '미신청') return '';
  if (val === true) return options[0] || '신청함';
  return String(val);
}
