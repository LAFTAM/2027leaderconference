'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ChevronDown,
  Utensils,
  Navigation,
  Calendar,
  RefreshCw,
  LayoutGrid,
  Settings,
} from 'lucide-react';
import {
  supabase,
  isSupabaseConfigured,
  MealConfig,
  SeminarLocation,
  SeminarSchedule,
  SeminarSettings,
} from '@/lib/supabase';
import ScheduleSection from '@/components/ScheduleSection';
import MealForm from '@/components/MealForm';
import NaviButtons from '@/components/NaviButtons';

type TabFilter = 'all' | 'meal' | 'navi' | 'schedule';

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

  const [syncStatus, setSyncStatus] = useState<'checking' | 'ok' | 'error'>('checking');
  const [lastSyncedAt, setLastSyncedAt] = useState<string>('');

  const [activeTab, setActiveTab] = useState<TabFilter>('all');
  const [appLauncherOpen, setAppLauncherOpen] = useState(false);

  const [openSections, setOpenSections] = useState({
    meal: true,
    navi: true,
    schedule: true,
  });

  const toggleSection = (key: 'meal' | 'navi' | 'schedule') => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const selectMenuFromLauncher = (tab: TabFilter) => {
    setActiveTab(tab);
    if (tab !== 'all') {
      setOpenSections((prev) => ({ ...prev, [tab]: true }));
    }
    setAppLauncherOpen(false);
  };

  const fetchAll = async () => {
    if (!isSupabaseConfigured) {
      setSyncStatus('error');
      return;
    }

    setSyncStatus('checking');
    try {
      const [setRes, mRes, lRes, sRes] = await Promise.all([
        supabase.from('seminar_settings').select('*').eq('id', 1).maybeSingle(),
        supabase.from('meal_configs').select('*').order('sort_order'),
        supabase.from('seminar_locations').select('*').order('id'),
        supabase.from('seminar_schedules').select('*').order('sort_order'),
      ]);

      if (setRes.error || mRes.error || lRes.error || sRes.error) {
        setSyncStatus('error');
        return;
      }

      if (setRes.data) setSettings(setRes.data as SeminarSettings);
      if (mRes.data) setMealConfigs(mRes.data as MealConfig[]);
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
      .on('postgres_changes', { event: '*', schema: 'public', table: 'seminar_locations' }, fetchAll)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'seminar_schedules' }, fetchAll)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* Google.com 스타일 상단 네비게이션 바 */}
      <header className="w-full px-4 sm:px-6 py-3 flex items-center justify-between text-xs sm:text-sm text-[#202124]">
        <div className="flex items-center gap-3">
          <span className="text-[#5F6368] font-medium hidden sm:inline">{settings.badge_text}</span>
          <button
            type="button"
            onClick={fetchAll}
            title={lastSyncedAt ? `마지막 동기화: ${lastSyncedAt}` : 'DB 동기화 확인'}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full hover:bg-[#F1F3F4] text-[#5F6368] transition"
          >
            <span
              className={`w-2 h-2 rounded-full ${
                syncStatus === 'ok'
                  ? 'bg-[#34A853]'
                  : syncStatus === 'error'
                  ? 'bg-[#EA4335]'
                  : 'bg-[#FBBC05] animate-pulse'
              }`}
            />
            <span>
              {syncStatus === 'checking'
                ? '동기화 중...'
                : syncStatus === 'ok'
                ? `동기화됨${lastSyncedAt ? ` · ${lastSyncedAt}` : ''}`
                : '연결 확인 필요'}
            </span>
            <RefreshCw className={`w-3 h-3 ${syncStatus === 'checking' ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="flex items-center gap-2 relative">
          <button
            type="button"
            onClick={() => setAppLauncherOpen(!appLauncherOpen)}
            title="메뉴 바로가기"
            className="p-2 rounded-full hover:bg-[#F1F3F4] text-[#5F6368] transition"
          >
            <LayoutGrid className="w-5 h-5" />
          </button>

          {appLauncherOpen && (
            <div className="absolute right-0 top-11 w-64 bg-[#F8FAFD] rounded-3xl shadow-google border border-[#DADCE0] p-3 z-50">
              <div className="bg-white rounded-2xl p-2 grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => selectMenuFromLauncher('all')}
                  className="flex flex-col items-center justify-center p-3 rounded-xl hover:bg-[#F1F3F4] transition text-center"
                >
                  <div className="w-9 h-9 rounded-full bg-[#E8F0FE] text-[#1A73E8] flex items-center justify-center font-bold text-sm mb-1">
                    G
                  </div>
                  <span className="text-xs font-medium text-[#202124]">전체 보기</span>
                </button>
                <button
                  type="button"
                  onClick={() => selectMenuFromLauncher('meal')}
                  className="flex flex-col items-center justify-center p-3 rounded-xl hover:bg-[#F1F3F4] transition text-center"
                >
                  <div className="w-9 h-9 rounded-full bg-[#FCE8E6] text-[#EA4335] flex items-center justify-center mb-1">
                    <Utensils className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-medium text-[#202124]">식사 신청</span>
                </button>
                <button
                  type="button"
                  onClick={() => selectMenuFromLauncher('navi')}
                  className="flex flex-col items-center justify-center p-3 rounded-xl hover:bg-[#F1F3F4] transition text-center"
                >
                  <div className="w-9 h-9 rounded-full bg-[#E6F4EA] text-[#34A853] flex items-center justify-center mb-1">
                    <Navigation className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-medium text-[#202124]">내비게이션</span>
                </button>
                <button
                  type="button"
                  onClick={() => selectMenuFromLauncher('schedule')}
                  className="flex flex-col items-center justify-center p-3 rounded-xl hover:bg-[#F1F3F4] transition text-center"
                >
                  <div className="w-9 h-9 rounded-full bg-[#FEF7E0] text-[#F9AB00] flex items-center justify-center mb-1">
                    <Calendar className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-medium text-[#202124]">세미나 일정표</span>
                </button>
              </div>
            </div>
          )}

          <Link
            href="/admin"
            className="px-4 py-1.5 rounded-md bg-[#1A73E8] hover:bg-[#1557B0] text-white text-xs sm:text-sm font-medium transition flex items-center gap-1.5"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>ADMIN</span>
          </Link>
        </div>
      </header>

      {/* Google.com 스타일 중앙 Hero 타이틀 영역 */}
      <section className="max-w-2xl w-full mx-auto px-4 pt-6 pb-4 text-center">
        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5F6368] mb-2">
          <span className="w-1.5 h-1.5 rounded-full bg-[#4285F4]" />
          <span className="w-1.5 h-1.5 rounded-full bg-[#EA4335]" />
          <span className="w-1.5 h-1.5 rounded-full bg-[#FBBC05]" />
          <span className="w-1.5 h-1.5 rounded-full bg-[#34A853]" />
          <span className="ml-1">{settings.badge_text}</span>
        </div>

        <h1 className="text-3xl sm:text-4xl font-normal tracking-tight text-[#202124]">
          {settings.main_title}
        </h1>
        <p className="text-xs sm:text-sm text-[#5F6368] mt-2">{settings.sub_title}</p>
      </section>

      {/* Google 검색 결과 탭 바 */}
      <nav className="border-b border-[#DADCE0] sticky top-0 bg-white/95 backdrop-blur z-20">
        <div className="max-w-2xl mx-auto px-4 flex items-center gap-6 overflow-x-auto no-scrollbar text-xs sm:text-sm">
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className={`py-3 border-b-[3px] font-medium whitespace-nowrap transition ${
              activeTab === 'all'
                ? 'border-[#1A73E8] text-[#1A73E8]'
                : 'border-transparent text-[#5F6368] hover:text-[#202124]'
            }`}
          >
            전체
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('meal');
              setOpenSections((p) => ({ ...p, meal: true }));
            }}
            className={`py-3 border-b-[3px] font-medium whitespace-nowrap flex items-center gap-1.5 transition ${
              activeTab === 'meal'
                ? 'border-[#1A73E8] text-[#1A73E8]'
                : 'border-transparent text-[#5F6368] hover:text-[#202124]'
            }`}
          >
            <Utensils className="w-3.5 h-3.5" />
            <span>식사 신청</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('navi');
              setOpenSections((p) => ({ ...p, navi: true }));
            }}
            className={`py-3 border-b-[3px] font-medium whitespace-nowrap flex items-center gap-1.5 transition ${
              activeTab === 'navi'
                ? 'border-[#1A73E8] text-[#1A73E8]'
                : 'border-transparent text-[#5F6368] hover:text-[#202124]'
            }`}
          >
            <Navigation className="w-3.5 h-3.5" />
            <span>오시는 길</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('schedule');
              setOpenSections((p) => ({ ...p, schedule: true }));
            }}
            className={`py-3 border-b-[3px] font-medium whitespace-nowrap flex items-center gap-1.5 transition ${
              activeTab === 'schedule'
                ? 'border-[#1A73E8] text-[#1A73E8]'
                : 'border-transparent text-[#5F6368] hover:text-[#202124]'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>일정표</span>
          </button>
        </div>
      </nav>

      {/* 메인 콘텐츠 컨테이너 */}
      <main className="max-w-2xl w-full mx-auto px-4 py-6 pb-20 space-y-6 flex-1">
        {syncStatus === 'error' && (
          <div className="p-4 rounded-xl bg-[#FCE8E6] border border-[#FAD2CF] text-[#C5221F] text-xs space-y-1">
            <div className="font-bold text-sm">데이터베이스(Supabase) 연결이 확인되지 않습니다.</div>
            <p>
              Supabase SQL Editor에서 테이블 생성 쿼리를 실행했는지 확인한 후 상단 동기화 버튼을 눌러주세요.
            </p>
          </div>
        )}

        {(activeTab === 'all' || activeTab === 'meal') && (
          <section className="border-b border-[#DADCE0] pb-6">
            <button
              type="button"
              onClick={() => toggleSection('meal')}
              className="w-full flex items-center justify-between text-left mb-3 group"
            >
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#EA4335]" />
                <h2 className="text-lg font-medium text-[#202124] group-hover:text-[#1A73E8] transition">
                  식사 신청 및 변경 (2/24 ~ 2/27)
                </h2>
              </div>
              <ChevronDown
                className={`w-5 h-5 text-[#5F6368] transition-transform ${
                  openSections.meal ? 'rotate-180' : ''
                }`}
              />
            </button>
            {openSections.meal && <MealForm mealConfigs={mealConfigs} />}
          </section>
        )}

        {(activeTab === 'all' || activeTab === 'navi') && (
          <section className="border-b border-[#DADCE0] pb-6">
            <button
              type="button"
              onClick={() => toggleSection('navi')}
              className="w-full flex items-center justify-between text-left mb-3 group"
            >
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#34A853]" />
                <h2 className="text-lg font-medium text-[#202124] group-hover:text-[#1A73E8] transition">
                  오시는 길 · 내비게이션 연동
                </h2>
              </div>
              <ChevronDown
                className={`w-5 h-5 text-[#5F6368] transition-transform ${
                  openSections.navi ? 'rotate-180' : ''
                }`}
              />
            </button>
            {openSections.navi && <NaviButtons locations={locations} />}
          </section>
        )}

        {(activeTab === 'all' || activeTab === 'schedule') && (
          <section>
            <button
              type="button"
              onClick={() => toggleSection('schedule')}
              className="w-full flex items-center justify-between text-left mb-3 group"
            >
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#4285F4]" />
                <h2 className="text-lg font-medium text-[#202124] group-hover:text-[#1A73E8] transition">
                  세미나 일정표
                </h2>
              </div>
              <ChevronDown
                className={`w-5 h-5 text-[#5F6368] transition-transform ${
                  openSections.schedule ? 'rotate-180' : ''
                }`}
              />
            </button>
            {openSections.schedule && <ScheduleSection schedules={schedules} />}
          </section>
        )}
      </main>

      {/* Google.com 스타일 하단 푸터 */}
      <footer className="bg-[#F2F2F2] border-t border-[#DADCE0] text-xs text-[#70757A] py-4 px-6">
        <div className="max-w-2xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>{settings.main_title}</span>
          <span>최대 200명 실시간 동기화 지원</span>
        </div>
      </footer>
    </div>
  );
}
