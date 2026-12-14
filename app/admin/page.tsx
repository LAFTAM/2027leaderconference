'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Download,
  Lock,
  Unlock,
  Plus,
  Trash2,
  Save,
  ShieldCheck,
} from 'lucide-react';
import {
  supabase,
  MealConfig,
  MealRegistration,
  MealSlotKey,
  SeminarLocation,
  SeminarSchedule,
} from '@/lib/supabase';

export default function AdminPage() {
  const [authed, setAuthed] = useState(false);
  const [pinInput, setPinInput] = useState('');

  const [mealConfigs, setMealConfigs] = useState<MealConfig[]>([]);
  const [registrations, setRegistrations] = useState<MealRegistration[]>([]);
  const [locations, setLocations] = useState<SeminarLocation[]>([]);
  const [schedules, setSchedules] = useState<SeminarSchedule[]>([]);

  // 새 목적지 입력 상태
  const [newLoc, setNewLoc] = useState({ title: '', address: '', lat: '', lng: '', note: '' });

  // 새 일정 입력 상태
  const [newSched, setNewSched] = useState({
    day_key: '24',
    time_range: '',
    title: '',
    location: '',
    speaker: '',
    sort_order: 10,
  });

  const adminPin = process.env.NEXT_PUBLIC_ADMIN_PIN || '1234';

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput === adminPin) {
      setAuthed(true);
    } else {
      alert('관리자 PIN 번호가 일치하지 않습니다.');
    }
  };

  const fetchAdminData = async () => {
    const [mRes, rRes, lRes, sRes] = await Promise.all([
      supabase.from('meal_configs').select('*').order('sort_order'),
      supabase.from('meal_registrations').select('*').order('name'),
      supabase.from('seminar_locations').select('*').order('id'),
      supabase.from('seminar_schedules').select('*').order('day_key').order('sort_order'),
    ]);

    if (mRes.data) setMealConfigs(mRes.data as MealConfig[]);
    if (rRes.data) setRegistrations(rRes.data as MealRegistration[]);
    if (lRes.data) setLocations(lRes.data as SeminarLocation[]);
    if (sRes.data) setSchedules(sRes.data as SeminarSchedule[]);
  };

  useEffect(() => {
    if (!authed) return;
    fetchAdminData();

    const channel = supabase
      .channel('seminar-admin-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'meal_registrations' }, fetchAdminData)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [authed]);

  // 식사 메뉴 및 마감 상태 저장
  const updateMealConfig = async (cfg: MealConfig) => {
    const { error } = await supabase
      .from('meal_configs')
      .update({ menu: cfg.menu, is_locked: cfg.is_locked })
      .eq('slot_key', cfg.slot_key);
    if (error) alert('저장 오류: ' + error.message);
    else alert(`${cfg.label} 설정이 저장되었습니다.`);
  };

  // 식수 집계 계산
  const getMealCount = (slotKey: MealSlotKey) => {
    return registrations.filter((r) => r.meals?.[slotKey]).length;
  };

  // 엑셀(CSV) 다운로드
  const exportCSV = () => {
    const headers = [
      '성함',
      '연락처뒤4자리',
      '2/24(수)저녁',
      '2/25(목)점심',
      '2/25(목)저녁',
      '2/26(금)점심',
      '2/26(금)저녁',
      '2/27(토)점심',
      '최종수정시간',
    ];
    const rows = registrations.map((r) => [
      r.name,
      r.phone_last4,
      r.meals?.['24_dinner'] ? 'O' : 'X',
      r.meals?.['25_lunch'] ? 'O' : 'X',
      r.meals?.['25_dinner'] ? 'O' : 'X',
      r.meals?.['26_lunch'] ? 'O' : 'X',
      r.meals?.['26_dinner'] ? 'O' : 'X',
      r.meals?.['27_lunch'] ? 'O' : 'X',
      r.updated_at || '',
    ]);

    const csvContent =
      '﻿' + [headers.join(','), ...rows.map((e) => e.join(','))].join('
');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `세미나_식사신청명단_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  // 목적지 추가
  const addLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLoc.title || !newLoc.address || !newLoc.lat || !newLoc.lng) {
      alert('명칭, 주소, 위도, 경도를 모두 입력해주세요.');
      return;
    }
    const { error } = await supabase.from('seminar_locations').insert({
      title: newLoc.title,
      address: newLoc.address,
      lat: parseFloat(newLoc.lat),
      lng: parseFloat(newLoc.lng),
      note: newLoc.note,
    });
    if (error) alert(error.message);
    else {
      setNewLoc({ title: '', address: '', lat: '', lng: '', note: '' });
      fetchAdminData();
    }
  };

  const deleteLocation = async (id: number) => {
    await supabase.from('seminar_locations').delete().eq('id', id);
    fetchAdminData();
  };

  // 일정 추가
  const addSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSched.time_range || !newSched.title) {
      alert('시간과 일정 제목을 입력해주세요.');
      return;
    }
    const { error } = await supabase.from('seminar_schedules').insert(newSched);
    if (error) alert(error.message);
    else {
      setNewSched({ day_key: '24', time_range: '', title: '', location: '', speaker: '', sort_order: 10 });
      fetchAdminData();
    }
  };

  const deleteSchedule = async (id: number) => {
    await supabase.from('seminar_schedules').delete().eq('id', id);
    fetchAdminData();
  };

  if (!authed) {
    return (
      <main className="max-w-md mx-auto px-4 py-20">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
          <div className="flex items-center gap-2 text-blue-600 mb-3">
            <ShieldCheck className="w-6 h-6" />
            <h1 className="text-xl font-bold text-slate-900">관리자(ADMIN) 인증</h1>
          </div>
          <p className="text-sm text-slate-500 mb-4">
            메뉴 수정, 목적지 등록 및 식수 현황 확인을 위해 PIN 번호를 입력하세요.
          </p>
          <form onSubmit={handleLogin} className="space-y-3">
            <input
              type="password"
              placeholder="관리자 PIN 입력"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm"
            />
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-blue-600 text-white font-bold text-sm hover:bg-blue-700"
            >
              접속하기
            </button>
          </form>
          <Link href="/" className="block text-center text-xs text-slate-500 mt-4 hover:underline">
            ← 참가자 페이지로 돌아가기
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-4xl mx-auto px-4 py-6 pb-20 space-y-6">
      <div className="flex items-center justify-between bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-3">
          <Link href="/" className="p-2 rounded-lg hover:bg-slate-100">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-lg font-bold text-slate-900">세미나 관리자 대시보드</h1>
            <p className="text-xs text-slate-500">총 등록 인원: {registrations.length}명 (실시간 동기화중)</p>
          </div>
        </div>
        <button
          onClick={exportCSV}
          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5"
        >
          <Download className="w-4 h-4" />
          명단 CSV 다운로드
        </button>
      </div>

      {/* 1. 식사 메뉴 수정 및 실시간 집계 */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900 mb-4">1. 식사 메뉴 관리 및 실시간 식수 집계</h2>
        <div className="space-y-3">
          {mealConfigs.map((cfg, idx) => (
            <div key={cfg.slot_key} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-slate-900">{cfg.label}</span>
                <span className="px-3 py-1 rounded-full bg-blue-100 text-blue-800 text-xs font-bold">
                  신청 인원: {getMealCount(cfg.slot_key)}명
                </span>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={cfg.menu}
                  onChange={(e) => {
                    const updated = [...mealConfigs];
                    updated[idx] = { ...cfg, menu: e.target.value };
                    setMealConfigs(updated);
                  }}
                  className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                  placeholder="식단 메뉴 입력"
                />
                <button
                  type="button"
                  onClick={() => {
                    const updated = [...mealConfigs];
                    updated[idx] = { ...cfg, is_locked: !cfg.is_locked };
                    setMealConfigs(updated);
                  }}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1 ${
                    cfg.is_locked
                      ? 'bg-rose-100 text-rose-700 border border-rose-300'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {cfg.is_locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                  {cfg.is_locked ? '마감됨' : '신청가능'}
                </button>
                <button
                  type="button"
                  onClick={() => updateMealConfig(cfg)}
                  className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold flex items-center gap-1 hover:bg-blue-700"
                >
                  <Save className="w-3.5 h-3.5" /> 저장
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 2. 내비게이션 목적지 관리 */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900 mb-3">2. 내비게이션 목적지 등록/관리</h2>
        <form onSubmit={addLocation} className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-4 p-4 bg-slate-50 rounded-xl">
          <input
            type="text"
            placeholder="장소명 (예: 세미나 본관)"
            value={newLoc.title}
            onChange={(e) => setNewLoc({ ...newLoc, title: e.target.value })}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
          />
          <input
            type="text"
            placeholder="도로명 주소"
            value={newLoc.address}
            onChange={(e) => setNewLoc({ ...newLoc, address: e.target.value })}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
          />
          <input
            type="text"
            placeholder="위도 (예: 37.6599)"
            value={newLoc.lat}
            onChange={(e) => setNewLoc({ ...newLoc, lat: e.target.value })}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
          />
          <input
            type="text"
            placeholder="경도 (예: 128.6705)"
            value={newLoc.lng}
            onChange={(e) => setNewLoc({ ...newLoc, lng: e.target.value })}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
          />
          <input
            type="text"
            placeholder="안내 메모 (선택)"
            value={newLoc.note}
            onChange={(e) => setNewLoc({ ...newLoc, note: e.target.value })}
            className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
          />
          <button
            type="submit"
            className="sm:col-span-2 py-2.5 rounded-lg bg-slate-900 text-white text-xs font-bold flex items-center justify-center gap-1"
          >
            <Plus className="w-4 h-4" /> 목적지 추가
          </button>
        </form>

        <div className="space-y-2">
          {locations.map((loc) => (
            <div key={loc.id} className="flex items-center justify-between p-3 rounded-xl border border-slate-200 text-sm">
              <div>
                <div className="font-bold">{loc.title}</div>
                <div className="text-xs text-slate-500">{loc.address} ({loc.lat}, {loc.lng})</div>
              </div>
              <button onClick={() => deleteLocation(loc.id)} className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* 3. 일정표 관리 */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900 mb-3">3. 세미나 일정표 관리</h2>
        <form onSubmit={addSchedule} className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-4 p-4 bg-slate-50 rounded-xl">
          <select
            value={newSched.day_key}
            onChange={(e) => setNewSched({ ...newSched, day_key: e.target.value })}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
          >
            <option value="24">2/24 (수)</option>
            <option value="25">2/25 (목)</option>
            <option value="26">2/26 (금)</option>
            <option value="27">2/27 (토)</option>
          </select>
          <input
            type="text"
            placeholder="시간 (예: 14:00 - 15:30)"
            value={newSched.time_range}
            onChange={(e) => setNewSched({ ...newSched, time_range: e.target.value })}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
          />
          <input
            type="text"
            placeholder="세션 제목"
            value={newSched.title}
            onChange={(e) => setNewSched({ ...newSched, title: e.target.value })}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
          />
          <input
            type="text"
            placeholder="장소 (예: 대강당)"
            value={newSched.location}
            onChange={(e) => setNewSched({ ...newSched, location: e.target.value })}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
          />
          <input
            type="text"
            placeholder="발표자/담당"
            value={newSched.speaker}
            onChange={(e) => setNewSched({ ...newSched, speaker: e.target.value })}
            className="px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
          />
          <button
            type="submit"
            className="py-2 rounded-lg bg-slate-900 text-white text-xs font-bold flex items-center justify-center gap-1"
          >
            <Plus className="w-4 h-4" /> 일정 추가
          </button>
        </form>

        <div className="space-y-2 max-h-80 overflow-y-auto">
          {schedules.map((s) => (
            <div key={s.id} className="flex items-center justify-between p-3 rounded-xl border border-slate-200 text-xs sm:text-sm">
              <div>
                <span className="font-bold text-blue-600 mr-2">[2/{s.day_key}] {s.time_range}</span>
                <span className="font-semibold">{s.title}</span>
                {s.location && <span className="text-slate-500 ml-2">({s.location})</span>}
              </div>
              <button onClick={() => deleteSchedule(s.id)} className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
