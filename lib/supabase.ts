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
  menu: string;
  is_locked: boolean;
  sort_order: number;
}

export interface MealRegistration {
  user_key: string;
  name: string;
  phone_last4: string;
  meals: Record<string, boolean>;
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
