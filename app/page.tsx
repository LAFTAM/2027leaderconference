'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Settings,
  ChevronDown,
  Utensils,
  Navigation,
  Calendar,
  Menu,
} from 'lucide-react';
import {
  supabase,
  MealConfig,
  SeminarLocation,
  SeminarSchedule,
  SeminarSettings,
} from '@/lib/supabase';
import ScheduleSection from '@/components/ScheduleSection';
import MealForm from '@/components/MealForm';
import NaviButtons from '@/components/NaviButtons';

export default function HomePage() {
  const [settings, setSettings] = useState<SeminarSettings>({
    id: 1,
    badge_text: '2026. 02. 24(수) — 02. 27(토)',
    main_title: '2026 정기 세미나 포털',
    sub_title: '일정 확인 · 식사 신청 · 오시는 길 내비게이션 연결',
    admin_pin: '1234',
  });
  const [mealConfigs, setMealConfigs] = useState<MealConfig[]>([]);
  const [locations, setLocations] = useState<SeminarLocation[]>([]);
  const [schedules, setSchedules] = useState<SeminarSchedule[]>([]);

  // 상단 빠른 메뉴 드롭다운 상태
  const [navMenuOpen, setNavMenuOpen] = useState(false);

  // 각 섹션별 드롭다운(접기/펼치기) 상태
  const [openSections, setOpenSections] = useState({
    meal: true,
    navi: true,
    schedule: true,
  });

  const toggleSection = (key: 'meal' | 'navi' | 'schedule') => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const jumpToSection = (key: 'meal' | 'navi' | 'schedule', elementId: string) => {
    setOpenSections((prev) => ({ ...prev, [key]: true }));
    setNavMenuOpen(false);
    setTimeout(() => {
      const el = document.getElementById(elementId);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  const fetchAll = async () => {
    const [setRes, mRes, lRes, sRes] = await Promise.all([
      supabase.from('seminar_settings').select('*').eq('id', 1).maybeSingle(),
      supabase.from('meal_configs').select('*').order('sort_order'),
      supabase.from('seminar_locations').select('*').order('id'),
      supabase.from('seminar_schedules').select('*').order('sort_order'),
    ]);

    if (setRes.data) setSettings(setRes.data as SeminarSettings);
    if (mRes.data) setMealConfigs(mRes.data as MealConfig[]);
    if (lRes.data) setLocations(lRes.data as SeminarLocation[]);
    if (sRes.data) setSchedules(sRes.data as SeminarSchedule[]);
  };

  useEffect(() => {
    fetchAll();

    const channel = supabase
      .channel('seminar-public-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'seminar_settings' }, fetchAll)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'meal_configs' }, fetchAll)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'seminar_locations' }, fetchAll)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'seminar_schedules' }, fetchAll)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  return (
    <main className="max-w-2xl mx-auto px-4 py-6 pb-20 space-y-4">
      {/* 상단 고정 빠른 이동 드롭다운 바 */}
      <div className="sticky top-2 z-30 bg-white/95 backdrop-blur border border-slate-200 rounded-2xl shadow-sm px-4 py-2.5 flex items-center justify-between">
        <div className="relative">
          <button
            type="button"
            onClick={() => setNavMenuOpen(!navMenuOpen)}
            className="flex items-center gap-2 text-sm font-bold text-slate-800 hover:text-blue-600 transition"
          >
            <Menu className="w-4 h-4 text-blue-600" />
            <span>메뉴 바로가기</span>
            <ChevronDown
              className={`w-4 h-4 text-slate-400 transition-transform ${
                navMenuOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {navMenuOpen && (
            <div className="absolute left-0 mt-2 w-56 bg-white rounded-xl shadow-lg border border-slate-200 py-1.5 z-40">
              <button
                type="button"
                onClick={() => jumpToSection('meal', 'section-meal')}
                className="w-full px-4 py-2.5 text-left text-sm text-slate-700 hover:bg-blue-50 hover:text-blue-700 flex items-center gap-2.5 font-medium"
              >
                <Utensils className="w-4 h-4 text-blue-600" />
                <span>식사 신청 및 변경</span>
              </button>
              <button
                type="button"
                onClick={() => jumpToSection('navi', 'section-navi')}
                className="w-full px-4 py-2.5 text-left text-sm text-slate-700 hover:bg-blue-50 hover:text-blue-700 flex items-center gap-2.5 font-medium"
              >
                <Navigation className="w-4 h-4 text-emerald-600" />
                <span>내비게이션 길안내</span>
              </button>
              <button
                type="button"
                onClick={() => jumpToSection('schedule', 'section-schedule')}
                className="w-full px-4 py-2.5 text-left text-sm text-slate-700 hover:bg-blue-50 hover:text-blue-700 flex items-center gap-2.5 font-medium"
              >
                <Calendar className="w-4 h-4 text-indigo-600" />
                <span>세미나 일정표</span>
              </button>
              <div className="border-t border-slate-100 my-1" />
              <Link
                href="/admin"
                onClick={() => setNavMenuOpen(false)}
                className="w-full px-4 py-2.5 text-left text-sm text-slate-600 hover:bg-slate-50 flex items-center gap-2.5 font-medium"
              >
                <Settings className="w-4 h-4 text-slate-500" />
                <span>관리자(ADMIN) 설정</span>
              </Link>
            </div>
          )}
        </div>

        <Link
          href="/admin"
          className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
        >
          <Settings className="w-3.5 h-3.5" />
          <span>ADMIN</span>
        </Link>
      </div>

      {/* 상단 헤더 (DB에서 제목/기간/부제목 실시간 연동) */}
      <header className="bg-gradient-to-r from-blue-700 to-indigo-800 text-white rounded-2xl p-6 shadow-md">
        <span className="inline-block px-2.5 py-1 rounded-full bg-white/20 text-xs font-semibold mb-2">
          {settings.badge_text}
        </span>
        <h1 className="text-2xl font-extrabold tracking-tight">{settings.main_title}</h1>
        <p className="text-blue-100 text-sm mt-1">{settings.sub_title}</p>
      </header>

      {/* 1. 식사 신청 드롭다운 섹션 */}
      <div id="section-meal" className="scroll-mt-16">
        <button
          type="button"
          onClick={() => toggleSection('meal')}
          className="w-full bg-white px-5 py-3.5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between text-left hover:bg-slate-50 transition"
        >
          <span className="flex items-center gap-2 font-bold text-slate-900 text-base">
            <Utensils className="w-5 h-5 text-blue-600" />
            <span>1. 식사 신청 및 변경</span>
          </span>
          <ChevronDown
            className={`w-5 h-5 text-slate-500 transition-transform ${
              openSections.meal ? 'rotate-180' : ''
            }`}
          />
        </button>
        {openSections.meal && (
          <div className="mt-2">
            <MealForm mealConfigs={mealConfigs} />
          </div>
        )}
      </div>

      {/* 2. 내비게이션 연동 드롭다운 섹션 */}
      <div id="section-navi" className="scroll-mt-16">
        <button
          type="button"
          onClick={() => toggleSection('navi')}
          className="w-full bg-white px-5 py-3.5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between text-left hover:bg-slate-50 transition"
        >
          <span className="flex items-center gap-2 font-bold text-slate-900 text-base">
            <Navigation className="w-5 h-5 text-emerald-600" />
            <span>2. 오시는 길 · 내비게이션 안내</span>
          </span>
          <ChevronDown
            className={`w-5 h-5 text-slate-500 transition-transform ${
              openSections.navi ? 'rotate-180' : ''
            }`}
          />
        </button>
        {openSections.navi && (
          <div className="mt-2">
            <NaviButtons locations={locations} />
          </div>
        )}
      </div>

      {/* 3. 세미나 일정표 드롭다운 섹션 */}
      <div id="section-schedule" className="scroll-mt-16">
        <button
          type="button"
          onClick={() => toggleSection('schedule')}
          className="w-full bg-white px-5 py-3.5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between text-left hover:bg-slate-50 transition"
        >
          <span className="flex items-center gap-2 font-bold text-slate-900 text-base">
            <Calendar className="w-5 h-5 text-indigo-600" />
            <span>3. 세미나 일정표</span>
          </span>
          <ChevronDown
            className={`w-5 h-5 text-slate-500 transition-transform ${
              openSections.schedule ? 'rotate-180' : ''
            }`}
          />
        </button>
        {openSections.schedule && (
          <div className="mt-2">
            <ScheduleSection schedules={schedules} />
          </div>
        )}
      </div>
    </main>
  );
}
