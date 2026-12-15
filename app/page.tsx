'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Plane,
  Utensils,
  Navigation,
  Calendar,
  RefreshCw,
  LayoutGrid,
  SlidersHorizontal,
} from 'lucide-react';
import {
  supabase,
  isSupabaseConfigured,
  MealConfig,
  MealRegistration,
  SeminarLocation,
  SeminarSchedule,
  SeminarSettings,
} from '@/lib/supabase';
import FlightForm from '@/components/FlightForm';
import ScheduleSection from '@/components/ScheduleSection';
import MealForm from '@/components/MealForm';
import NaviButtons from '@/components/NaviButtons';

// 메뉴 순서: 항공편 체크 작성 / 일정표 / 식사 신청 / 길안내
type TabFilter = 'flight' | 'schedule' | 'meal' | 'navi';

export default function HomePage() {
  const [settings, setSettings] = useState<SeminarSettings>({
    id: 1,
    badge_text: '2026. 02. 24(수) — 02. 27(토) · JEJU',
    main_title: '2027 리더 컨퍼런스',
    sub_title: '항공편 체크 · 일정표 · 식사 신청 · 길안내',
    admin_pin: '1234',
  });
  const [mealConfigs, setMealConfigs] = useState<MealConfig[]>([]);
  const [registrations, setRegistrations] = useState<MealRegistration[]>([]);
  const [locations, setLocations] = useState<SeminarLocation[]>([]);
  const [schedules, setSchedules] = useState<SeminarSchedule[]>([]);

  const [syncStatus, setSyncStatus] = useState<'checking' | 'ok' | 'error'>('checking');
  const [lastSyncedAt, setLastSyncedAt] = useState<string>('');

  const [activeTab, setActiveTab] = useState<TabFilter>('flight');
  const [appLauncherOpen, setAppLauncherOpen] = useState(false);

  const selectMenuFromLauncher = (tab: TabFilter) => {
    setActiveTab(tab);
    setAppLauncherOpen(false);
  };

  const fetchAll = async () => {
    if (!isSupabaseConfigured) {
      setSyncStatus('error');
      return;
    }

    setSyncStatus('checking');
    try {
      const [setRes, mRes, rRes, lRes, sRes] = await Promise.all([
        supabase.from('seminar_settings').select('*').eq('id', 1).maybeSingle(),
        supabase.from('meal_configs').select('*').order('sort_order'),
        supabase.from('meal_registrations').select('user_key, name, phone_last4, meals, updated_at'),
        supabase.from('seminar_locations').select('*').order('id'),
        supabase.from('seminar_schedules').select('*').order('sort_order'),
      ]);

      if (setRes.error || mRes.error || rRes.error || lRes.error || sRes.error) {
        setSyncStatus('error');
        return;
      }

      if (setRes.data) setSettings(setRes.data as SeminarSettings);
      if (mRes.data) setMealConfigs(mRes.data as MealConfig[]);
      if (rRes.data) setRegistrations(rRes.data as MealRegistration[]);
      if (lRes.data) setLocations(lRes.data as SeminarLocation[]);
      if (sRes.data) setSchedules(sRes.data as SeminarSchedule[]);

      setSyncStatus('ok');
      const now = new Date();
      setLastSyncedAt(
        `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(
          now.getSeconds()
        ).padStart(2, '0')}`
      );
    } catch {
      setSyncStatus('error');
    }
  };

  useEffect(() => {
    fetchAll();

    const channel = supabase
      .channel('seminar-public-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'seminar_settings' }, fetchAll)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'meal_configs' }, fetchAll)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'meal_registrations' }, fetchAll)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'seminar_locations' }, fetchAll)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'seminar_schedules' }, fetchAll)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  return (
    <div className="min-h-screen bg-white text-[#111111] flex flex-col">
      <header className="w-full border-b border-[#E5E4DF] bg-white/95 backdrop-blur sticky top-0 z-30">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between text-xs">
          <div className="flex items-center gap-3">
            <span className="font-semibold tracking-widecaps text-[#111111] uppercase">
              2027 NEWSOUND
            </span>
            <span className="text-[#DCDAD4] hidden sm:inline">|</span>
            <button
              type="button"
              onClick={fetchAll}
              title={lastSyncedAt ? `마지막 동기화: ${lastSyncedAt}` : 'DB 동기화 확인'}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-[#E5E4DF] bg-[#FAF9F6] hover:border-[#111111] text-[#55544F] transition"
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  syncStatus === 'ok'
                    ? 'bg-[#2E7D32]'
                    : syncStatus === 'error'
                    ? 'bg-[#C62828]'
                    : 'bg-[#B28704] animate-pulse'
                }`}
              />
              <span>
                {syncStatus === 'checking'
                  ? 'SYNCING'
                  : syncStatus === 'ok'
                  ? `SYNCED${lastSyncedAt ? ` · ${lastSyncedAt}` : ''}`
                  : 'OFFLINE'}
              </span>
              <RefreshCw className={`w-3 h-3 ${syncStatus === 'checking' ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <div className="flex items-center gap-2 relative">
            <button
              type="button"
              onClick={() => setAppLauncherOpen(!appLauncherOpen)}
              title="메뉴 바로가기"
              className="p-2 border border-[#E5E4DF] bg-[#FAF9F6] hover:border-[#111111] text-[#111111] transition"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>

            {appLauncherOpen && (
              <div className="absolute right-0 top-11 w-60 bg-white border border-[#111111] shadow-lg p-2 z-50">
                <div className="px-3 py-1.5 text-[10px] tracking-widecaps text-[#767570] uppercase border-b border-[#EFECE6]">
                  QUICK NAVIGATION
                </div>
                <div className="py-1 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => selectMenuFromLauncher('flight')}
                    className="w-full px-3 py-2 text-left text-xs text-[#111111] hover:bg-[#FAF9F6] flex items-center gap-2.5"
                  >
                    <Plane className="w-3.5 h-3.5 text-[#55544F]" />
                    <span>항공편 체크 작성</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => selectMenuFromLauncher('schedule')}
                    className="w-full px-3 py-2 text-left text-xs text-[#111111] hover:bg-[#FAF9F6] flex items-center gap-2.5"
                  >
                    <Calendar className="w-3.5 h-3.5 text-[#55544F]" />
                    <span>일정표</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => selectMenuFromLauncher('meal')}
                    className="w-full px-3 py-2 text-left text-xs text-[#111111] hover:bg-[#FAF9F6] flex items-center gap-2.5"
                  >
                    <Utensils className="w-3.5 h-3.5 text-[#55544F]" />
                    <span>식사 신청</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => selectMenuFromLauncher('navi')}
                    className="w-full px-3 py-2 text-left text-xs text-[#111111] hover:bg-[#FAF9F6] flex items-center gap-2.5"
                  >
                    <Navigation className="w-3.5 h-3.5 text-[#55544F]" />
                    <span>길안내</span>
                  </button>
                  <div className="border-t border-[#EFECE6] my-1" />
                  <Link
                    href="/admin"
                    onClick={() => setAppLauncherOpen(false)}
                    className="w-full px-3 py-2 text-left text-xs text-[#55544F] hover:bg-[#FAF9F6] flex items-center gap-2.5"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>ADMIN 관리</span>
                  </Link>
                </div>
              </div>
            )}

            <Link
              href="/admin"
              className="px-3.5 py-2 border border-[#111111] bg-white hover:bg-[#111111] text-[#111111] hover:text-white text-xs tracking-wide transition flex items-center gap-1.5"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>ADMIN</span>
            </Link>
          </div>
        </div>
      </header>

      <section className="w-full bg-[#FAF9F6] border-b border-[#E5E4DF]">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-9 sm:py-12">
          <p className="text-[11px] font-medium tracking-widecaps text-[#767570] uppercase mb-2.5">
            {settings.badge_text}
          </p>
          <h1 className="text-2xl sm:text-4xl font-normal tracking-editorial text-[#111111] leading-tight">
            {settings.main_title}
          </h1>
          <p className="text-xs sm:text-sm text-[#55544F] mt-2.5">{settings.sub_title}</p>
        </div>
      </section>

      {/* 메뉴 순서: 항공편 체크 작성 / 일정표 / 식사 신청 / 길안내 */}
      <nav className="border-b border-[#E5E4DF] bg-white">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 flex items-center gap-6 overflow-x-auto text-xs sm:text-sm">
          <button
            type="button"
            onClick={() => setActiveTab('flight')}
            className={`py-4 border-b-2 whitespace-nowrap flex items-center gap-2 transition ${
              activeTab === 'flight'
                ? 'border-[#111111] text-[#111111] font-medium'
                : 'border-transparent text-[#767570] hover:text-[#111111]'
            }`}
          >
            <Plane className="w-4 h-4" />
            <span>항공편 체크 작성</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('schedule')}
            className={`py-4 border-b-2 whitespace-nowrap flex items-center gap-2 transition ${
              activeTab === 'schedule'
                ? 'border-[#111111] text-[#111111] font-medium'
                : 'border-transparent text-[#767570] hover:text-[#111111]'
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>일정표</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('meal')}
            className={`py-4 border-b-2 whitespace-nowrap flex items-center gap-2 transition ${
              activeTab === 'meal'
                ? 'border-[#111111] text-[#111111] font-medium'
                : 'border-transparent text-[#767570] hover:text-[#111111]'
            }`}
          >
            <Utensils className="w-4 h-4" />
            <span>식사 신청</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('navi')}
            className={`py-4 border-b-2 whitespace-nowrap flex items-center gap-2 transition ${
              activeTab === 'navi'
                ? 'border-[#111111] text-[#111111] font-medium'
                : 'border-transparent text-[#767570] hover:text-[#111111]'
            }`}
          >
            <Navigation className="w-4 h-4" />
            <span>길안내</span>
          </button>
        </div>
      </nav>

      <main className="max-w-3xl w-full mx-auto px-4 sm:px-6 py-8 pb-20 flex-1">
        {syncStatus === 'error' && (
          <div className="mb-6 p-4 bg-[#FDF4F3] border border-[#F2C7C4] text-[#8A1C1C] text-xs space-y-1">
            <div className="font-medium text-sm">데이터베이스(Supabase) 연결이 확인되지 않습니다.</div>
            <p>
              Supabase SQL Editor에서 테이블 생성 쿼리를 실행했는지 확인한 후 상단 SYNC 버튼을 눌러주세요.
            </p>
          </div>
        )}

        {activeTab === 'flight' && (
          <section>
            <div className="mb-5">
              <span className="text-[11px] font-medium tracking-widecaps text-[#767570] uppercase">
                JEJU FLIGHT CHECK
              </span>
              <h2 className="text-xl font-normal tracking-editorial text-[#111111] mt-1">
                항공편 체크 작성 (서울 ↔ 제주)
              </h2>
            </div>
            <FlightForm onSaved={fetchAll} />
          </section>
        )}

        {activeTab === 'schedule' && (
          <section>
            <div className="mb-5">
              <span className="text-[11px] font-medium tracking-widecaps text-[#767570] uppercase">
                SCHEDULE
              </span>
              <h2 className="text-xl font-normal tracking-editorial text-[#111111] mt-1">
                세미나 일정표
              </h2>
            </div>
            <ScheduleSection schedules={schedules} />
          </section>
        )}

        {activeTab === 'meal' && (
          <section>
            <div className="mb-5">
              <span className="text-[11px] font-medium tracking-widecaps text-[#767570] uppercase">
                DINING RESERVATION
              </span>
              <h2 className="text-xl font-normal tracking-editorial text-[#111111] mt-1">
                식사 신청 및 실시간 신청 현황
              </h2>
            </div>
            <MealForm
              mealConfigs={mealConfigs}
              registrations={registrations}
              onSaved={fetchAll}
            />
          </section>
        )}

        {activeTab === 'navi' && (
          <section>
            <div className="mb-5">
              <span className="text-[11px] font-medium tracking-widecaps text-[#767570] uppercase">
                WAYFINDING
              </span>
              <h2 className="text-xl font-normal tracking-editorial text-[#111111] mt-1">
                길안내 · 내비게이션 연결
              </h2>
            </div>
            <NaviButtons locations={locations} />
          </section>
        )}
      </main>

      <footer className="bg-[#FAF9F6] border-t border-[#E5E4DF] text-xs text-[#767570] py-5 px-4 sm:px-6">
        <div className="max-w-3xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span className="tracking-wide">{settings.main_title}</span>
          <span>최대 200명 실시간 동기화 지원</span>
        </div>
      </footer>
    </div>
  );
}
