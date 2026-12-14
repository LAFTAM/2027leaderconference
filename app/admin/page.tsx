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
  ChevronDown,
  Type,
  KeyRound,
  Utensils,
  Navigation,
  Calendar,
  RefreshCw,
} from 'lucide-react';
import {
  supabase,
  isSupabaseConfigured,
  MealConfig,
  MealRegistration,
  MealSlotKey,
  SeminarLocation,
  SeminarSchedule,
  SeminarSettings,
} from '@/lib/supabase';

export default function AdminPage() {
  const [authed, setAuthed] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [checkingPin, setCheckingPin] = useState(false);

  const [syncStatus, setSyncStatus] = useState<'idle' | 'checking' | 'ok' | 'error'>('idle');
  const [syncMessage, setSyncMessage] = useState<string>('');

  const [settings, setSettings] = useState<SeminarSettings>({
    id: 1,
    badge_text: '2026. 02. 24(수) — 02. 27(토)',
    main_title: '2026 정기 세미나 포털',
    sub_title: '일정 확인 · 식사 신청 · 오시는 길 내비게이션 연결',
    admin_pin: '1234',
  });
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');

  const [openMenus, setOpenMenus] = useState({
    general: true,
    security: false,
    meals: true,
    locations: false,
    schedules: false,
  });

  const toggleMenu = (key: keyof typeof openMenus) => {
    setOpenMenus((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const [mealConfigs, setMealConfigs] = useState<MealConfig[]>([]);
  const [registrations, setRegistrations] = useState<MealRegistration[]>([]);
  const [locations, setLocations] = useState<SeminarLocation[]>([]);
  const [schedules, setSchedules] = useState<SeminarSchedule[]>([]);

  const [newLoc, setNewLoc] = useState({ title: '', address: '', lat: '', lng: '', note: '' });
  const [newSched, setNewSched] = useState({
    day_key: '24',
    time_range: '',
    title: '',
    location: '',
    speaker: '',
    sort_order: 10,
  });

  const checkSync = async (showAlert = false) => {
    if (!isSupabaseConfigured) {
      const msg = '환경변수(NEXT_PUBLIC_SUPABASE_URL)가 설정되지 않았습니다.';
      setSyncStatus('error');
      setSyncMessage(msg);
      if (showAlert) alert('동기화 실패: ' + msg);
      return false;
    }

    setSyncStatus('checking');
    try {
      const [setRes, mRes, rRes, lRes, sRes] = await Promise.all([
        supabase.from('seminar_settings').select('*').eq('id', 1).maybeSingle(),
        supabase.from('meal_configs').select('*').order('sort_order'),
        supabase.from('meal_registrations').select('*').order('name'),
        supabase.from('seminar_locations').select('*').order('id'),
        supabase.from('seminar_schedules').select('*').order('day_key').order('sort_order'),
      ]);

      const firstError = setRes.error || mRes.error || rRes.error || lRes.error || sRes.error;
      if (firstError) {
        setSyncStatus('error');
        setSyncMessage(firstError.message);
        if (showAlert) alert('DB 동기화 오류: ' + firstError.message);
        return false;
      }

      if (setRes.data) setSettings(setRes.data as SeminarSettings);
      if (mRes.data) setMealConfigs(mRes.data as MealConfig[]);
      if (rRes.data) setRegistrations(rRes.data as MealRegistration[]);
      if (lRes.data) setLocations(lRes.data as SeminarLocation[]);
      if (sRes.data) setSchedules(sRes.data as SeminarSchedule[]);

      const nowStr = new Date().toLocaleTimeString('ko-KR');
      setSyncStatus('ok');
      setSyncMessage(`동기화됨 (${nowStr})`);
      if (showAlert) alert(`데이터베이스와 정상 동기화되었습니다. (${nowStr})`);
      return true;
    } catch (err: any) {
      const msg = err?.message || '네트워크 연결 실패 (Load failed)';
      setSyncStatus('error');
      setSyncMessage(msg);
      if (showAlert) alert('동기화 실패: ' + msg);
      return false;
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckingPin(true);
    let dbPin: string | null = null;
    try {
      const { data } = await supabase
        .from('seminar_settings')
        .select('admin_pin')
        .eq('id', 1)
        .maybeSingle();
      dbPin = data?.admin_pin || null;
    } catch {
      dbPin = null;
    }
    setCheckingPin(false);

    const validPin = dbPin || process.env.NEXT_PUBLIC_ADMIN_PIN || '1234';
    if (pinInput === validPin) {
      setAuthed(true);
    } else {
      alert('관리자 비밀번호가 일치하지 않습니다.');
    }
  };

  useEffect(() => {
    if (!authed) return;
    checkSync(false);

    const channel = supabase
      .channel('seminar-admin-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'meal_registrations' }, () => checkSync(false))
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [authed]);

  const saveTitles = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const { error } = await supabase.from('seminar_settings').upsert({
        id: 1,
        badge_text: settings.badge_text,
        main_title: settings.main_title,
        sub_title: settings.sub_title,
        admin_pin: settings.admin_pin,
        updated_at: new Date().toISOString(),
      });
      if (error) {
        alert('저장 오류: ' + error.message);
      } else {
        await checkSync(false);
        alert('메인 제목 및 안내 문구가 저장되었습니다.');
      }
    } catch (err: any) {
      alert('저장 실패: ' + (err?.message || 'Load failed'));
    }
  };

  const saveAdminPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPin.trim().length < 4) {
      alert('새 비밀번호는 최소 4자리 이상으로 입력해주세요.');
      return;
    }
    if (newPin !== confirmPin) {
      alert('새 비밀번호 확인이 일치하지 않습니다.');
      return;
    }

    try {
      const { error } = await supabase.from('seminar_settings').upsert({
        id: 1,
        badge_text: settings.badge_text,
        main_title: settings.main_title,
        sub_title: settings.sub_title,
        admin_pin: newPin.trim(),
        updated_at: new Date().toISOString(),
      });

      if (error) {
        alert('비밀번호 변경 실패: ' + error.message);
      } else {
        setSettings((prev) => ({ ...prev, admin_pin: newPin.trim() }));
        setNewPin('');
        setConfirmPin('');
        await checkSync(false);
        alert('관리자 비밀번호가 변경되었습니다.');
      }
    } catch (err: any) {
      alert('비밀번호 변경 실패: ' + (err?.message || 'Load failed'));
    }
  };

  const updateMealConfig = async (cfg: MealConfig) => {
    try {
      const { error } = await supabase
        .from('meal_configs')
        .update({ menu: cfg.menu, is_locked: cfg.is_locked })
        .eq('slot_key', cfg.slot_key);
      if (error) alert('저장 오류: ' + error.message);
      else {
        await checkSync(false);
        alert(`${cfg.label} 설정이 저장되었습니다.`);
      }
    } catch (err: any) {
      alert('저장 실패: ' + (err?.message || 'Load failed'));
    }
  };

  const getMealCount = (slotKey: MealSlotKey) => {
    return registrations.filter((r) => r.meals?.[slotKey]).length;
  };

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

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `세미나_식사신청명단_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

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
      checkSync(false);
    }
  };

  const deleteLocation = async (id: number) => {
    await supabase.from('seminar_locations').delete().eq('id', id);
    checkSync(false);
  };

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
      checkSync(false);
    }
  };

  const deleteSchedule = async (id: number) => {
    await supabase.from('seminar_schedules').delete().eq('id', id);
    checkSync(false);
  };

  if (!authed) {
    return (
      <main className="min-h-screen bg-white sm:bg-[#F8F9FA] flex items-center justify-center px-4">
        <div className="w-full max-w-md bg-white sm:border sm:border-[#DADCE0] rounded-2xl p-8 sm:p-10 text-center">
          <div className="flex justify-center gap-1.5 mb-4">
            <span className="w-2.5 h-2.5 rounded-full bg-[#4285F4]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#EA4335]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#FBBC05]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#34A853]" />
          </div>
          <h1 className="text-2xl font-normal text-[#202124]">관리자 로그인</h1>
          <p className="text-sm text-[#5F6368] mt-2 mb-6">
            세미나 운영 설정을 위해 ADMIN 비밀번호를 입력하세요.
          </p>

          <form onSubmit={handleLogin} className="space-y-4 text-left">
            <input
              type="password"
              placeholder="비밀번호 입력"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              className="w-full px-4 py-3.5 rounded-lg border border-[#DADCE0] focus:border-[#1A73E8] focus:ring-1 focus:ring-[#1A73E8] focus:outline-none text-sm text-[#202124]"
            />
            <div className="flex items-center justify-between pt-2">
              <Link href="/" className="text-sm font-medium text-[#1A73E8] hover:underline">
                포털로 돌아가기
              </Link>
              <button
                type="submit"
                disabled={checkingPin}
                className="px-6 py-2.5 rounded-md bg-[#1A73E8] hover:bg-[#1557B0] text-white font-medium text-sm transition"
              >
                {checkingPin ? '확인 중...' : '다음'}
              </button>
            </div>
          </form>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA]">
      <header className="bg-white border-b border-[#DADCE0] sticky top-0 z-30">
        <div className="max-w-4xl mx-auto px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="p-2 rounded-full hover:bg-[#F1F3F4] text-[#5F6368] transition"
              title="메인 페이지로"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="text-lg font-medium text-[#202124]">세미나 관리자 콘솔</h1>
              <p className="text-xs text-[#5F6368]">
                등록 인원 {registrations.length}명 · {syncMessage || '동기화 대기'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => checkSync(true)}
              className="px-3.5 py-2 rounded-full border border-[#DADCE0] bg-white hover:bg-[#F8F9FA] text-[#3C4043] text-xs sm:text-sm font-medium flex items-center gap-1.5 transition"
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  syncStatus === 'ok'
                    ? 'bg-[#34A853]'
                    : syncStatus === 'error'
                    ? 'bg-[#EA4335]'
                    : 'bg-[#FBBC05]'
                }`}
              />
              <span>동기화 체크</span>
              <RefreshCw className={`w-3.5 h-3.5 ${syncStatus === 'checking' ? 'animate-spin' : ''}`} />
            </button>

            <button
              onClick={exportCSV}
              className="px-4 py-2 rounded-full bg-[#1A73E8] hover:bg-[#1557B0] text-white text-xs sm:text-sm font-medium flex items-center gap-1.5 transition"
            >
              <Download className="w-4 h-4" />
              <span>명단 CSV</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6 pb-20 space-y-4">
        {syncStatus === 'error' && (
          <div className="p-4 rounded-xl bg-[#FCE8E6] border border-[#FAD2CF] text-[#C5221F] text-xs">
            <strong>DB 동기화 오류:</strong> {syncMessage}
          </div>
        )}

        <section className="bg-white rounded-2xl border border-[#DADCE0] overflow-hidden">
          <button
            type="button"
            onClick={() => toggleMenu('general')}
            className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-[#F8F9FA] transition"
          >
            <span className="flex items-center gap-3 font-medium text-[#202124] text-base">
              <Type className="w-5 h-5 text-[#4285F4]" />
              <span>1. 페이지 제목 및 기간 문구 수정</span>
            </span>
            <ChevronDown
              className={`w-5 h-5 text-[#5F6368] transition-transform ${
                openMenus.general ? 'rotate-180' : ''
              }`}
            />
          </button>

          {openMenus.general && (
            <form onSubmit={saveTitles} className="px-6 pb-6 pt-3 border-t border-[#F1F3F4] space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#5F6368] mb-1">상단 일정 문구</label>
                <input
                  type="text"
                  value={settings.badge_text}
                  onChange={(e) => setSettings({ ...settings, badge_text: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#DADCE0] focus:border-[#1A73E8] focus:outline-none text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5F6368] mb-1">메인 페이지 대제목</label>
                <input
                  type="text"
                  value={settings.main_title}
                  onChange={(e) => setSettings({ ...settings, main_title: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#DADCE0] focus:border-[#1A73E8] focus:outline-none text-sm font-medium"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#5F6368] mb-1">부제목 (설명 문구)</label>
                <input
                  type="text"
                  value={settings.sub_title}
                  onChange={(e) => setSettings({ ...settings, sub_title: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#DADCE0] focus:border-[#1A73E8] focus:outline-none text-sm"
                />
              </div>
              <button
                type="submit"
                className="px-5 py-2 rounded-md bg-[#1A73E8] hover:bg-[#1557B0] text-white text-xs sm:text-sm font-medium flex items-center gap-1.5"
              >
                <Save className="w-4 h-4" /> 저장하기
              </button>
            </form>
          )}
        </section>

        <section className="bg-white rounded-2xl border border-[#DADCE0] overflow-hidden">
          <button
            type="button"
            onClick={() => toggleMenu('security')}
            className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-[#F8F9FA] transition"
          >
            <span className="flex items-center gap-3 font-medium text-[#202124] text-base">
              <KeyRound className="w-5 h-5 text-[#F9AB00]" />
              <span>2. ADMIN 비밀번호 변경</span>
            </span>
            <ChevronDown
              className={`w-5 h-5 text-[#5F6368] transition-transform ${
                openMenus.security ? 'rotate-180' : ''
              }`}
            />
          </button>

          {openMenus.security && (
            <form onSubmit={saveAdminPin} className="px-6 pb-6 pt-3 border-t border-[#F1F3F4] space-y-3">
              <p className="text-xs text-[#5F6368]">새 관리자 비밀번호를 4자리 이상으로 입력하세요.</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="password"
                  placeholder="새 비밀번호 입력"
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value)}
                  className="px-3.5 py-2.5 rounded-lg border border-[#DADCE0] focus:border-[#1A73E8] focus:outline-none text-sm"
                />
                <input
                  type="password"
                  placeholder="새 비밀번호 다시 입력"
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value)}
                  className="px-3.5 py-2.5 rounded-lg border border-[#DADCE0] focus:border-[#1A73E8] focus:outline-none text-sm"
                />
              </div>
              <button
                type="submit"
                className="px-5 py-2 rounded-md bg-[#202124] hover:bg-[#3C4043] text-white text-xs sm:text-sm font-medium flex items-center gap-1.5"
              >
                <Save className="w-4 h-4" /> 비밀번호 변경
              </button>
            </form>
          )}
        </section>

        <section className="bg-white rounded-2xl border border-[#DADCE0] overflow-hidden">
          <button
            type="button"
            onClick={() => toggleMenu('meals')}
            className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-[#F8F9FA] transition"
          >
            <span className="flex items-center gap-3 font-medium text-[#202124] text-base">
              <Utensils className="w-5 h-5 text-[#EA4335]" />
              <span>3. 식사 메뉴 관리 및 실시간 식수 집계</span>
            </span>
            <ChevronDown
              className={`w-5 h-5 text-[#5F6368] transition-transform ${
                openMenus.meals ? 'rotate-180' : ''
              }`}
            />
          </button>

          {openMenus.meals && (
            <div className="px-6 pb-6 pt-3 border-t border-[#F1F3F4] space-y-3">
              {mealConfigs.map((cfg, idx) => (
                <div key={cfg.slot_key} className="p-4 rounded-xl bg-[#F8F9FA] border border-[#DADCE0] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-sm text-[#202124]">{cfg.label}</span>
                    <span className="px-3 py-0.5 rounded-full bg-[#E8F0FE] text-[#1967D2] text-xs font-medium">
                      신청 {getMealCount(cfg.slot_key)}명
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
                      className="flex-1 px-3 py-2 rounded-lg border border-[#DADCE0] text-sm bg-white focus:border-[#1A73E8] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const updated = [...mealConfigs];
                        updated[idx] = { ...cfg, is_locked: !cfg.is_locked };
                        setMealConfigs(updated);
                      }}
                      className={`px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-1 border ${
                        cfg.is_locked
                          ? 'bg-[#FCE8E6] text-[#C5221F] border-[#FAD2CF]'
                          : 'bg-white text-[#3C4043] border-[#DADCE0]'
                      }`}
                    >
                      {cfg.is_locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                      {cfg.is_locked ? '마감됨' : '신청가능'}
                    </button>
                    <button
                      type="button"
                      onClick={() => updateMealConfig(cfg)}
                      className="px-4 py-2 rounded-lg bg-[#1A73E8] hover:bg-[#1557B0] text-white text-xs font-medium flex items-center gap-1"
                    >
                      <Save className="w-3.5 h-3.5" /> 저장
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="bg-white rounded-2xl border border-[#DADCE0] overflow-hidden">
          <button
            type="button"
            onClick={() => toggleMenu('locations')}
            className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-[#F8F9FA] transition"
          >
            <span className="flex items-center gap-3 font-medium text-[#202124] text-base">
              <Navigation className="w-5 h-5 text-[#34A853]" />
              <span>4. 내비게이션 목적지 등록/관리</span>
            </span>
            <ChevronDown
              className={`w-5 h-5 text-[#5F6368] transition-transform ${
                openMenus.locations ? 'rotate-180' : ''
              }`}
            />
          </button>

          {openMenus.locations && (
            <div className="px-6 pb-6 pt-3 border-t border-[#F1F3F4]">
              <form onSubmit={addLocation} className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-4 p-4 bg-[#F8F9FA] rounded-xl border border-[#DADCE0]">
                <input
                  type="text"
                  placeholder="장소명 (예: 세미나 본관)"
                  value={newLoc.title}
                  onChange={(e) => setNewLoc({ ...newLoc, title: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-[#DADCE0] text-sm bg-white"
                />
                <input
                  type="text"
                  placeholder="도로명 주소"
                  value={newLoc.address}
                  onChange={(e) => setNewLoc({ ...newLoc, address: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-[#DADCE0] text-sm bg-white"
                />
                <input
                  type="text"
                  placeholder="위도 (예: 37.6599)"
                  value={newLoc.lat}
                  onChange={(e) => setNewLoc({ ...newLoc, lat: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-[#DADCE0] text-sm bg-white"
                />
                <input
                  type="text"
                  placeholder="경도 (예: 128.6705)"
                  value={newLoc.lng}
                  onChange={(e) => setNewLoc({ ...newLoc, lng: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-[#DADCE0] text-sm bg-white"
                />
                <input
                  type="text"
                  placeholder="안내 메모 (선택)"
                  value={newLoc.note}
                  onChange={(e) => setNewLoc({ ...newLoc, note: e.target.value })}
                  className="sm:col-span-2 px-3 py-2 rounded-lg border border-[#DADCE0] text-sm bg-white"
                />
                <button
                  type="submit"
                  className="sm:col-span-2 py-2 rounded-lg bg-[#1A73E8] hover:bg-[#1557B0] text-white text-xs font-medium flex items-center justify-center gap-1"
                >
                  <Plus className="w-4 h-4" /> 목적지 추가
                </button>
              </form>

              <div className="space-y-2">
                {locations.map((loc) => (
                  <div key={loc.id} className="flex items-center justify-between p-3 rounded-xl border border-[#DADCE0] text-sm">
                    <div>
                      <div className="font-medium text-[#202124]">{loc.title}</div>
                      <div className="text-xs text-[#5F6368]">{loc.address} ({loc.lat}, {loc.lng})</div>
                    </div>
                    <button onClick={() => deleteLocation(loc.id)} className="p-2 text-[#EA4335] hover:bg-[#FCE8E6] rounded-full">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="bg-white rounded-2xl border border-[#DADCE0] overflow-hidden">
          <button
            type="button"
            onClick={() => toggleMenu('schedules')}
            className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-[#F8F9FA] transition"
          >
            <span className="flex items-center gap-3 font-medium text-[#202124] text-base">
              <Calendar className="w-5 h-5 text-[#4285F4]" />
              <span>5. 세미나 일정표 관리</span>
            </span>
            <ChevronDown
              className={`w-5 h-5 text-[#5F6368] transition-transform ${
                openMenus.schedules ? 'rotate-180' : ''
              }`}
            />
          </button>

          {openMenus.schedules && (
            <div className="px-6 pb-6 pt-3 border-t border-[#F1F3F4]">
              <form onSubmit={addSchedule} className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-4 p-4 bg-[#F8F9FA] rounded-xl border border-[#DADCE0]">
                <select
                  value={newSched.day_key}
                  onChange={(e) => setNewSched({ ...newSched, day_key: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-[#DADCE0] text-sm bg-white"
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
                  className="px-3 py-2 rounded-lg border border-[#DADCE0] text-sm bg-white"
                />
                <input
                  type="text"
                  placeholder="세션 제목"
                  value={newSched.title}
                  onChange={(e) => setNewSched({ ...newSched, title: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-[#DADCE0] text-sm bg-white"
                />
                <input
                  type="text"
                  placeholder="장소 (예: 대강당)"
                  value={newSched.location}
                  onChange={(e) => setNewSched({ ...newSched, location: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-[#DADCE0] text-sm bg-white"
                />
                <input
                  type="text"
                  placeholder="발표자/담당"
                  value={newSched.speaker}
                  onChange={(e) => setNewSched({ ...newSched, speaker: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-[#DADCE0] text-sm bg-white"
                />
                <button
                  type="submit"
                  className="py-2 rounded-lg bg-[#1A73E8] hover:bg-[#1557B0] text-white text-xs font-medium flex items-center justify-center gap-1"
                >
                  <Plus className="w-4 h-4" /> 일정 추가
                </button>
              </form>

              <div className="space-y-2 max-h-80 overflow-y-auto">
                {schedules.map((s) => (
                  <div key={s.id} className="flex items-center justify-between p-3 rounded-xl border border-[#DADCE0] text-xs sm:text-sm">
                    <div>
                      <span className="font-medium text-[#1A73E8] mr-2">[2/{s.day_key}] {s.time_range}</span>
                      <span className="font-medium text-[#202124]">{s.title}</span>
                      {s.location && <span className="text-[#5F6368] ml-2">({s.location})</span>}
                    </div>
                    <button onClick={() => deleteSchedule(s.id)} className="p-1.5 text-[#EA4335] hover:bg-[#FCE8E6] rounded-full">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
