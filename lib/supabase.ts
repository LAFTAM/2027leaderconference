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
  seoul_to_jeju_airline?: string;
  seoul_to_jeju_schedule?: string;
  jeju_to_seoul_airline?: string;
  jeju_to_seoul_schedule?: string;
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

export const AIRLINE_OPTIONS = [
  '대한항공',
  '아시아나항공',
  '진에어',
  '제주항공',
  '티웨이항공',
  '에어서울',
  '이스타항공',
  '기타/직접입력',
  '미정',
];

export const SEOUL_TO_JEJU_DATE_OPTIONS = [
  '2/22(월)',
  '2/23(화)',
  '2/24(수)',
  '2/25(목)',
  '2/26(금)',
  '2/27(토)',
  '2/28(일)',
  '기타일정',
];

export const FLIGHT_DATE_OPTIONS = [
  '2/22(월)',
  '2/23(화)',
  '2/24(수)',
  '2/25(목)',
  '2/26(금)',
  '2/27(토)',
  '2/28(일)',
  '기타일정',
];

// 시간 드롭메뉴: 1 ~ 24
export const HOUR_OPTIONS = Array.from({ length: 24 }, (_, i) => String(i + 1));

// 분 드롭메뉴: 01 ~ 59, 00
export const MINUTE_OPTIONS = [
  ...Array.from({ length: 59 }, (_, i) => String(i + 1).padStart(2, '0')),
  '00',
];

export function parseMenuOptions(menuStr: string): string[] {
  if (!menuStr) return [];
  return menuStr
    .split(/[,|]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function getSelectedMealLabel(
  val: string | boolean | undefined,
  options: string[]
): string {
  if (!val || val === '미신청') return '';
  if (val === true) return options[0] || '신청함';
  return String(val);
}
