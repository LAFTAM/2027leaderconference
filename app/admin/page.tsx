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
  ChevronDown,
  Type,
  KeyRound,
  Utensils,
  Navigation,
  Calendar,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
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
    security: true,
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
      setSyncMessage(`정상 동기화 (${nowStr})`);
      if (showAlert) alert(`✅ 데이터베이스와 정상 동기화되었습니다! (${nowStr})`);
      return true;
    } catch (err: any) {
      const msg = err?.message || '네트워크 연결 실패 (Load failed)';
      setSyncStatus('error');
      setSyncMessage(msg);
      if (showAlert) alert('동기화 실패: ' + msg + '\n\nVercel 환경변수 설정과 Redeploy 여부를 확인해주세요.');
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
        alert('✅ 메인 제목 및 안내 문구가 저장 및 동기화되었습니다.');
      }
    } catch (err: any) {
      alert('저장 실패: ' + (err?.message || 'Load failed') + '\n상단 [동기화 체크] 버튼을 눌러 DB 연결 상태를 확인해주세요.');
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
        alert('✅ 관리자 비밀번호가 성공적으로 변경 및 동기화되었습니다.');
      }
    } catch (err: any) {
      alert('비밀번호 변경 실패: ' + (err?.message || 'Load failed') + '\n상단 [동기화 체크] 버튼을 눌러 DB 연결 상태를 확인해주세요.');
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
        alert(`✅ ${cfg.label} 설정이 저장되었습니다.`);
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
      <main className="max-w-md mx-auto px-4 py-20">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
          <div className="flex items-center gap-2 text-blue-600 mb-3">
            <ShieldCheck className="w-6 h-6" />
            <h1 className="text-xl font-bold text-slate-900">관리자(ADMIN) 인증</h1>
          </div>
          <p className="text-sm text-slate-500 mb-4">
            세미나 제목, 비밀번호, 메뉴, 목적지 및 일정 관리를 위해 비밀번호를 입력하세요.
          </p>
          <form onSubmit={handleLogin} className="space-y-3">
            <input
              type="password"
              placeholder="관리자 비밀번호 입력"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm"
            />
            <button
              type="submit"
              disabled={checkingPin}
              className="w-full py-3 rounded-xl bg-blue-600 text-white font-bold text-sm hover:bg-blue-700"
            >
              {checkingPin ? '확인 중...' : '접속하기'}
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
    <main className="max-w-4xl mx-auto px-4 py-6 pb-20 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-3">
          <Link href="/" className="p-2 rounded-lg hover:bg-slate-100">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-lg font-bold text-slate-900">세미나 관리자 대시보드</h1>
            <p className="text-xs text-slate-500">
              총 등록 인원: {registrations.length}명 · {syncMessage || '동기화 확인 필요'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => checkSync(true)}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-1.5 border transition ${
              syncStatus === 'ok'
                ? 'bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100'
                : syncStatus === 'error'
                ? 'bg-rose-50 border-rose-300 text-rose-700 hover:bg-rose-100'
                : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {syncStatus === 'checking' ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : syncStatus === 'ok' ? (
              <CheckCircle2 className="w-4 h-4" />
            ) : (
              <AlertCircle className="w-4 h-4" />
            )}
            <span>동기화 체크</span>
          </button>

          <button
            onClick={exportCSV}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5"
          >
            <Download className="w-4 h-4" />
            명단 CSV
          </button>
        </div>
      </div>

      {syncStatus === 'error' && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs space-y-1.5">
          <div className="font-bold text-sm">⚠️ DB 동기화 오류: {syncMessage}</div>
          <p>
            현재 브라우저가 Supabase 데이터베이스와 통신하지 못해 저장이 차단되었습니다. Vercel 대시보드 &gt;{' '}
            <strong>Settings &gt; Environment Variables</strong>에서 <code>NEXT_PUBLIC_SUPABASE_URL</code>과{' '}
            <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> 값을 확인한 후 <strong>Redeploy</strong>를 실행해주세요.
          </p>
        </div>
      )}

      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <button
          type="button"
          onClick={() => toggleMenu('general')}
          className="w-full p-5 flex items-center justify-between text-left hover:bg-slate-50 transition"
        >
          <span className="flex items-center gap-2 font-bold text-slate-900 text-base">
            <Type className="w-5 h-5 text-blue-600" />
            <span>1. 페이지 제목 및 기간 문구 수정</span>
          </span>
          <ChevronDown
            className={`w-5 h-5 text-slate-500 transition-transform ${
              openMenus.general ? 'rotate-180' : ''
            }`}
          />
        </button>

        {openMenus.general && (
          <form onSubmit={saveTitles} className="p-5 pt-0 border-t border-slate-100 space-y-3 mt-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">상단 일정 배지 문구</label>
              <input
                type="text"
                value={settings.badge_text}
                onChange={(e) => setSettings({ ...settings, badge_text: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                placeholder="예: 2026. 02. 24(수) — 02. 27(토)"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">메인 페이지 대제목</label>
              <input
                type="text"
                value={settings.main_title}
                onChange={(e) => setSettings({ ...settings, main_title: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-bold"
                placeholder="예: 2027 제주 리더 컨퍼런스"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">부제목 (설명 문구)</label>
              <input
                type="text"
                value={settings.sub_title}
                onChange={(e) => setSettings({ ...settings, sub_title: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                placeholder="예: 일정 확인 · 식사 신청 · 오시는 길 내비게이션 연결"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5"
            >
              <Save className="w-4 h-4" /> 제목 설정 저장하기
            </button>
          </form>
        )}
      </section>

      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <button
          type="button"
          onClick={() => toggleMenu('security')}
          className="w-full p-5 flex items-center justify-between text-left hover:bg-slate-50 transition"
        >
          <span className="flex items-center gap-2 font-bold text-slate-900 text-base">
            <KeyRound className="w-5 h-5 text-amber-600" />
            <span>2. ADMIN 비밀번호 변경</span>
          </span>
          <ChevronDown
            className={`w-5 h-5 text-slate-500 transition-transform ${
              openMenus.security ? 'rotate-180' : ''
            }`}
          />
        </button>

        {openMenus.security && (
          <form onSubmit={saveAdminPin} className="p-5 pt-0 border-t border-slate-100 space-y-3 mt-3">
            <p className="text-xs text-slate-500">
              현재 설정된 관리자 비밀번호를 새 비밀번호로 즉시 변경합니다. (최소 4자리 이상)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="password"
                placeholder="새 비밀번호 입력"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
              <input
                type="password"
                placeholder="새 비밀번호 다시 입력"
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold flex items-center gap-1.5"
            >
              <Save className="w-4 h-4" /> 비밀번호 변경 저장
            </button>
          </form>
        )}
      </section>

      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <button
          type="button"
          onClick={() => toggleMenu('meals')}
          className="w-full p-5 flex items-center justify-between text-left hover:bg-slate-50 transition"
        >
          <span className="flex items-center gap-2 font-bold text-slate-900 text-base">
            <Utensils className="w-5 h-5 text-blue-600" />
            <span>3. 식사 메뉴 관리 및 실시간 식수 집계</span>
          </span>
          <ChevronDown
            className={`w-5 h-5 text-slate-500 transition-transform ${
              openMenus.meals ? 'rotate-180' : ''
            }`}
          />
        </button>

        {openMenus.meals && (
          <div className="p-5 pt-0 border-t border-slate-100 space-y-3 mt-3">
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
        )}
      </section>

      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <button
          type="button"
          onClick={() => toggleMenu('locations')}
          className="w-full p-5 flex items-center justify-between text-left hover:bg-slate-50 transition"
        >
          <span className="flex items-center gap-2 font-bold text-slate-900 text-base">
            <Navigation className="w-5 h-5 text-emerald-600" />
            <span>4. 내비게이션 목적지 등록/관리</span>
          </span>
          <ChevronDown
            className={`w-5 h-5 text-slate-500 transition-transform ${
              openMenus.locations ? 'rotate-180' : ''
            }`}
          />
        </button>

        {openMenus.locations && (
          <div className="p-5 pt-0 border-t border-slate-100 mt-3">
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
          </div>
        )}
      </section>

      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <button
          type="button"
          onClick={() => toggleMenu('schedules')}
          className="w-full p-5 flex items-center justify-between text-left hover:bg-slate-50 transition"
        >
          <span className="flex items-center gap-2 font-bold text-slate-900 text-base">
            <Calendar className="w-5 h-5 text-indigo-600" />
            <span>5. 세미나 일정표 관리</span>
          </span>
          <ChevronDown
            className={`w-5 h-5 text-slate-500 transition-transform ${
              openMenus.schedules ? 'rotate-180' : ''
            }`}
          />
        </button>

        {openMenus.schedules && (
          <div className="p-5 pt-0 border-t border-slate-100 mt-3">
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
          </div>
        )}
      </section>
    </main>
  );
}
