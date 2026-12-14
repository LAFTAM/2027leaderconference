'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import * as XLSX from 'xlsx';
import {
  ArrowLeft,
  Download,
  Upload,
  FileSpreadsheet,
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
  Users,
  UserX,
  UserCheck,
} from 'lucide-react';
import {
  supabase,
  isSupabaseConfigured,
  MealConfig,
  MealRegistration,
  Participant,
  SeminarLocation,
  SeminarSchedule,
  SeminarSettings,
  parseMenuOptions,
  getSelectedMealLabel,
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
    sub_title: '일정 확인 · 식사 신청 · 길안내 내비게이션 연결',
    admin_pin: '1234',
  });
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');

  const [openMenus, setOpenMenus] = useState({
    roster: true,
    meals: true,
    unregistered: true,
    general: false,
    security: false,
    locations: false,
    schedules: false,
  });

  const toggleMenu = (key: keyof typeof openMenus) => {
    setOpenMenus((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const [participants, setParticipants] = useState<Participant[]>([]);
  const [mealConfigs, setMealConfigs] = useState<MealConfig[]>([]);
  const [registrations, setRegistrations] = useState<MealRegistration[]>([]);
  const [locations, setLocations] = useState<SeminarLocation[]>([]);
  const [schedules, setSchedules] = useState<SeminarSchedule[]>([]);

  const [parsedExcelRows, setParsedExcelRows] = useState<Participant[]>([]);
  const [uploadingRoster, setUploadingRoster] = useState(false);

  const [newMeal, setNewMeal] = useState({
    label: '',
    menu: '',
    sort_order: 10,
  });

  const [selectedAuditSlot, setSelectedAuditSlot] = useState<string>('ANY');
  const [auditFilterTab, setAuditFilterTab] = useState<'unregistered' | 'registered'>('unregistered');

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
      const [setRes, pRes, mRes, rRes, lRes, sRes] = await Promise.all([
        supabase.from('seminar_settings').select('*').eq('id', 1).maybeSingle(),
        supabase.from('participants').select('*').order('cell_group').order('name'),
        supabase.from('meal_configs').select('*').order('sort_order'),
        supabase.from('meal_registrations').select('*').order('name'),
        supabase.from('seminar_locations').select('*').order('id'),
        supabase.from('seminar_schedules').select('*').order('day_key').order('sort_order'),
      ]);

      const firstError =
        setRes.error || pRes.error || mRes.error || rRes.error || lRes.error || sRes.error;
      if (firstError) {
        setSyncStatus('error');
        setSyncMessage(firstError.message);
        if (showAlert) alert('DB 동기화 오류: ' + firstError.message);
        return false;
      }

      if (setRes.data) setSettings(setRes.data as SeminarSettings);
      if (pRes.data) setParticipants(pRes.data as Participant[]);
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
      .on('postgres_changes', { event: '*', schema: 'public', table: 'meal_registrations' }, () =>
        checkSync(false)
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'participants' }, () =>
        checkSync(false)
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [authed]);

  // 1) Excel 샘플 다운로드 & 업로드
  const downloadSampleExcel = () => {
    const sampleData = [
      {
        이름: '홍길동',
        나이: 32,
        '남,녀': '남',
        소속셀: '1셀 (강서)',
        연락처: '010-1234-5678',
        공항도착시간: '2/24 11:30 KE1205',
        공항출발시간: '2/27 16:40 KE1214',
        비고: '선발대 이동',
      },
      {
        이름: '김영희',
        나이: 29,
        '남,녀': '녀',
        소속셀: '2셀 (마곡)',
        연락처: '010-2345-6789',
        공항도착시간: '2/24 12:15 OZ8911',
        공항출발시간: '2/27 17:20 OZ8920',
        비고: '',
      },
    ];

    const ws = XLSX.utils.json_to_sheet(sampleData);
    ws['!cols'] = [
      { wch: 12 },
      { wch: 8 },
      { wch: 8 },
      { wch: 16 },
      { wch: 18 },
      { wch: 22 },
      { wch: 22 },
      { wch: 24 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, '명단업로드양식');
    XLSX.writeFile(wb, '세미나_명단업로드_샘플양식.xlsx');
  };

  const handleExcelFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const bstr = evt.target?.result;
      const wb = XLSX.read(bstr, { type: 'binary' });
      const wsName = wb.SheetNames[0];
      const ws = wb.Sheets[wsName];
      const jsonRows = XLSX.utils.sheet_to_json<Record<string, any>>(ws, { defval: '' });

      const mapped: Participant[] = [];
      jsonRows.forEach((row) => {
        const name = String(row['이름'] || row['성함'] || '').trim();
        const rawPhone = String(row['연락처'] || row['휴대폰'] || row['전화번호'] || '').trim();
        const digits = rawPhone.replace(/\D/g, '');
        const phoneLast4 = digits.length >= 4 ? digits.slice(-4) : '';

        if (!name || phoneLast4.length !== 4) return;

        mapped.push({
          user_key: `${name}_${phoneLast4}`,
          name,
          age: String(row['나이'] || '').trim(),
          gender: String(row['남,녀'] || row['성별'] || '').trim(),
          cell_group: String(row['소속셀'] || row['셀'] || '').trim(),
          phone: rawPhone,
          phone_last4: phoneLast4,
          airport_arrival: String(row['공항도착시간'] || '').trim(),
          airport_departure: String(row['공항출발시간'] || '').trim(),
          note: String(row['비고'] || '').trim(),
          updated_at: new Date().toISOString(),
        });
      });

      if (mapped.length === 0) {
        alert('유효한 명단 데이터를 찾지 못했습니다. 필수 컬럼명(이름, 연락처)이 정확히 포함되어 있는지 확인해주세요.');
      } else {
        setParsedExcelRows(mapped);
      }
    };
    reader.readAsBinaryString(file);
    e.target.value = '';
  };

  const commitExcelUpload = async () => {
    if (parsedExcelRows.length === 0) return;
    setUploadingRoster(true);

    const dedupMap = new Map<string, Participant>();
    parsedExcelRows.forEach((p) => dedupMap.set(p.user_key, p));
    const uniqueList = Array.from(dedupMap.values());

    try {
      const { error } = await supabase
        .from('participants')
        .upsert(uniqueList, { onConflict: 'user_key' });

      setUploadingRoster(false);

      if (error) {
        alert('명단 업로드 실패: ' + error.message);
      } else {
        alert(`총 ${uniqueList.length}명의 명단이 성공적으로 등록/업데이트되었습니다.`);
        setParsedExcelRows([]);
        await checkSync(false);
      }
    } catch (err: any) {
      setUploadingRoster(false);
      alert('업로드 중 오류: ' + (err?.message || 'Load failed'));
    }
  };

  const clearAllParticipants = async () => {
    if (!confirm('등록된 전체 명단 데이터를 모두 삭제하시겠습니까? (식사 신청 내역은 유지됩니다)')) return;
    await supabase.from('participants').delete().neq('user_key', '');
    await checkSync(false);
  };

  // 2) 식사 메뉴 추가 / 수정 / 삭제 및 세부 메뉴별 집계
  const addMealSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMeal.label.trim() || !newMeal.menu.trim()) {
      alert('식사 일시/구분과 메뉴 목록(쉼표로 구분)을 모두 입력해주세요.');
      return;
    }

    const slotKey = `meal_${Date.now()}`;
    const maxOrder = mealConfigs.reduce((max, c) => Math.max(max, c.sort_order), 0);

    const { error } = await supabase.from('meal_configs').insert({
      slot_key: slotKey,
      label: newMeal.label.trim(),
      menu: newMeal.menu.trim(),
      is_locked: false,
      sort_order: maxOrder + 1,
    });

    if (error) {
      alert('메뉴 추가 실패: ' + error.message);
    } else {
      setNewMeal({ label: '', menu: '', sort_order: maxOrder + 2 });
      await checkSync(false);
    }
  };

  const updateMealConfig = async (cfg: MealConfig) => {
    try {
      const { error } = await supabase
        .from('meal_configs')
        .update({ label: cfg.label, menu: cfg.menu, is_locked: cfg.is_locked })
        .eq('slot_key', cfg.slot_key);
      if (error) alert('저장 오류: ' + error.message);
      else {
        await checkSync(false);
        alert(`"${cfg.label}" 설정이 저장되었습니다.`);
      }
    } catch (err: any) {
      alert('저장 실패: ' + (err?.message || 'Load failed'));
    }
  };

  const deleteMealSlot = async (cfg: MealConfig) => {
    if (!confirm(`"${cfg.label}" 식사 메뉴 항목을 정말 삭제하시겠습니까?`)) return;
    const { error } = await supabase.from('meal_configs').delete().eq('slot_key', cfg.slot_key);
    if (error) alert('삭제 실패: ' + error.message);
    else {
      if (selectedAuditSlot === cfg.slot_key) setSelectedAuditSlot('ANY');
      await checkSync(false);
    }
  };

  // 끼니별 총 신청 수 및 개별 메뉴별 수량 집계
  const getMealBreakdown = (cfg: MealConfig) => {
    const options = parseMenuOptions(cfg.menu);
    const countsByOption: Record<string, number> = {};
    options.forEach((opt) => {
      countsByOption[opt] = 0;
    });

    let total = 0;
    registrations.forEach((r) => {
      const chosen = getSelectedMealLabel(r.meals?.[cfg.slot_key], options);
      if (chosen) {
        total += 1;
        countsByOption[chosen] = (countsByOption[chosen] || 0) + 1;
      }
    });

    return { total, countsByOption };
  };

  // 3) 미신청자 / 신청자 대조 계산
  const regMap = new Map<string, MealRegistration>();
  registrations.forEach((r) => regMap.set(r.user_key, r));

  const isParticipantRegisteredForAudit = (p: Participant) => {
    const reg = regMap.get(p.user_key);
    if (!reg || !reg.meals) return false;
    if (selectedAuditSlot === 'ANY') {
      return mealConfigs.some((cfg) => {
        const opts = parseMenuOptions(cfg.menu);
        return Boolean(getSelectedMealLabel(reg.meals[cfg.slot_key], opts));
      });
    }
    const targetCfg = mealConfigs.find((c) => c.slot_key === selectedAuditSlot);
    const opts = targetCfg ? parseMenuOptions(targetCfg.menu) : [];
    return Boolean(getSelectedMealLabel(reg.meals[selectedAuditSlot], opts));
  };

  const unregisteredList = participants.filter((p) => !isParticipantRegisteredForAudit(p));
  const registeredList = participants.filter((p) => isParticipantRegisteredForAudit(p));

  const getChosenMenuForParticipant = (p: Participant) => {
    const reg = regMap.get(p.user_key);
    if (!reg || !reg.meals) return '미신청';
    if (selectedAuditSlot === 'ANY') {
      const picked = mealConfigs
        .map((c) => {
          const val = getSelectedMealLabel(reg.meals[c.slot_key], parseMenuOptions(c.menu));
          return val ? `${c.label}: ${val}` : '';
        })
        .filter(Boolean);
      return picked.length > 0 ? picked.join(' / ') : '미신청';
    }
    const targetCfg = mealConfigs.find((c) => c.slot_key === selectedAuditSlot);
    const val = getSelectedMealLabel(
      reg.meals[selectedAuditSlot],
      targetCfg ? parseMenuOptions(targetCfg.menu) : []
    );
    return val || '미신청';
  };

  const exportAuditExcel = () => {
    const targetLabel =
      selectedAuditSlot === 'ANY'
        ? '전체미신청자(0끼)'
        : mealConfigs.find((m) => m.slot_key === selectedAuditSlot)?.label || selectedAuditSlot;

    const rows = (auditFilterTab === 'unregistered' ? unregisteredList : registeredList).map((p) => ({
      상태: auditFilterTab === 'unregistered' ? '미신청' : '신청완료',
      기준항목: targetLabel,
      선택메뉴: getChosenMenuForParticipant(p),
      이름: p.name,
      나이: p.age || '',
      '남,녀': p.gender || '',
      소속셀: p.cell_group || '',
      연락처: p.phone,
      공항도착시간: p.airport_arrival || '',
      공항출발시간: p.airport_departure || '',
      비고: p.note || '',
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, auditFilterTab === 'unregistered' ? '미신청자명단' : '신청자명단');
    const safeName = targetLabel.replace(/[^a-zA-Z0-9가-힣_()]/g, '_');
    XLSX.writeFile(wb, `식사_${auditFilterTab === 'unregistered' ? '미신청자' : '신청자'}_${safeName}.xlsx`);
  };

  const exportFullSummaryExcel = () => {
    const sortedMeals = [...mealConfigs].sort((a, b) => a.sort_order - b.sort_order);

    const allKeys = new Set<string>([
      ...participants.map((p) => p.user_key),
      ...registrations.map((r) => r.user_key),
    ]);

    const summaryRows = Array.from(allKeys).map((key) => {
      const p = participants.find((item) => item.user_key === key);
      const r = regMap.get(key);
      const base: Record<string, any> = {
        이름: p?.name || r?.name || '',
        나이: p?.age || '',
        '남,녀': p?.gender || '',
        소속셀: p?.cell_group || '',
        연락처: p?.phone || (r?.phone_last4 ? `뒤4자리(${r.phone_last4})` : ''),
        공항도착시간: p?.airport_arrival || '',
        공항출발시간: p?.airport_departure || '',
        비고: p?.note || '',
      };
      sortedMeals.forEach((m) => {
        const chosen = getSelectedMealLabel(r?.meals?.[m.slot_key], parseMenuOptions(m.menu));
        base[m.label] = chosen || '미신청';
      });
      base['최종수정시간'] = r?.updated_at ? new Date(r.updated_at).toLocaleString('ko-KR') : '미신청';
      return base;
    });

    const ws = XLSX.utils.json_to_sheet(summaryRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, '전체식사현황');
    XLSX.writeFile(wb, `세미나_전체명단_메뉴선택현황_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const saveTitles = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase.from('seminar_settings').upsert({
      id: 1,
      badge_text: settings.badge_text,
      main_title: settings.main_title,
      sub_title: settings.sub_title,
      admin_pin: settings.admin_pin,
      updated_at: new Date().toISOString(),
    });
    if (error) alert('저장 오류: ' + error.message);
    else {
      await checkSync(false);
      alert('메인 제목 및 안내 문구가 저장되었습니다.');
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
    const { error } = await supabase.from('seminar_settings').upsert({
      id: 1,
      badge_text: settings.badge_text,
      main_title: settings.main_title,
      sub_title: settings.sub_title,
      admin_pin: newPin.trim(),
      updated_at: new Date().toISOString(),
    });
    if (error) alert('비밀번호 변경 실패: ' + error.message);
    else {
      setSettings((prev) => ({ ...prev, admin_pin: newPin.trim() }));
      setNewPin('');
      setConfirmPin('');
      await checkSync(false);
      alert('관리자 비밀번호가 변경되었습니다.');
    }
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
        <div className="max-w-5xl mx-auto px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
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
                전체 명단 {participants.length}명 · 식사 응답 {registrations.length}명 · {syncMessage}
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
              onClick={exportFullSummaryExcel}
              className="px-4 py-2 rounded-full bg-[#1A73E8] hover:bg-[#1557B0] text-white text-xs sm:text-sm font-medium flex items-center gap-1.5 transition"
            >
              <Download className="w-4 h-4" />
              <span>전체 현황 Excel</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 pb-20 space-y-4">
        {syncStatus === 'error' && (
          <div className="p-4 rounded-xl bg-[#FCE8E6] border border-[#FAD2CF] text-[#C5221F] text-xs">
            <strong>DB 동기화 오류:</strong> {syncMessage}
          </div>
        )}

        {/* 1. 대량 명단 Excel 업로드 및 샘플 다운로드 */}
        <section className="bg-white rounded-2xl border border-[#DADCE0] overflow-hidden">
          <button
            type="button"
            onClick={() => toggleMenu('roster')}
            className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-[#F8F9FA] transition"
          >
            <span className="flex items-center gap-3 font-medium text-[#202124] text-base">
              <Users className="w-5 h-5 text-[#1A73E8]" />
              <span>1. 대량 명단 Excel 업로드 (현재 등록: {participants.length}명)</span>
            </span>
            <ChevronDown
              className={`w-5 h-5 text-[#5F6368] transition-transform ${
                openMenus.roster ? 'rotate-180' : ''
              }`}
            />
          </button>

          {openMenus.roster && (
            <div className="px-6 pb-6 pt-3 border-t border-[#F1F3F4] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 bg-[#F8F9FA] p-4 rounded-xl border border-[#DADCE0]">
                <div className="text-xs text-[#5F6368] space-y-1">
                  <div className="font-medium text-[#202124] text-sm">
                    컬럼 형식: 이름 / 나이 / 남,녀 / 소속셀 / 연락처 / 공항도착시간 / 공항출발시간 / 비고
                  </div>
                  <p>샘플 양식을 다운로드해 작성한 뒤 업로드하면 미신청자 대조와 자동 연동됩니다.</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={downloadSampleExcel}
                    className="px-4 py-2 rounded-full border border-[#DADCE0] bg-white hover:bg-[#F1F3F4] text-[#1A73E8] text-xs sm:text-sm font-medium flex items-center gap-1.5 transition"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                    <span>샘플 Excel 다운로드</span>
                  </button>

                  <label className="px-4 py-2 rounded-full bg-[#1A73E8] hover:bg-[#1557B0] text-white text-xs sm:text-sm font-medium flex items-center gap-1.5 cursor-pointer transition">
                    <Upload className="w-4 h-4" />
                    <span>Excel 파일 선택</span>
                    <input
                      type="file"
                      accept=".xlsx, .xls, .csv"
                      onChange={handleExcelFileChange}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {parsedExcelRows.length > 0 && (
                <div className="p-4 rounded-xl border border-[#1A73E8] bg-[#E8F0FE]/40 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-medium text-[#1967D2]">
                      업로드 대기 명단: 총 {parsedExcelRows.length}명 확인됨
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setParsedExcelRows([])}
                        className="px-3 py-1.5 rounded-md bg-white border border-[#DADCE0] text-xs text-[#5F6368]"
                      >
                        취소
                      </button>
                      <button
                        type="button"
                        onClick={commitExcelUpload}
                        disabled={uploadingRoster}
                        className="px-4 py-1.5 rounded-md bg-[#1A73E8] text-white text-xs font-medium"
                      >
                        {uploadingRoster ? '저장 중...' : 'DB에 일괄 등록하기'}
                      </button>
                    </div>
                  </div>

                  <div className="max-h-52 overflow-auto border border-[#DADCE0] rounded-lg bg-white">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-[#F8F9FA] text-[#5F6368] border-b border-[#DADCE0]">
                        <tr>
                          <th className="p-2">이름</th>
                          <th className="p-2">나이</th>
                          <th className="p-2">남,녀</th>
                          <th className="p-2">소속셀</th>
                          <th className="p-2">연락처</th>
                          <th className="p-2">공항도착시간</th>
                          <th className="p-2">공항출발시간</th>
                          <th className="p-2">비고</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F3F4]">
                        {parsedExcelRows.slice(0, 20).map((r, i) => (
                          <tr key={i}>
                            <td className="p-2 font-medium">{r.name}</td>
                            <td className="p-2">{r.age}</td>
                            <td className="p-2">{r.gender}</td>
                            <td className="p-2">{r.cell_group}</td>
                            <td className="p-2">{r.phone}</td>
                            <td className="p-2">{r.airport_arrival}</td>
                            <td className="p-2">{r.airport_departure}</td>
                            <td className="p-2">{r.note}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {participants.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#5F6368]">
                      등록된 전체 명단 ({participants.length}명)
                    </span>
                    <button
                      type="button"
                      onClick={clearAllParticipants}
                      className="text-xs text-[#EA4335] hover:underline"
                    >
                      전체 명단 초기화
                    </button>
                  </div>
                  <div className="max-h-60 overflow-auto border border-[#DADCE0] rounded-xl">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-[#F8F9FA] text-[#5F6368] border-b border-[#DADCE0] sticky top-0">
                        <tr>
                          <th className="p-2.5">이름</th>
                          <th className="p-2.5">나이</th>
                          <th className="p-2.5">남,녀</th>
                          <th className="p-2.5">소속셀</th>
                          <th className="p-2.5">연락처</th>
                          <th className="p-2.5">공항도착</th>
                          <th className="p-2.5">공항출발</th>
                          <th className="p-2.5">비고</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F3F4]">
                        {participants.map((p) => (
                          <tr key={p.user_key} className="hover:bg-[#F8F9FA]">
                            <td className="p-2.5 font-medium text-[#202124]">{p.name}</td>
                            <td className="p-2.5">{p.age}</td>
                            <td className="p-2.5">{p.gender}</td>
                            <td className="p-2.5">{p.cell_group}</td>
                            <td className="p-2.5">{p.phone}</td>
                            <td className="p-2.5">{p.airport_arrival}</td>
                            <td className="p-2.5">{p.airport_departure}</td>
                            <td className="p-2.5 text-[#5F6368]">{p.note}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* 2. 식사 메뉴 관리 및 실시간 식수 집계 (각 끼니별 2~3개 메뉴 쉼표 구분 & 세부 수량 집계) */}
        <section className="bg-white rounded-2xl border border-[#DADCE0] overflow-hidden">
          <button
            type="button"
            onClick={() => toggleMenu('meals')}
            className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-[#F8F9FA] transition"
          >
            <span className="flex items-center gap-3 font-medium text-[#202124] text-base">
              <Utensils className="w-5 h-5 text-[#EA4335]" />
              <span>2. 식사 메뉴 관리 및 실시간 식수 집계 (끼니별 복수 메뉴 · 추가/삭제)</span>
            </span>
            <ChevronDown
              className={`w-5 h-5 text-[#5F6368] transition-transform ${
                openMenus.meals ? 'rotate-180' : ''
              }`}
            />
          </button>

          {openMenus.meals && (
            <div className="px-6 pb-6 pt-3 border-t border-[#F1F3F4] space-y-4">
              <div className="text-xs text-[#5F6368] bg-[#E8F0FE]/60 border border-[#D2E3FC] px-4 py-2.5 rounded-xl">
                💡 <strong>복수 메뉴 입력 안내:</strong> 각 끼니의 메뉴 칸에 <strong>쉼표(,)</strong>로 구분하여 2~3개 메뉴를 입력하면 참가자 화면에 <strong>드롭다운 선택 메뉴</strong>로 자동 표시됩니다. (예: <code>제육볶음 정식, 황태해장국, 비빔밥</code>)
              </div>

              {/* 새 식사 메뉴 추가 폼 */}
              <form
                onSubmit={addMealSlot}
                className="p-4 rounded-xl bg-[#F8F9FA] border border-[#DADCE0] grid grid-cols-1 sm:grid-cols-12 gap-2"
              >
                <input
                  type="text"
                  placeholder="식사 일시/구분 (예: 2/25(목) 점심)"
                  value={newMeal.label}
                  onChange={(e) => setNewMeal({ ...newMeal, label: e.target.value })}
                  className="sm:col-span-4 px-3 py-2 rounded-lg border border-[#DADCE0] text-sm bg-white focus:border-[#1A73E8] focus:outline-none"
                />
                <input
                  type="text"
                  placeholder="선택 메뉴 2~3개 (쉼표로 구분: 메뉴A, 메뉴B, 메뉴C)"
                  value={newMeal.menu}
                  onChange={(e) => setNewMeal({ ...newMeal, menu: e.target.value })}
                  className="sm:col-span-6 px-3 py-2 rounded-lg border border-[#DADCE0] text-sm bg-white focus:border-[#1A73E8] focus:outline-none"
                />
                <button
                  type="submit"
                  className="sm:col-span-2 py-2 px-3 rounded-lg bg-[#1A73E8] hover:bg-[#1557B0] text-white text-xs sm:text-sm font-medium flex items-center justify-center gap-1"
                >
                  <Plus className="w-4 h-4" />
                  <span>메뉴 추가</span>
                </button>
              </form>

              {/* 기존 식사 메뉴 리스트 (수정 / 메뉴별 세부 수량 / 마감 / 저장 / 삭제) */}
              <div className="space-y-3">
                {mealConfigs.map((cfg, idx) => {
                  const { total, countsByOption } = getMealBreakdown(cfg);
                  return (
                    <div
                      key={cfg.slot_key}
                      className="p-4 rounded-xl bg-white border border-[#DADCE0] space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <input
                          type="text"
                          value={cfg.label}
                          onChange={(e) => {
                            const updated = [...mealConfigs];
                            updated[idx] = { ...cfg, label: e.target.value };
                            setMealConfigs(updated);
                          }}
                          className="font-medium text-sm text-[#202124] px-2.5 py-1 rounded border border-transparent hover:border-[#DADCE0] focus:border-[#1A73E8] focus:outline-none"
                        />
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-3 py-0.5 rounded-full bg-[#1A73E8] text-white text-xs font-medium">
                            총 {total}명
                          </span>
                          {Object.entries(countsByOption).map(([optName, cnt]) => (
                            <span
                              key={optName}
                              className="px-2.5 py-0.5 rounded-full bg-[#F1F3F4] text-[#3C4043] text-xs"
                            >
                              {optName}: <strong>{cnt}</strong>
                            </span>
                          ))}
                        </div>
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
                          placeholder="쉼표(,)로 구분하여 메뉴 2~3개 입력"
                        />
                        <div className="flex items-center gap-1.5">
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
                            {cfg.is_locked ? (
                              <Lock className="w-3.5 h-3.5" />
                            ) : (
                              <Unlock className="w-3.5 h-3.5" />
                            )}
                            {cfg.is_locked ? '마감됨' : '신청가능'}
                          </button>
                          <button
                            type="button"
                            onClick={() => updateMealConfig(cfg)}
                            className="px-3.5 py-2 rounded-lg bg-[#1A73E8] hover:bg-[#1557B0] text-white text-xs font-medium flex items-center gap-1"
                          >
                            <Save className="w-3.5 h-3.5" /> 저장
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteMealSlot(cfg)}
                            title="이 식사 항목 삭제"
                            className="p-2 rounded-lg text-[#EA4335] hover:bg-[#FCE8E6] border border-transparent hover:border-[#FAD2CF] transition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* 3. 식사 미신청자 / 신청자 확인 대시보드 */}
        <section className="bg-white rounded-2xl border border-[#DADCE0] overflow-hidden">
          <button
            type="button"
            onClick={() => toggleMenu('unregistered')}
            className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-[#F8F9FA] transition"
          >
            <span className="flex items-center gap-3 font-medium text-[#202124] text-base">
              <UserX className="w-5 h-5 text-[#F9AB00]" />
              <span>3. 식사 미신청자 · 신청자 확인 (선택 메뉴 포함)</span>
            </span>
            <ChevronDown
              className={`w-5 h-5 text-[#5F6368] transition-transform ${
                openMenus.unregistered ? 'rotate-180' : ''
              }`}
            />
          </button>

          {openMenus.unregistered && (
            <div className="px-6 pb-6 pt-3 border-t border-[#F1F3F4] space-y-4">
              {participants.length === 0 ? (
                <div className="p-4 rounded-xl bg-[#FEF7E0] border border-[#FDE293] text-[#B06000] text-xs">
                  먼저 <strong>[1. 대량 명단 Excel 업로드]</strong>에서 전체 참가자 명단을 등록하면 미신청자를 자동으로 추출할 수 있습니다.
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedAuditSlot('ANY')}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition ${
                        selectedAuditSlot === 'ANY'
                          ? 'bg-[#E8F0FE] border-[#D2E3FC] text-[#1967D2]'
                          : 'bg-white border-[#DADCE0] text-[#3C4043] hover:bg-[#F8F9FA]'
                      }`}
                    >
                      전체 미응답자 (단 1끼도 미신청)
                    </button>
                    {mealConfigs.map((cfg) => (
                      <button
                        key={cfg.slot_key}
                        type="button"
                        onClick={() => setSelectedAuditSlot(cfg.slot_key)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition ${
                          selectedAuditSlot === cfg.slot_key
                            ? 'bg-[#E8F0FE] border-[#D2E3FC] text-[#1967D2]'
                            : 'bg-white border-[#DADCE0] text-[#3C4043] hover:bg-[#F8F9FA]'
                        }`}
                      >
                        {cfg.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setAuditFilterTab('unregistered')}
                        className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-medium flex items-center gap-1.5 border ${
                          auditFilterTab === 'unregistered'
                            ? 'bg-[#FCE8E6] border-[#FAD2CF] text-[#C5221F]'
                            : 'bg-white border-[#DADCE0] text-[#5F6368]'
                        }`}
                      >
                        <UserX className="w-4 h-4" />
                        <span>미신청자 ({unregisteredList.length}명)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setAuditFilterTab('registered')}
                        className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-medium flex items-center gap-1.5 border ${
                          auditFilterTab === 'registered'
                            ? 'bg-[#E6F4EA] border-[#CEEAD6] text-[#137333]'
                            : 'bg-white border-[#DADCE0] text-[#5F6368]'
                        }`}
                      >
                        <UserCheck className="w-4 h-4" />
                        <span>신청완료 ({registeredList.length}명)</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={exportAuditExcel}
                      className="px-3.5 py-2 rounded-full border border-[#DADCE0] bg-white hover:bg-[#F8F9FA] text-[#1A73E8] text-xs font-medium flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>현재 목록 Excel 다운로드</span>
                    </button>
                  </div>

                  <div className="max-h-72 overflow-auto border border-[#DADCE0] rounded-xl">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-[#F8F9FA] text-[#5F6368] border-b border-[#DADCE0] sticky top-0">
                        <tr>
                          <th className="p-2.5">상태</th>
                          <th className="p-2.5">이름</th>
                          <th className="p-2.5">소속셀</th>
                          <th className="p-2.5">연락처</th>
                          <th className="p-2.5">선택 메뉴</th>
                          <th className="p-2.5">공항도착/출발</th>
                          <th className="p-2.5">비고</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F3F4]">
                        {(auditFilterTab === 'unregistered' ? unregisteredList : registeredList).length ===
                        0 ? (
                          <tr>
                            <td colSpan={7} className="p-6 text-center text-[#70757A]">
                              해당 조건의 인원이 없습니다.
                            </td>
                          </tr>
                        ) : (
                          (auditFilterTab === 'unregistered' ? unregisteredList : registeredList).map(
                            (p) => (
                              <tr key={p.user_key} className="hover:bg-[#F8F9FA]">
                                <td className="p-2.5">
                                  {auditFilterTab === 'unregistered' ? (
                                    <span className="px-2 py-0.5 rounded-full bg-[#FCE8E6] text-[#C5221F] font-medium">
                                      미신청
                                    </span>
                                  ) : (
                                    <span className="px-2 py-0.5 rounded-full bg-[#E6F4EA] text-[#137333] font-medium">
                                      신청됨
                                    </span>
                                  )}
                                </td>
                                <td className="p-2.5 font-medium text-[#202124]">{p.name}</td>
                                <td className="p-2.5">{p.cell_group}</td>
                                <td className="p-2.5">{p.phone}</td>
                                <td className="p-2.5 font-medium text-[#1A73E8]">
                                  {getChosenMenuForParticipant(p)}
                                </td>
                                <td className="p-2.5 text-[#5F6368]">
                                  {[p.airport_arrival, p.airport_departure].filter(Boolean).join(' / ')}
                                </td>
                                <td className="p-2.5 text-[#5F6368]">{p.note}</td>
                              </tr>
                            )
                          )
                        )}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}
        </section>

        {/* 4. 페이지 제목 및 기간 문구 수정 */}
        <section className="bg-white rounded-2xl border border-[#DADCE0] overflow-hidden">
          <button
            type="button"
            onClick={() => toggleMenu('general')}
            className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-[#F8F9FA] transition"
          >
            <span className="flex items-center gap-3 font-medium text-[#202124] text-base">
              <Type className="w-5 h-5 text-[#4285F4]" />
              <span>4. 페이지 제목 및 기간 문구 수정</span>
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

        {/* 5. ADMIN 비밀번호 변경 */}
        <section className="bg-white rounded-2xl border border-[#DADCE0] overflow-hidden">
          <button
            type="button"
            onClick={() => toggleMenu('security')}
            className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-[#F8F9FA] transition"
          >
            <span className="flex items-center gap-3 font-medium text-[#202124] text-base">
              <KeyRound className="w-5 h-5 text-[#F9AB00]" />
              <span>5. ADMIN 비밀번호 변경</span>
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

        {/* 6. 길안내 목적지 등록/관리 */}
        <section className="bg-white rounded-2xl border border-[#DADCE0] overflow-hidden">
          <button
            type="button"
            onClick={() => toggleMenu('locations')}
            className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-[#F8F9FA] transition"
          >
            <span className="flex items-center gap-3 font-medium text-[#202124] text-base">
              <Navigation className="w-5 h-5 text-[#34A853]" />
              <span>6. 길안내 목적지 등록/관리</span>
            </span>
            <ChevronDown
              className={`w-5 h-5 text-[#5F6368] transition-transform ${
                openMenus.locations ? 'rotate-180' : ''
              }`}
            />
          </button>

          {openMenus.locations && (
            <div className="px-6 pb-6 pt-3 border-t border-[#F1F3F4]">
              <form
                onSubmit={addLocation}
                className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-4 p-4 bg-[#F8F9FA] rounded-xl border border-[#DADCE0]"
              >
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
                  <div
                    key={loc.id}
                    className="flex items-center justify-between p-3 rounded-xl border border-[#DADCE0] text-sm"
                  >
                    <div>
                      <div className="font-medium text-[#202124]">{loc.title}</div>
                      <div className="text-xs text-[#5F6368]">
                        {loc.address} ({loc.lat}, {loc.lng})
                      </div>
                    </div>
                    <button
                      onClick={() => deleteLocation(loc.id)}
                      className="p-2 text-[#EA4335] hover:bg-[#FCE8E6] rounded-full"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* 7. 세미나 일정표 관리 */}
        <section className="bg-white rounded-2xl border border-[#DADCE0] overflow-hidden">
          <button
            type="button"
            onClick={() => toggleMenu('schedules')}
            className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-[#F8F9FA] transition"
          >
            <span className="flex items-center gap-3 font-medium text-[#202124] text-base">
              <Calendar className="w-5 h-5 text-[#4285F4]" />
              <span>7. 세미나 일정표 관리</span>
            </span>
            <ChevronDown
              className={`w-5 h-5 text-[#5F6368] transition-transform ${
                openMenus.schedules ? 'rotate-180' : ''
              }`}
            />
          </button>

          {openMenus.schedules && (
            <div className="px-6 pb-6 pt-3 border-t border-[#F1F3F4]">
              <form
                onSubmit={addSchedule}
                className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-4 p-4 bg-[#F8F9FA] rounded-xl border border-[#DADCE0]"
              >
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
                  <div
                    key={s.id}
                    className="flex items-center justify-between p-3 rounded-xl border border-[#DADCE0] text-xs sm:text-sm"
                  >
                    <div>
                      <span className="font-medium text-[#1A73E8] mr-2">
                        [2/{s.day_key}] {s.time_range}
                      </span>
                      <span className="font-medium text-[#202124]">{s.title}</span>
                      {s.location && <span className="text-[#5F6368] ml-2">({s.location})</span>}
                    </div>
                    <button
                      onClick={() => deleteSchedule(s.id)}
                      className="p-1.5 text-[#EA4335] hover:bg-[#FCE8E6] rounded-full"
                    >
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
