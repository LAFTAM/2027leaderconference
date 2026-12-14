'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Settings } from 'lucide-react';
import {
  supabase,
  MealConfig,
  SeminarLocation,
  SeminarSchedule,
} from '@/lib/supabase';
import ScheduleSection from '@/components/ScheduleSection';
import MealForm from '@/components/MealForm';
import NaviButtons from '@/components/NaviButtons';

export default function HomePage() {
  const [mealConfigs, setMealConfigs] = useState<MealConfig[]>([]);
  const [locations, setLocations] = useState<SeminarLocation[]>([]);
  const [schedules, setSchedules] = useState<SeminarSchedule[]>([]);

  const fetchAll = async () => {
    const [mRes, lRes, sRes] = await Promise.all([
      supabase.from('meal_configs').select('*').order('sort_order'),
      supabase.from('seminar_locations').select('*').order('id'),
      supabase.from('seminar_schedules').select('*').order('sort_order'),
    ]);

    if (mRes.data) setMealConfigs(mRes.data as MealConfig[]);
    if (lRes.data) setLocations(lRes.data as SeminarLocation[]);
    if (sRes.data) setSchedules(sRes.data as SeminarSchedule[]);
  };

  useEffect(() => {
    fetchAll();

    // 관리자 변경 사항 실시간 동기화 구독
    const channel = supabase
      .channel('seminar-public-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'meal_configs' }, fetchAll)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'seminar_locations' }, fetchAll)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'seminar_schedules' }, fetchAll)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  return (
    <main className="max-w-2xl mx-auto px-4 py-6 pb-16 space-y-6">
      {/* 상단 헤더 */}
      <header className="bg-gradient-to-r from-blue-700 to-indigo-800 text-white rounded-2xl p-6 shadow-md relative">
        <div className="flex items-start justify-between">
          <div>
            <span className="inline-block px-2.5 py-1 rounded-full bg-white/20 text-xs font-semibold mb-2">
              2026. 02. 24(수) — 02. 27(토)
            </span>
            <h1 className="text-2xl font-extrabold tracking-tight">2026 정기 세미나 포털</h1>
            <p className="text-blue-100 text-sm mt-1">
              일정 확인 · 식사 신청 · 오시는 길 내비게이션 연결
            </p>
          </div>
          <Link
            href="/admin"
            title="관리자 페이지"
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition"
          >
            <Settings className="w-5 h-5" />
          </Link>
        </div>
      </header>

      {/* 1. 식사 신청 섹션 */}
      <MealForm mealConfigs={mealConfigs} />

      {/* 2. 내비게이션 연동 섹션 */}
      <NaviButtons locations={locations} />

      {/* 3. 세미나 일정표 섹션 */}
      <ScheduleSection schedules={schedules} />
    </main>
  );
}
