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
    main_title: '2027 리더 컨퍼런스',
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
        supabase.from('participants').select('*').order('cell_corps').order('cell_group').order('name'),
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

  // 1) Excel 샘플 다운로드 & 업로드 (나이/성별 제거, 소속 셀군단/소속셀/동반 자녀 추가)
  const downloadSampleExcel = () => {
    const sampleData = [
      {
        이름: '홍길동',
        '소속 셀군단': '1군단',
        소속셀: '1셀 (강서)',
        연락처: '010-1234-5678',
        공항도착시간: '2/24 11:30 KE1205',
        공항출발시간: '2/27 16:40 KE1214',
        '동반 자녀': '1명 (아들 7세)',
        비고: '선발대 이동',
      },
      {
        이름: '김영희',
        '소속 셀군단': '2군단',
        소속셀: '2셀 (마곡)',
        연락처: '010-2345-6789',
        공항도착시간: '2/24 12:15 OZ8911',
        공항출발시간: '2/27 17:20 OZ8920',
        '동반 자녀': '없음',
        비고: '',
      },
    ];

    const ws = XLSX.utils.json_to_sheet(sampleData);
    ws['!cols'] = [
      { wch: 12 },
      { wch: 14 },
      { wch: 16 },
      { wch: 18 },
      { wch: 22 },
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
          cell_corps: String(row['소속 셀군단'] || row['셀군단'] || row['군단'] || '').trim(),
          cell_group: String(row['소속셀'] || row['셀'] || '').trim(),
          phone: rawPhone,
          phone_last4: phoneLast4,
          airport_arrival: String(row['공항도착시간'] || '').trim(),
          airport_departure: String(row['공항출발시간'] || '').trim(),
          accompanying_children: String(row['동반 자녀'] || row['동반자녀'] || '').trim(),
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
      '소속 셀군단': p.cell_corps || '',
      소속셀: p.cell_group || '',
      연락처: p.phone,
      공항도착시간: p.airport_arrival || '',
      공항출발시간: p.airport_departure || '',
      '동반 자녀': p.accompanying_children || '',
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
        '소속 셀군단': p?.cell_corps || '',
        소속셀: p?.cell_group || '',
        연락처: p?.phone || (r?.phone_last4 ? `뒤4자리(${r.phone_last4})` : ''),
        공항도착시간: p?.airport_arrival || '',
        공항출발시간: p?.airport_departure || '',
        '동반 자녀': p?.accompanying_children || '',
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
      <main className="min-h-screen bg-[#FAF9F6] flex items-center justify-center px-4">
        <div className="w-full max-w-md bg-white border border-[#E5E4DF] p-8 sm:p-10">
          <p className="text-[11px] font-medium tracking-widecaps text-[#767570] uppercase mb-2">
            ADMIN ACCESS
          </p>
          <h1 className="text-2xl font-normal tracking-editorial text-[#111111]">
            관리자 인증
          </h1>
          <p className="text-xs sm:text-sm text-[#55544F] mt-2 mb-6">
            명단 관리, 미신청자 조회 및 운영 설정은 ADMIN 권한으로만 접근할 수 있습니다.
          </p>

          <form onSubmit={handleLogin} className="space-y-4">
            <input
              type="password"
              placeholder="관리자 비밀번호 입력"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              className="w-full px-4 py-3 border border-[#DCDAD4] focus:border-[#111111] focus:outline-none text-sm text-[#111111]"
            />
            <div className="flex items-center justify-between pt-2">
              <Link href="/" className="text-xs text-[#55544F] hover:text-[#111111] underline">
                포털로 돌아가기
              </Link>
              <button
                type="submit"
                disabled={checkingPin}
                className="px-6 py-2.5 bg-[#111111] hover:bg-[#2B2B2B] text-white text-xs sm:text-sm tracking-wide transition"
              >
                {checkingPin ? '확인 중...' : '입장하기'}
              </button>
            </div>
          </form>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#111111]">
      <header className="bg-white border-b border-[#E5E4DF] sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="p-2 border border-[#E5E4DF] bg-[#FAF9F6] hover:border-[#111111] text-[#111111] transition"
              title="메인 페이지로"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <span className="text-[10px] font-medium tracking-widecaps text-[#767570] uppercase block">
                ADMIN CONSOLE · RESTRICTED
              </span>
              <h1 className="text-base sm:text-lg font-normal tracking-editorial text-[#111111]">
                2027 리더 컨퍼런스 관리자 콘솔
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => checkSync(true)}
              className="px-3.5 py-2 border border-[#DCDAD4] bg-white hover:border-[#111111] text-[#3D3C38] text-xs flex items-center gap-1.5 transition"
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  syncStatus === 'ok'
                    ? 'bg-[#2E7D32]'
                    : syncStatus === 'error'
                    ? 'bg-[#C62828]'
                    : 'bg-[#B28704]'
                }`}
              />
              <span>동기화 체크</span>
              <RefreshCw className={`w-3.5 h-3.5 ${syncStatus === 'checking' ? 'animate-spin' : ''}`} />
            </button>

            <button
              onClick={exportFullSummaryExcel}
              className="px-4 py-2 bg-[#111111] hover:bg-[#2B2B2B] text-white text-xs flex items-center gap-1.5 transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span>전체 현황 Excel</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 pb-20 space-y-4">
        {syncStatus === 'error' && (
          <div className="p-4 bg-[#FDF4F3] border border-[#F2C7C4] text-[#8A1C1C] text-xs">
            <strong>DB 동기화 오류:</strong> {syncMessage}
          </div>
        )}

        {/* 1. 대량 명단 Excel 업로드 */}
        <section className="bg-white border border-[#E5E4DF]">
          <button
            type="button"
            onClick={() => toggleMenu('roster')}
            className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-[#FAF9F6] transition"
          >
            <span className="flex items-center gap-3 font-medium text-[#111111] text-sm sm:text-base">
              <Users className="w-4 h-4 text-[#55544F]" />
              <span>1. 대량 명단 Excel 업로드 (등록 인원: {participants.length}명)</span>
            </span>
            <ChevronDown
              className={`w-4 h-4 text-[#767570] transition-transform ${
                openMenus.roster ? 'rotate-180' : ''
              }`}
            />
          </button>

          {openMenus.roster && (
            <div className="px-6 pb-6 pt-4 border-t border-[#EFECE6] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 bg-[#FAF9F6] p-4 border border-[#E5E4DF]">
                <div className="text-xs text-[#6E6D68] space-y-1">
                  <div className="font-medium text-[#111111] text-sm">
                    컬럼 형식: 이름 / 소속 셀군단 / 소속셀 / 연락처 / 공항도착시간 / 공항출발시간 / 동반 자녀 / 비고
                  </div>
                  <p>샘플 양식을 다운로드해 작성한 뒤 업로드하면 미신청자 대조와 자동 연동됩니다.</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={downloadSampleExcel}
                    className="px-4 py-2 border border-[#DCDAD4] bg-white hover:border-[#111111] text-[#111111] text-xs flex items-center gap-1.5 transition"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                    <span>샘플 Excel 다운로드</span>
                  </button>

                  <label className="px-4 py-2 bg-[#111111] hover:bg-[#2B2B2B] text-white text-xs flex items-center gap-1.5 cursor-pointer transition">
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
                <div className="p-4 border border-[#111111] bg-[#FAF9F6] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-medium text-[#111111]">
                      업로드 대기 명단: 총 {parsedExcelRows.length}명 확인됨
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setParsedExcelRows([])}
                        className="px-3 py-1.5 bg-white border border-[#DCDAD4] text-xs text-[#55544F]"
                      >
                        취소
                      </button>
                      <button
                        type="button"
                        onClick={commitExcelUpload}
                        disabled={uploadingRoster}
                        className="px-4 py-1.5 bg-[#111111] text-white text-xs"
                      >
                        {uploadingRoster ? '저장 중...' : 'DB에 일괄 등록하기'}
                      </button>
                    </div>
                  </div>

                  <div className="max-h-52 overflow-auto border border-[#E5E4DF] bg-white">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-[#F5F4F0] text-[#55544F] border-b border-[#E5E4DF]">
                        <tr>
                          <th className="p-2">이름</th>
                          <th className="p-2">소속 셀군단</th>
                          <th className="p-2">소속셀</th>
                          <th className="p-2">연락처</th>
                          <th className="p-2">공항도착시간</th>
                          <th className="p-2">공항출발시간</th>
                          <th className="p-2">동반 자녀</th>
                          <th className="p-2">비고</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFECE6]">
                        {parsedExcelRows.slice(0, 20).map((r, i) => (
                          <tr key={i}>
                            <td className="p-2 font-medium">{r.name}</td>
                            <td className="p-2">{r.cell_corps}</td>
                            <td className="p-2">{r.cell_group}</td>
                            <td className="p-2">{r.phone}</td>
                            <td className="p-2">{r.airport_arrival}</td>
                            <td className="p-2">{r.airport_departure}</td>
                            <td className="p-2">{r.accompanying_children}</td>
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
                    <span className="text-xs text-[#6E6D68]">등록된 전체 명단 ({participants.length}명)</span>
                    <button
                      type="button"
                      onClick={clearAllParticipants}
                      className="text-xs text-[#8A1C1C] hover:underline"
                    >
                      전체 명단 초기화
                    </button>
                  </div>
                  <div className="max-h-60 overflow-auto border border-[#E5E4DF]">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-[#F5F4F0] text-[#55544F] border-b border-[#E5E4DF] sticky top-0">
                        <tr>
                          <th className="p-2.5">이름</th>
                          <th className="p-2.5">소속 셀군단</th>
                          <th className="p-2.5">소속셀</th>
                          <th className="p-2.5">연락처</th>
                          <th className="p-2.5">공항도착</th>
                          <th className="p-2.5">공항출발</th>
                          <th className="p-2.5">동반 자녀</th>
                          <th className="p-2.5">비고</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFECE6]">
                        {participants.map((p) => (
                          <tr key={p.user_key} className="hover:bg-[#FAF9F6]">
                            <td className="p-2.5 font-medium text-[#111111]">{p.name}</td>
                            <td className="p-2.5">{p.cell_corps}</td>
                            <td className="p-2.5">{p.cell_group}</td>
                            <td className="p-2.5">{p.phone}</td>
                            <td className="p-2.5">{p.airport_arrival}</td>
                            <td className="p-2.5">{p.airport_departure}</td>
                            <td className="p-2.5">{p.accompanying_children}</td>
                            <td className="p-2.5 text-[#6E6D68]">{p.note}</td>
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

        {/* 2. 식사 메뉴 관리 및 실시간 식수 집계 */}
        <section className="bg-white border border-[#E5E4DF]">
          <button
            type="button"
            onClick={() => toggleMenu('meals')}
            className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-[#FAF9F6] transition"
          >
            <span className="flex items-center gap-3 font-medium text-[#111111] text-sm sm:text-base">
              <Utensils className="w-4 h-4 text-[#55544F]" />
              <span>2. 식사 메뉴 관리 및 실시간 식수 집계 (끼니별 복수 메뉴 · 추가/삭제)</span>
            </span>
            <ChevronDown
              className={`w-4 h-4 text-[#767570] transition-transform ${
                openMenus.meals ? 'rotate-180' : ''
              }`}
            />
          </button>

          {openMenus.meals && (
            <div className="px-6 pb-6 pt-4 border-t border-[#EFECE6] space-y-4">
              <div className="text-xs text-[#55544F] bg-[#FAF9F6] border border-[#E5E4DF] px-4 py-2.5">
                각 끼니의 메뉴 칸에 <strong>쉼표(,)</strong>로 구분하여 2~3개 메뉴를 입력하면 참가자 화면에{' '}
                <strong>드롭다운 선택 메뉴</strong>로 표시됩니다. (예: <code>제육볶음 정식, 황태해장국, 비빔밥</code>)
              </div>

              <form
                onSubmit={addMealSlot}
                className="p-4 bg-[#FAF9F6] border border-[#E5E4DF] grid grid-cols-1 sm:grid-cols-12 gap-2"
              >
                <input
                  type="text"
                  placeholder="식사 일시/구분 (예: 2/25(목) 점심)"
                  value={newMeal.label}
                  onChange={(e) => setNewMeal({ ...newMeal, label: e.target.value })}
                  className="sm:col-span-4 px-3 py-2 border border-[#DCDAD4] text-sm bg-white focus:border-[#111111] focus:outline-none"
                />
                <input
                  type="text"
                  placeholder="선택 메뉴 2~3개 (쉼표로 구분)"
                  value={newMeal.menu}
                  onChange={(e) => setNewMeal({ ...newMeal, menu: e.target.value })}
                  className="sm:col-span-6 px-3 py-2 border border-[#DCDAD4] text-sm bg-white focus:border-[#111111] focus:outline-none"
                />
                <button
                  type="submit"
                  className="sm:col-span-2 py-2 px-3 bg-[#111111] hover:bg-[#2B2B2B] text-white text-xs sm:text-sm flex items-center justify-center gap-1"
                >
                  <Plus className="w-4 h-4" />
                  <span>메뉴 추가</span>
                </button>
              </form>

              <div className="space-y-3">
                {mealConfigs.map((cfg, idx) => {
                  const { total, countsByOption } = getMealBreakdown(cfg);
                  return (
                    <div
                      key={cfg.slot_key}
                      className="p-4 bg-white border border-[#E5E4DF] space-y-2.5"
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
                          className="font-medium text-sm text-[#111111] px-2.5 py-1 border border-transparent hover:border-[#DCDAD4] focus:border-[#111111] focus:outline-none"
                        />
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-3 py-0.5 bg-[#111111] text-white text-xs">
                            총 {total}명
                          </span>
                          {Object.entries(countsByOption).map(([optName, cnt]) => (
                            <span
                              key={optName}
                              className="px-2.5 py-0.5 bg-[#F5F4F0] text-[#3D3C38] text-xs"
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
                          className="flex-1 px-3 py-2 border border-[#DCDAD4] text-sm bg-white focus:border-[#111111] focus:outline-none"
                        />
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              const updated = [...mealConfigs];
                              updated[idx] = { ...cfg, is_locked: !cfg.is_locked };
                              setMealConfigs(updated);
                            }}
                            className={`px-3 py-2 text-xs flex items-center gap-1 border ${
                              cfg.is_locked
                                ? 'bg-[#FDF4F3] text-[#8A1C1C] border-[#F2C7C4]'
                                : 'bg-white text-[#3D3C38] border-[#DCDAD4]'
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
                            className="px-3.5 py-2 bg-[#111111] hover:bg-[#2B2B2B] text-white text-xs flex items-center gap-1"
                          >
                            <Save className="w-3.5 h-3.5" /> 저장
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteMealSlot(cfg)}
                            title="식사 항목 삭제"
                            className="p-2 text-[#8A1C1C] hover:bg-[#FDF4F3] border border-transparent hover:border-[#F2C7C4] transition"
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

        {/* 3. 식사 미신청자 / 신청자 확인 (ADMIN 전용) */}
        <section className="bg-white border border-[#E5E4DF]">
          <button
            type="button"
            onClick={() => toggleMenu('unregistered')}
            className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-[#FAF9F6] transition"
          >
            <span className="flex items-center gap-3 font-medium text-[#111111] text-sm sm:text-base">
              <UserX className="w-4 h-4 text-[#55544F]" />
              <span>3. 식사 미신청자 · 신청자 확인 (ADMIN 전용)</span>
            </span>
            <ChevronDown
              className={`w-4 h-4 text-[#767570] transition-transform ${
                openMenus.unregistered ? 'rotate-180' : ''
              }`}
            />
          </button>

          {openMenus.unregistered && (
            <div className="px-6 pb-6 pt-4 border-t border-[#EFECE6] space-y-4">
              {participants.length === 0 ? (
                <div className="p-4 bg-[#FAF9F6] border border-[#E5E4DF] text-[#55544F] text-xs">
                  먼저 <strong>[1. 대량 명단 Excel 업로드]</strong>에서 전체 참가자 명단을 등록하면 미신청자를 확인할 수 있습니다.
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedAuditSlot('ANY')}
                      className={`px-3.5 py-1.5 text-xs border transition ${
                        selectedAuditSlot === 'ANY'
                          ? 'bg-[#111111] border-[#111111] text-white'
                          : 'bg-[#FAF9F6] border-[#E5E4DF] text-[#55544F] hover:border-[#111111]'
                      }`}
                    >
                      전체 미응답자 (0끼 신청)
                    </button>
                    {mealConfigs.map((cfg) => (
                      <button
                        key={cfg.slot_key}
                        type="button"
                        onClick={() => setSelectedAuditSlot(cfg.slot_key)}
                        className={`px-3.5 py-1.5 text-xs border transition ${
                          selectedAuditSlot === cfg.slot_key
                            ? 'bg-[#111111] border-[#111111] text-white'
                            : 'bg-[#FAF9F6] border-[#E5E4DF] text-[#55544F] hover:border-[#111111]'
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
                        className={`px-4 py-2 text-xs sm:text-sm flex items-center gap-1.5 border ${
                          auditFilterTab === 'unregistered'
                            ? 'bg-[#FDF4F3] border-[#8A1C1C] text-[#8A1C1C] font-medium'
                            : 'bg-white border-[#DCDAD4] text-[#55544F]'
                        }`}
                      >
                        <UserX className="w-4 h-4" />
                        <span>미신청자 ({unregisteredList.length}명)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setAuditFilterTab('registered')}
                        className={`px-4 py-2 text-xs sm:text-sm flex items-center gap-1.5 border ${
                          auditFilterTab === 'registered'
                            ? 'bg-[#F3F7F4] border-[#1E462E] text-[#1E462E] font-medium'
                            : 'bg-white border-[#DCDAD4] text-[#55544F]'
                        }`}
                      >
                        <UserCheck className="w-4 h-4" />
                        <span>신청완료 ({registeredList.length}명)</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={exportAuditExcel}
                      className="px-3.5 py-2 border border-[#DCDAD4] bg-white hover:border-[#111111] text-[#111111] text-xs flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>현재 목록 Excel 다운로드</span>
                    </button>
                  </div>

                  <div className="max-h-72 overflow-auto border border-[#E5E4DF]">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-[#F5F4F0] text-[#55544F] border-b border-[#E5E4DF] sticky top-0">
                        <tr>
                          <th className="p-2.5">상태</th>
                          <th className="p-2.5">이름</th>
                          <th className="p-2.5">소속 셀군단</th>
                          <th className="p-2.5">소속셀</th>
                          <th className="p-2.5">연락처</th>
                          <th className="p-2.5">선택 메뉴</th>
                          <th className="p-2.5">동반 자녀</th>
                          <th className="p-2.5">비고</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFECE6]">
                        {(auditFilterTab === 'unregistered' ? unregisteredList : registeredList).length ===
                        0 ? (
                          <tr>
                            <td colSpan={8} className="p-6 text-center text-[#767570]">
                              해당 조건의 인원이 없습니다.
                            </td>
                          </tr>
                        ) : (
                          (auditFilterTab === 'unregistered' ? unregisteredList : registeredList).map(
                            (p) => (
                              <tr key={p.user_key} className="hover:bg-[#FAF9F6]">
                                <td className="p-2.5">
                                  {auditFilterTab === 'unregistered' ? (
                                    <span className="px-2 py-0.5 bg-[#FDF4F3] text-[#8A1C1C]">
                                      미신청
                                    </span>
                                  ) : (
                                    <span className="px-2 py-0.5 bg-[#F3F7F4] text-[#1E462E]">
                                      신청됨
                                    </span>
                                  )}
                                </td>
                                <td className="p-2.5 font-medium text-[#111111]">{p.name}</td>
                                <td className="p-2.5">{p.cell_corps}</td>
                                <td className="p-2.5">{p.cell_group}</td>
                                <td className="p-2.5">{p.phone}</td>
                                <td className="p-2.5 font-medium text-[#111111]">
                                  {getChosenMenuForParticipant(p)}
                                </td>
                                <td className="p-2.5">{p.accompanying_children}</td>
                                <td className="p-2.5 text-[#6E6D68]">{p.note}</td>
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
        <section className="bg-white border border-[#E5E4DF]">
          <button
            type="button"
            onClick={() => toggleMenu('general')}
            className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-[#FAF9F6] transition"
          >
            <span className="flex items-center gap-3 font-medium text-[#111111] text-sm sm:text-base">
              <Type className="w-4 h-4 text-[#55544F]" />
              <span>4. 페이지 제목 및 기간 문구 수정</span>
            </span>
            <ChevronDown
              className={`w-4 h-4 text-[#767570] transition-transform ${
                openMenus.general ? 'rotate-180' : ''
              }`}
            />
          </button>

          {openMenus.general && (
            <form onSubmit={saveTitles} className="px-6 pb-6 pt-4 border-t border-[#EFECE6] space-y-3">
              <div>
                <label className="block text-xs text-[#6E6D68] mb-1">상단 일정 문구</label>
                <input
                  type="text"
                  value={settings.badge_text}
                  onChange={(e) => setSettings({ ...settings, badge_text: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-[#DCDAD4] focus:border-[#111111] focus:outline-none text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-[#6E6D68] mb-1">메인 페이지 대제목</label>
                <input
                  type="text"
                  value={settings.main_title}
                  onChange={(e) => setSettings({ ...settings, main_title: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-[#DCDAD4] focus:border-[#111111] focus:outline-none text-sm font-medium"
                />
              </div>
              <div>
                <label className="block text-xs text-[#6E6D68] mb-1">부제목 (설명 문구)</label>
                <input
                  type="text"
                  value={settings.sub_title}
                  onChange={(e) => setSettings({ ...settings, sub_title: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-[#DCDAD4] focus:border-[#111111] focus:outline-none text-sm"
                />
              </div>
              <button
                type="submit"
                className="px-5 py-2 bg-[#111111] hover:bg-[#2B2B2B] text-white text-xs sm:text-sm flex items-center gap-1.5"
              >
                <Save className="w-4 h-4" /> 저장하기
              </button>
            </form>
          )}
        </section>

        {/* 5. ADMIN 비밀번호 변경 */}
        <section className="bg-white border border-[#E5E4DF]">
          <button
            type="button"
            onClick={() => toggleMenu('security')}
            className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-[#FAF9F6] transition"
          >
            <span className="flex items-center gap-3 font-medium text-[#111111] text-sm sm:text-base">
              <KeyRound className="w-4 h-4 text-[#55544F]" />
              <span>5. ADMIN 비밀번호 변경</span>
            </span>
            <ChevronDown
              className={`w-4 h-4 text-[#767570] transition-transform ${
                openMenus.security ? 'rotate-180' : ''
              }`}
            />
          </button>

          {openMenus.security && (
            <form onSubmit={saveAdminPin} className="px-6 pb-6 pt-4 border-t border-[#EFECE6] space-y-3">
              <p className="text-xs text-[#6E6D68]">새 관리자 비밀번호를 4자리 이상으로 입력하세요.</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="password"
                  placeholder="새 비밀번호 입력"
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value)}
                  className="px-3.5 py-2.5 border border-[#DCDAD4] focus:border-[#111111] focus:outline-none text-sm"
                />
                <input
                  type="password"
                  placeholder="새 비밀번호 다시 입력"
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value)}
                  className="px-3.5 py-2.5 border border-[#DCDAD4] focus:border-[#111111] focus:outline-none text-sm"
                />
              </div>
              <button
                type="submit"
                className="px-5 py-2 bg-[#111111] hover:bg-[#2B2B2B] text-white text-xs sm:text-sm flex items-center gap-1.5"
              >
                <Save className="w-4 h-4" /> 비밀번호 변경
              </button>
            </form>
          )}
        </section>

        {/* 6. 길안내 목적지 등록/관리 */}
        <section className="bg-white border border-[#E5E4DF]">
          <button
            type="button"
            onClick={() => toggleMenu('locations')}
            className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-[#FAF9F6] transition"
          >
            <span className="flex items-center gap-3 font-medium text-[#111111] text-sm sm:text-base">
              <Navigation className="w-4 h-4 text-[#55544F]" />
              <span>6. 길안내 목적지 등록/관리</span>
            </span>
            <ChevronDown
              className={`w-4 h-4 text-[#767570] transition-transform ${
                openMenus.locations ? 'rotate-180' : ''
              }`}
            />
          </button>

          {openMenus.locations && (
            <div className="px-6 pb-6 pt-4 border-t border-[#EFECE6]">
              <form
                onSubmit={addLocation}
                className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-4 p-4 bg-[#FAF9F6] border border-[#E5E4DF]"
              >
                <input
                  type="text"
                  placeholder="장소명 (예: 세미나 본관)"
                  value={newLoc.title}
                  onChange={(e) => setNewLoc({ ...newLoc, title: e.target.value })}
                  className="px-3 py-2 border border-[#DCDAD4] text-sm bg-white"
                />
                <input
                  type="text"
                  placeholder="도로명 주소"
                  value={newLoc.address}
                  onChange={(e) => setNewLoc({ ...newLoc, address: e.target.value })}
                  className="px-3 py-2 border border-[#DCDAD4] text-sm bg-white"
                />
                <input
                  type="text"
                  placeholder="위도 (예: 37.6599)"
                  value={newLoc.lat}
                  onChange={(e) => setNewLoc({ ...newLoc, lat: e.target.value })}
                  className="px-3 py-2 border border-[#DCDAD4] text-sm bg-white"
                />
                <input
                  type="text"
                  placeholder="경도 (예: 128.6705)"
                  value={newLoc.lng}
                  onChange={(e) => setNewLoc({ ...newLoc, lng: e.target.value })}
                  className="px-3 py-2 border border-[#DCDAD4] text-sm bg-white"
                />
                <input
                  type="text"
                  placeholder="안내 메모 (선택)"
                  value={newLoc.note}
                  onChange={(e) => setNewLoc({ ...newLoc, note: e.target.value })}
                  className="sm:col-span-2 px-3 py-2 border border-[#DCDAD4] text-sm bg-white"
                />
                <button
                  type="submit"
                  className="sm:col-span-2 py-2 bg-[#111111] hover:bg-[#2B2B2B] text-white text-xs flex items-center justify-center gap-1"
                >
                  <Plus className="w-4 h-4" /> 목적지 추가
                </button>
              </form>

              <div className="space-y-2">
                {locations.map((loc) => (
                  <div
                    key={loc.id}
                    className="flex items-center justify-between p-3 border border-[#E5E4DF] text-sm"
                  >
                    <div>
                      <div className="font-medium text-[#111111]">{loc.title}</div>
                      <div className="text-xs text-[#6E6D68]">
                        {loc.address} ({loc.lat}, {loc.lng})
                      </div>
                    </div>
                    <button
                      onClick={() => deleteLocation(loc.id)}
                      className="p-2 text-[#8A1C1C] hover:bg-[#FDF4F3]"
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
        <section className="bg-white border border-[#E5E4DF]">
          <button
            type="button"
            onClick={() => toggleMenu('schedules')}
            className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-[#FAF9F6] transition"
          >
            <span className="flex items-center gap-3 font-medium text-[#111111] text-sm sm:text-base">
              <Calendar className="w-4 h-4 text-[#55544F]" />
              <span>7. 세미나 일정표 관리</span>
            </span>
            <ChevronDown
              className={`w-4 h-4 text-[#767570] transition-transform ${
                openMenus.schedules ? 'rotate-180' : ''
              }`}
            />
          </button>

          {openMenus.schedules && (
            <div className="px-6 pb-6 pt-4 border-t border-[#EFECE6]">
              <form
                onSubmit={addSchedule}
                className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-4 p-4 bg-[#FAF9F6] border border-[#E5E4DF]"
              >
                <select
                  value={newSched.day_key}
                  onChange={(e) => setNewSched({ ...newSched, day_key: e.target.value })}
                  className="px-3 py-2 border border-[#DCDAD4] text-sm bg-white"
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
                  className="px-3 py-2 border border-[#DCDAD4] text-sm bg-white"
                />
                <input
                  type="text"
                  placeholder="세션 제목"
                  value={newSched.title}
                  onChange={(e) => setNewSched({ ...newSched, title: e.target.value })}
                  className="px-3 py-2 border border-[#DCDAD4] text-sm bg-white"
                />
                <input
                  type="text"
                  placeholder="장소 (예: 대강당)"
                  value={newSched.location}
                  onChange={(e) => setNewSched({ ...newSched, location: e.target.value })}
                  className="px-3 py-2 border border-[#DCDAD4] text-sm bg-white"
                />
                <input
                  type="text"
                  placeholder="발표자/담당"
                  value={newSched.speaker}
                  onChange={(e) => setNewSched({ ...newSched, speaker: e.target.value })}
                  className="px-3 py-2 border border-[#DCDAD4] text-sm bg-white"
                />
                <button
                  type="submit"
                  className="py-2 bg-[#111111] hover:bg-[#2B2B2B] text-white text-xs flex items-center justify-center gap-1"
                >
                  <Plus className="w-4 h-4" /> 일정 추가
                </button>
              </form>

              <div className="space-y-2 max-h-80 overflow-auto border border-[#E5E4DF] p-2">
                {schedules.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between p-3 border-b last:border-b-0 border-[#EFECE6] text-xs sm:text-sm"
                  >
                    <div>
                      <span className="font-medium text-[#111111] mr-2">
                        [2/{s.day_key}] {s.time_range}
                      </span>
                      <span className="text-[#111111]">{s.title}</span>
                      {s.location && <span className="text-[#6E6D68] ml-2">({s.location})</span>}
                    </div>
                    <button
                      onClick={() => deleteSchedule(s.id)}
                      className="p-1.5 text-[#8A1C1C] hover:bg-[#FDF4F3]"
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
