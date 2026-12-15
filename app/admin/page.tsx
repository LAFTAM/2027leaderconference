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
  Edit3,
  Check,
  X,
  Plane,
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

const DATE_TABS = [
  { key: 'ALL', label: '전체 날짜' },
  { key: '2/24', label: '2/24 (수)' },
  { key: '2/25', label: '2/25 (목)' },
  { key: '2/26', label: '2/26 (금)' },
  { key: '2/27', label: '2/27 (토)' },
  { key: 'ETC', label: '기타 일자' },
];

function matchesDateFilter(label: string, dateFilter: string): boolean {
  if (dateFilter === 'ALL') return true;
  if (dateFilter === 'ETC') {
    return !['2/24', '2/25', '2/26', '2/27'].some((d) => label.includes(d));
  }
  return label.includes(dateFilter);
}

export default function AdminPage() {
  const [authed, setAuthed] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [checkingPin, setCheckingPin] = useState(false);

  const [syncStatus, setSyncStatus] = useState<'idle' | 'checking' | 'ok' | 'error'>('idle');
  const [syncMessage, setSyncMessage] = useState<string>('');

  const [settings, setSettings] = useState<SeminarSettings>({
    id: 1,
    badge_text: '2026. 02. 24(수) — 02. 27(토) · JEJU',
    main_title: '2027 리더 컨퍼런스',
    sub_title: '항공편 체크 · 일정표 · 식사 신청 · 길안내',
    admin_pin: '1234',
  });
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');

  const [openMenus, setOpenMenus] = useState({
    flights: true,
    roster: true,
    meals: true,
    registrations: true,
    unregistered: false,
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

  const [mealDateFilter, setMealDateFilter] = useState<string>('ALL');
  const [newMealDay, setNewMealDay] = useState<string>('2/24(수)');
  const [newMealSlotName, setNewMealSlotName] = useState<string>('저녁식사');
  const [newMealOptions, setNewMealOptions] = useState<string[]>(['메뉴 1', '메뉴 2']);
  const [newOptionInputBySlot, setNewOptionInputBySlot] = useState<Record<string, string>>({});

  const [regSearchQuery, setRegSearchQuery] = useState<string>('');
  const [editingRegKey, setEditingRegKey] = useState<string | null>(null);
  const [editRegDraft, setEditRegDraft] = useState<{
    name: string;
    phone_last4: string;
    meals: Record<string, string>;
  }>({ name: '', phone_last4: '', meals: {} });

  const [newRegEntry, setNewRegEntry] = useState<{
    name: string;
    phone_last4: string;
    meals: Record<string, string>;
  }>({ name: '', phone_last4: '', meals: {} });
  const [showAddRegForm, setShowAddRegForm] = useState<boolean>(false);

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

  const downloadSampleExcel = () => {
    const sampleData = [
      {
        이름: '홍길동',
        '소속 셀군단': '1군단',
        소속셀: '1셀 (강서)',
        연락처: '010-1234-5678',
        '서울→제주 항공사': '대한항공',
        '서울→제주 출발·도착': '2/24 08:30 출발 / 09:45 도착 (KE1205)',
        '제주→서울 항공사': '대한항공',
        '제주→서울 출발·도착': '2/27 16:40 출발 / 17:55 도착 (KE1214)',
        '공항 이동': '픽업 필요',
        '동반 자녀': '1명 (아들 7세)',
        비고: '선발대 이동',
      },
      {
        이름: '김영희',
        '소속 셀군단': '2군단',
        소속셀: '2셀 (마곡)',
        연락처: '010-2345-6789',
        '서울→제주 항공사': '진에어',
        '서울→제주 출발·도착': '2/24 09:20 출발 / 10:35 도착 (LJ305)',
        '제주→서울 항공사': '진에어',
        '제주→서울 출발·도착': '2/27 17:20 출발 / 18:35 도착 (LJ318)',
        '공항 이동': '렌터카/자차',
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
      { wch: 16 },
      { wch: 34 },
      { wch: 16 },
      { wch: 34 },
      { wch: 14 },
      { wch: 22 },
      { wch: 24 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, '명단및항공편양식');
    XLSX.writeFile(wb, '제주_리더컨퍼런스_명단및항공편_샘플.xlsx');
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

        const s2jAirline = String(row['서울→제주 항공사'] || row['입도항공사'] || '').trim();
        const s2jSched = String(
          row['서울→제주 출발·도착'] || row['공항도착시간'] || row['입도스케줄'] || ''
        ).trim();
        const j2sAirline = String(row['제주→서울 항공사'] || row['출도항공사'] || '').trim();
        const j2sSched = String(
          row['제주→서울 출발·도착'] || row['공항출발시간'] || row['출도스케줄'] || ''
        ).trim();

        mapped.push({
          user_key: `${name}_${phoneLast4}`,
          name,
          cell_corps: String(row['소속 셀군단'] || row['셀군단'] || '').trim(),
          cell_group: String(row['소속셀'] || row['셀'] || '').trim(),
          phone: rawPhone,
          phone_last4: phoneLast4,
          seoul_to_jeju_airline: s2jAirline,
          seoul_to_jeju_schedule: s2jSched,
          jeju_to_seoul_airline: j2sAirline,
          jeju_to_seoul_schedule: j2sSched,
          airport_transfer: String(row['공항 이동'] || '').trim(),
          airport_arrival: [s2jAirline, s2jSched].filter(Boolean).join(' '),
          airport_departure: [j2sAirline, j2sSched].filter(Boolean).join(' '),
          accompanying_children: String(row['동반 자녀'] || row['동반자녀'] || '').trim(),
          note: String(row['비고'] || '').trim(),
          updated_at: new Date().toISOString(),
        });
      });

      if (mapped.length === 0) {
        alert('유효한 명단 데이터를 찾지 못했습니다. 필수 컬럼명(이름, 연락처)을 확인해주세요.');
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
        alert(`총 ${uniqueList.length}명의 명단 및 항공편 정보가 등록되었습니다.`);
        setParsedExcelRows([]);
        await checkSync(false);
      }
    } catch (err: any) {
      setUploadingRoster(false);
      alert('업로드 중 오류: ' + (err?.message || 'Load failed'));
    }
  };

  const clearAllParticipants = async () => {
    if (!confirm('등록된 전체 명단 및 항공편 데이터를 삭제하시겠습니까?')) return;
    await supabase.from('participants').delete().neq('user_key', '');
    await checkSync(false);
  };

  const addMealSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    const combinedLabel = `${newMealDay.trim()} ${newMealSlotName.trim()}`.trim();
    const validOptions = newMealOptions.map((o) => o.trim()).filter(Boolean);

    if (!combinedLabel || validOptions.length === 0) {
      alert('날짜, 끼니명, 그리고 최소 1개 이상의 드롭다운 메뉴 옵션을 입력해주세요.');
      return;
    }

    const slotKey = `meal_${Date.now()}`;
    const maxOrder = mealConfigs.reduce((max, c) => Math.max(max, c.sort_order), 0);

    const { error } = await supabase.from('meal_configs').insert({
      slot_key: slotKey,
      label: combinedLabel,
      menu: validOptions.join(', '),
      is_locked: false,
      sort_order: maxOrder + 1,
    });

    if (error) {
      alert('메뉴 추가 실패: ' + error.message);
    } else {
      setNewMealOptions(['', '']);
      await checkSync(false);
      alert(`"${combinedLabel}" 식사 항목과 드롭다운 메뉴가 추가되었습니다.`);
    }
  };

  const updateSlotOptions = (slotKey: string, nextOptions: string[]) => {
    const idx = mealConfigs.findIndex((item) => item.slot_key === slotKey);
    if (idx < 0) return;
    const updated = [...mealConfigs];
    updated[idx] = {
      ...updated[idx],
      menu: nextOptions.join(', '),
    };
    setMealConfigs(updated);
  };

  const handleAddOptionToSlot = (slotKey: string) => {
    const raw = (newOptionInputBySlot[slotKey] || '').trim();
    if (!raw) return;
    const cfg = mealConfigs.find((c) => c.slot_key === slotKey);
    if (!cfg) return;
    const currentOpts = parseMenuOptions(cfg.menu);
    updateSlotOptions(slotKey, [...currentOpts, raw]);
    setNewOptionInputBySlot((prev) => ({ ...prev, [slotKey]: '' }));
  };

  const handleEditOptionInSlot = (slotKey: string, optIdx: number, nextText: string) => {
    const cfg = mealConfigs.find((c) => c.slot_key === slotKey);
    if (!cfg) return;
    const currentOpts = parseMenuOptions(cfg.menu);
    currentOpts[optIdx] = nextText;
    updateSlotOptions(slotKey, currentOpts);
  };

  const handleRemoveOptionInSlot = (slotKey: string, optIdx: number) => {
    const cfg = mealConfigs.find((c) => c.slot_key === slotKey);
    if (!cfg) return;
    const currentOpts = parseMenuOptions(cfg.menu);
    const nextOpts = currentOpts.filter((_, i) => i !== optIdx);
    updateSlotOptions(slotKey, nextOpts);
  };

  const updateMealConfig = async (cfg: MealConfig) => {
    const cleanedMenu = parseMenuOptions(cfg.menu).join(', ');
    if (!cleanedMenu) {
      alert('드롭다운 메뉴 항목을 최소 1개 이상 입력해주세요.');
      return;
    }
    try {
      const { error } = await supabase
        .from('meal_configs')
        .update({ label: cfg.label.trim(), menu: cleanedMenu, is_locked: cfg.is_locked })
        .eq('slot_key', cfg.slot_key);
      if (error) alert('저장 오류: ' + error.message);
      else {
        await checkSync(false);
        alert(`"${cfg.label}" 드롭다운 메뉴 설정이 저장되었습니다.`);
      }
    } catch (err: any) {
      alert('저장 실패: ' + (err?.message || 'Load failed'));
    }
  };

  const deleteMealSlot = async (cfg: MealConfig) => {
    if (!confirm(`"${cfg.label}" 식사 항목 전체를 삭제하시겠습니까?`)) return;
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

  const startEditRegistration = (reg: MealRegistration) => {
    const draftMeals: Record<string, string> = {};
    mealConfigs.forEach((cfg) => {
      const opts = parseMenuOptions(cfg.menu);
      draftMeals[cfg.slot_key] = getSelectedMealLabel(reg.meals?.[cfg.slot_key], opts);
    });
    setEditingRegKey(reg.user_key);
    setEditRegDraft({
      name: reg.name,
      phone_last4: reg.phone_last4,
      meals: draftMeals,
    });
  };

  const cancelEditRegistration = () => {
    setEditingRegKey(null);
    setEditRegDraft({ name: '', phone_last4: '', meals: {} });
  };

  const saveEditedRegistration = async (originalUserKey: string) => {
    const cleanName = editRegDraft.name.trim();
    const cleanLast4 = editRegDraft.phone_last4.replace(/\D/g, '').slice(0, 4);

    if (!cleanName || cleanLast4.length !== 4) {
      alert('성함과 휴대폰 뒤 4자리를 정확히 입력해주세요.');
      return;
    }

    const nextUserKey = `${cleanName}_${cleanLast4}`;
    const payload = {
      user_key: nextUserKey,
      name: cleanName,
      phone_last4: cleanLast4,
      meals: editRegDraft.meals,
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase
      .from('meal_registrations')
      .upsert(payload, { onConflict: 'user_key' });

    if (error) {
      alert('수정 저장 실패: ' + error.message);
      return;
    }

    if (originalUserKey !== nextUserKey) {
      await supabase.from('meal_registrations').delete().eq('user_key', originalUserKey);
    }

    setEditingRegKey(null);
    await checkSync(false);
    alert(`${cleanName}님의 신청 내역이 수정되었습니다.`);
  };

  const deleteRegistration = async (reg: MealRegistration) => {
    if (!confirm(`"${reg.name} (${reg.phone_last4})"님의 식사 신청 내역을 삭제하시겠습니까?`)) return;
    const { error } = await supabase.from('meal_registrations').delete().eq('user_key', reg.user_key);
    if (error) alert('삭제 실패: ' + error.message);
    else await checkSync(false);
  };

  const addManualRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newRegEntry.name.trim();
    const cleanLast4 = newRegEntry.phone_last4.replace(/\D/g, '').slice(0, 4);

    if (!cleanName || cleanLast4.length !== 4) {
      alert('성함과 휴대폰 뒤 4자리를 정확히 입력해주세요.');
      return;
    }

    const userKey = `${cleanName}_${cleanLast4}`;
    const payload = {
      user_key: userKey,
      name: cleanName,
      phone_last4: cleanLast4,
      meals: newRegEntry.meals,
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase
      .from('meal_registrations')
      .upsert(payload, { onConflict: 'user_key' });

    if (error) {
      alert('신청자 추가 실패: ' + error.message);
    } else {
      setNewRegEntry({ name: '', phone_last4: '', meals: {} });
      setShowAddRegForm(false);
      await checkSync(false);
      alert(`${cleanName}님의 식사 신청이 등록되었습니다.`);
    }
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
      '서울→제주 항공사': p.seoul_to_jeju_airline || '',
      '서울→제주 출발·도착': p.seoul_to_jeju_schedule || p.airport_arrival || '',
      '제주→서울 항공사': p.jeju_to_seoul_airline || '',
      '제주→서울 출발·도착': p.jeju_to_seoul_schedule || p.airport_departure || '',
      '공항 이동': p.airport_transfer || '',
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
        '서울→제주 항공사': p?.seoul_to_jeju_airline || '',
        '서울→제주 출발·도착': p?.seoul_to_jeju_schedule || p?.airport_arrival || '',
        '제주→서울 항공사': p?.jeju_to_seoul_airline || '',
        '제주→서울 출발·도착': p?.jeju_to_seoul_schedule || p?.airport_departure || '',
        '공항 이동': p?.airport_transfer || '',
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
    XLSX.utils.book_append_sheet(wb, ws, '전체현황');
    XLSX.writeFile(wb, `2027리더컨퍼런스_항공및식사현황_${new Date().toISOString().slice(0, 10)}.xlsx`);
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
            항공편 조회, 명단 관리, 드롭메뉴 설정 및 미신청자 조회는 ADMIN 권한으로만 접근할 수 있습니다.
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

  const filteredMealConfigs = mealConfigs.filter((c) => matchesDateFilter(c.label, mealDateFilter));
  const filteredRegistrations = registrations.filter((r) => {
    if (!regSearchQuery.trim()) return true;
    const q = regSearchQuery.trim().toLowerCase();
    const part = participants.find((p) => p.user_key === r.user_key);
    return (
      r.name.toLowerCase().includes(q) ||
      r.phone_last4.includes(q) ||
      (part?.cell_corps || '').toLowerCase().includes(q) ||
      (part?.cell_group || '').toLowerCase().includes(q)
    );
  });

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

        {/* 1. 참가자 제주도 항공편 스케줄 및 항공사 현황 */}
        <section className="bg-white border border-[#E5E4DF]">
          <button
            type="button"
            onClick={() => toggleMenu('flights')}
            className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-[#FAF9F6] transition"
          >
            <span className="flex items-center gap-3 font-medium text-[#111111] text-sm sm:text-base">
              <Plane className="w-4 h-4 text-[#55544F]" />
              <span>1. 참가자 항공편 스케줄 및 항공사 현황 ({participants.length}명)</span>
            </span>
            <ChevronDown
              className={`w-4 h-4 text-[#767570] transition-transform ${
                openMenus.flights ? 'rotate-180' : ''
              }`}
            />
          </button>

          {openMenus.flights && (
            <div className="px-6 pb-6 pt-4 border-t border-[#EFECE6] space-y-3">
              {participants.length === 0 ? (
                <div className="p-4 bg-[#FAF9F6] border border-[#E5E4DF] text-xs text-[#6E6D68]">
                  참가자가 [항공편 체크 작성] 탭에서 저장하거나 [2. 대량 명단 Excel 업로드]로 등록하면 항공편 목록이 표시됩니다.
                </div>
              ) : (
                <div className="max-h-72 overflow-auto border border-[#E5E4DF]">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-[#F5F4F0] text-[#55544F] border-b border-[#E5E4DF] sticky top-0">
                      <tr>
                        <th className="p-2.5">이름</th>
                        <th className="p-2.5">소속</th>
                        <th className="p-2.5">서울→제주 항공사</th>
                        <th className="p-2.5">서울→제주 스케줄</th>
                        <th className="p-2.5">제주→서울 항공사</th>
                        <th className="p-2.5">제주→서울 스케줄</th>
                        <th className="p-2.5">공항 이동</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFECE6]">
                      {participants.map((p) => (
                        <tr key={p.user_key} className="hover:bg-[#FAF9F6]">
                          <td className="p-2.5 font-medium text-[#111111]">{p.name}</td>
                          <td className="p-2.5">{[p.cell_corps, p.cell_group].filter(Boolean).join(' · ')}</td>
                          <td className="p-2.5 font-medium text-[#111111]">{p.seoul_to_jeju_airline || '-'}</td>
                          <td className="p-2.5">{p.seoul_to_jeju_schedule || p.airport_arrival || '-'}</td>
                          <td className="p-2.5 font-medium text-[#111111]">{p.jeju_to_seoul_airline || '-'}</td>
                          <td className="p-2.5">{p.jeju_to_seoul_schedule || p.airport_departure || '-'}</td>
                          <td className="p-2.5">{p.airport_transfer || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </section>

        {/* 2. 대량 명단 Excel 업로드 */}
        <section className="bg-white border border-[#E5E4DF]">
          <button
            type="button"
            onClick={() => toggleMenu('roster')}
            className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-[#FAF9F6] transition"
          >
            <span className="flex items-center gap-3 font-medium text-[#111111] text-sm sm:text-base">
              <Users className="w-4 h-4 text-[#55544F]" />
              <span>2. 대량 명단 Excel 업로드 (등록 인원: {participants.length}명)</span>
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
                    컬럼 형식: 이름 / 소속 셀군단 / 소속셀 / 연락처 / 서울→제주 항공사 / 서울→제주 출발·도착 / 제주→서울 항공사 / 제주→서울 출발·도착 / 공항 이동 / 동반 자녀 / 비고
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
                          <th className="p-2">서울→제주</th>
                          <th className="p-2">제주→서울</th>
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
                            <td className="p-2">
                              {r.seoul_to_jeju_airline} {r.seoul_to_jeju_schedule}
                            </td>
                            <td className="p-2">
                              {r.jeju_to_seoul_airline} {r.jeju_to_seoul_schedule}
                            </td>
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
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={clearAllParticipants}
                    className="text-xs text-[#8A1C1C] hover:underline"
                  >
                    전체 명단 초기화
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        {/* 3. 날짜별 식사 메뉴 및 드롭메뉴 옵션 설정 */}
        <section className="bg-white border border-[#E5E4DF]">
          <button
            type="button"
            onClick={() => toggleMenu('meals')}
            className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-[#FAF9F6] transition"
          >
            <span className="flex items-center gap-3 font-medium text-[#111111] text-sm sm:text-base">
              <Utensils className="w-4 h-4 text-[#55544F]" />
              <span>3. 식사 메뉴 & 드롭메뉴 항목 설정 (날짜별 즉시 추가·편집·삭제)</span>
            </span>
            <ChevronDown
              className={`w-4 h-4 text-[#767570] transition-transform ${
                openMenus.meals ? 'rotate-180' : ''
              }`}
            />
          </button>

          {openMenus.meals && (
            <div className="px-6 pb-6 pt-4 border-t border-[#EFECE6] space-y-5">
              <div className="flex flex-wrap items-center gap-1.5 border-b border-[#EFECE6] pb-3">
                {DATE_TABS.map((dt) => (
                  <button
                    key={dt.key}
                    type="button"
                    onClick={() => setMealDateFilter(dt.key)}
                    className={`px-3.5 py-1.5 text-xs border transition ${
                      mealDateFilter === dt.key
                        ? 'bg-[#111111] border-[#111111] text-white font-medium'
                        : 'bg-[#FAF9F6] border-[#E5E4DF] text-[#55544F] hover:border-[#111111]'
                    }`}
                  >
                    {dt.label}
                  </button>
                ))}
              </div>

              <form
                onSubmit={addMealSlot}
                className="p-4 bg-[#FAF9F6] border border-[#E5E4DF] space-y-3"
              >
                <div className="text-[11px] font-medium tracking-widecaps text-[#767570] uppercase">
                  NEW MEAL SLOT · 새 식사 일정 및 드롭메뉴 추가
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <select
                    value={newMealDay}
                    onChange={(e) => {
                      setNewMealDay(e.target.value);
                      const prefix = e.target.value.slice(0, 4);
                      if (['2/24', '2/25', '2/26', '2/27'].includes(prefix)) {
                        setMealDateFilter(prefix);
                      }
                    }}
                    className="sm:col-span-3 px-3 py-2 border border-[#DCDAD4] text-sm bg-white focus:border-[#111111] focus:outline-none"
                  >
                    <option value="2/24(수)">2/24(수)</option>
                    <option value="2/25(목)">2/25(목)</option>
                    <option value="2/26(금)">2/26(금)</option>
                    <option value="2/27(토)">2/27(토)</option>
                  </select>
                  <input
                    type="text"
                    placeholder="끼니명 (예: 점심식사, 간식)"
                    value={newMealSlotName}
                    onChange={(e) => setNewMealSlotName(e.target.value)}
                    className="sm:col-span-3 px-3 py-2 border border-[#DCDAD4] text-sm bg-white focus:border-[#111111] focus:outline-none"
                  />
                  <div className="sm:col-span-4 flex flex-wrap gap-1.5 items-center">
                    {newMealOptions.map((opt, idx) => (
                      <div key={idx} className="flex items-center border border-[#DCDAD4] bg-white">
                        <input
                          type="text"
                          placeholder={`메뉴 ${idx + 1}`}
                          value={opt}
                          onChange={(e) => {
                            const copy = [...newMealOptions];
                            copy[idx] = e.target.value;
                            setNewMealOptions(copy);
                          }}
                          className="w-24 sm:w-28 px-2.5 py-1.5 text-xs focus:outline-none"
                        />
                        {newMealOptions.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setNewMealOptions(newMealOptions.filter((_, i) => i !== idx))
                            }
                            className="px-1.5 text-[#8A1C1C] hover:bg-[#FDF4F3]"
                            title="항목 제거"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => setNewMealOptions([...newMealOptions, ''])}
                      className="px-2.5 py-1.5 border border-[#DCDAD4] bg-white hover:border-[#111111] text-xs text-[#111111] flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" /> 옵션
                    </button>
                  </div>
                  <button
                    type="submit"
                    className="sm:col-span-2 py-2 px-3 bg-[#111111] hover:bg-[#2B2B2B] text-white text-xs sm:text-sm flex items-center justify-center gap-1"
                  >
                    <Plus className="w-4 h-4" />
                    <span>끼니 추가</span>
                  </button>
                </div>
              </form>

              <div className="space-y-4">
                {filteredMealConfigs.length === 0 ? (
                  <div className="p-6 text-center text-xs text-[#767570] border border-[#E5E4DF] bg-[#FAF9F6]">
                    선택한 날짜에 등록된 식사 메뉴가 없습니다.
                  </div>
                ) : (
                  filteredMealConfigs.map((cfg) => {
                    const realIdx = mealConfigs.findIndex((item) => item.slot_key === cfg.slot_key);
                    const { total, countsByOption } = getMealBreakdown(cfg);
                    const currentOptions = parseMenuOptions(cfg.menu);
                    const pendingOptionText = newOptionInputBySlot[cfg.slot_key] || '';

                    return (
                      <div
                        key={cfg.slot_key}
                        className="p-4 sm:p-5 bg-white border border-[#E5E4DF] space-y-3.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EFECE6]">
                          <input
                            type="text"
                            value={cfg.label}
                            onChange={(e) => {
                              if (realIdx < 0) return;
                              const updated = [...mealConfigs];
                              updated[realIdx] = { ...cfg, label: e.target.value };
                              setMealConfigs(updated);
                            }}
                            className="font-medium text-sm text-[#111111] px-3 py-1.5 border border-[#DCDAD4] bg-[#FAF9F6] focus:border-[#111111] focus:bg-white focus:outline-none"
                          />
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="px-3 py-1 bg-[#111111] text-white text-xs">
                              총 {total}명 신청
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                if (realIdx < 0) return;
                                const updated = [...mealConfigs];
                                updated[realIdx] = { ...cfg, is_locked: !cfg.is_locked };
                                setMealConfigs(updated);
                              }}
                              className={`px-3 py-1 text-xs flex items-center gap-1 border ${
                                cfg.is_locked
                                  ? 'bg-[#FDF4F3] text-[#8A1C1C] border-[#F2C7C4]'
                                  : 'bg-white text-[#3D3C38] border-[#DCDAD4]'
                              }`}
                            >
                              {cfg.is_locked ? (
                                <Lock className="w-3 h-3" />
                              ) : (
                                <Unlock className="w-3 h-3" />
                              )}
                              {cfg.is_locked ? '마감됨' : '신청가능'}
                            </button>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <div className="text-[11px] font-medium text-[#767570]">
                            드롭메뉴 선택지 편집 (각 항목을 직접 수정·삭제하거나 새 메뉴를 추가하세요)
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                            {currentOptions.map((opt, optIdx) => (
                              <div
                                key={optIdx}
                                className="flex items-center border border-[#DCDAD4] bg-[#FAF9F6] focus-within:border-[#111111] focus-within:bg-white"
                              >
                                <span className="px-2.5 text-[11px] text-[#767570] tabular-nums">
                                  {optIdx + 1}
                                </span>
                                <input
                                  type="text"
                                  value={opt}
                                  onChange={(e) =>
                                    handleEditOptionInSlot(cfg.slot_key, optIdx, e.target.value)
                                  }
                                  className="flex-1 py-2 pr-2 bg-transparent text-xs sm:text-sm text-[#111111] focus:outline-none"
                                />
                                <span className="px-2 text-[11px] text-[#55544F] tabular-nums">
                                  {countsByOption[opt] ?? 0}명
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveOptionInSlot(cfg.slot_key, optIdx)}
                                  title="이 메뉴 항목 삭제"
                                  className="p-2 text-[#8A1C1C] hover:bg-[#FDF4F3] border-l border-[#E5E4DF]"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ))}

                            <div className="flex items-center border border-dashed border-[#8E8D87] bg-white">
                              <input
                                type="text"
                                placeholder="새 메뉴 추가 입력..."
                                value={pendingOptionText}
                                onChange={(e) =>
                                  setNewOptionInputBySlot((prev) => ({
                                    ...prev,
                                    [cfg.slot_key]: e.target.value,
                                  }))
                                }
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleAddOptionToSlot(cfg.slot_key);
                                  }
                                }}
                                className="flex-1 px-3 py-2 text-xs sm:text-sm focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => handleAddOptionToSlot(cfg.slot_key)}
                                className="px-3 py-2 bg-[#111111] text-white text-xs flex items-center gap-1 hover:bg-[#2B2B2B]"
                              >
                                <Plus className="w-3.5 h-3.5" /> 추가
                              </button>
                            </div>
                          </div>
                        </div>

                        <div className="pt-2.5 border-t border-[#EFECE6] flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-2 text-xs text-[#55544F]">
                            <span>드롭메뉴 미리보기:</span>
                            <div className="relative">
                              <select className="appearance-none pl-3 pr-8 py-1.5 border border-[#DCDAD4] bg-[#FAF9F6] text-xs text-[#111111]">
                                <option>미신청 (식사 안 함)</option>
                                {currentOptions.map((o, i) => (
                                  <option key={i}>{o}</option>
                                ))}
                              </select>
                              <ChevronDown className="w-3.5 h-3.5 text-[#767570] pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" />
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => updateMealConfig(cfg)}
                              className="px-4 py-2 bg-[#111111] hover:bg-[#2B2B2B] text-white text-xs flex items-center gap-1.5"
                            >
                              <Save className="w-3.5 h-3.5" /> 변경사항 저장
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteMealSlot(cfg)}
                              title="이 식사 항목 전체 삭제"
                              className="px-3 py-2 text-xs text-[#8A1C1C] border border-[#F2C7C4] bg-[#FDF4F3] hover:bg-[#FCE8E6] flex items-center gap-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" /> 끼니 삭제
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </section>

        {/* 4. 신청자 리스트 편집 및 수정 */}
        <section className="bg-white border border-[#E5E4DF]">
          <button
            type="button"
            onClick={() => toggleMenu('registrations')}
            className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-[#FAF9F6] transition"
          >
            <span className="flex items-center gap-3 font-medium text-[#111111] text-sm sm:text-base">
              <Edit3 className="w-4 h-4 text-[#55544F]" />
              <span>4. 신청자 리스트 편집 및 수정 (식사 신청 {registrations.length}건)</span>
            </span>
            <ChevronDown
              className={`w-4 h-4 text-[#767570] transition-transform ${
                openMenus.registrations ? 'rotate-180' : ''
              }`}
            />
          </button>

          {openMenus.registrations && (
            <div className="px-6 pb-6 pt-4 border-t border-[#EFECE6] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <input
                  type="text"
                  placeholder="이름, 뒤 4자리, 셀군단/소속셀 검색..."
                  value={regSearchQuery}
                  onChange={(e) => setRegSearchQuery(e.target.value)}
                  className="w-full sm:w-72 px-3.5 py-2 border border-[#DCDAD4] text-xs sm:text-sm bg-white focus:border-[#111111] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowAddRegForm(!showAddRegForm)}
                  className="px-4 py-2 bg-[#111111] hover:bg-[#2B2B2B] text-white text-xs flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>신청자 직접 추가</span>
                </button>
              </div>

              {showAddRegForm && (
                <form
                  onSubmit={addManualRegistration}
                  className="p-4 bg-[#FAF9F6] border border-[#111111] space-y-3"
                >
                  <div className="text-xs font-medium text-[#111111]">신규 식사 신청 직접 등록</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="성함"
                      value={newRegEntry.name}
                      onChange={(e) => setNewRegEntry({ ...newRegEntry, name: e.target.value })}
                      className="px-3 py-2 border border-[#DCDAD4] text-sm bg-white"
                    />
                    <input
                      type="text"
                      maxLength={4}
                      placeholder="휴대폰 뒤 4자리"
                      value={newRegEntry.phone_last4}
                      onChange={(e) =>
                        setNewRegEntry({
                          ...newRegEntry,
                          phone_last4: e.target.value.replace(/\D/g, ''),
                        })
                      }
                      className="px-3 py-2 border border-[#DCDAD4] text-sm bg-white"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                    {mealConfigs.map((cfg) => {
                      const opts = parseMenuOptions(cfg.menu);
                      return (
                        <div key={cfg.slot_key} className="bg-white p-2.5 border border-[#E5E4DF]">
                          <div className="text-[11px] text-[#55544F] mb-1 font-medium">{cfg.label}</div>
                          <select
                            value={newRegEntry.meals[cfg.slot_key] || ''}
                            onChange={(e) =>
                              setNewRegEntry({
                                ...newRegEntry,
                                meals: { ...newRegEntry.meals, [cfg.slot_key]: e.target.value },
                              })
                            }
                            className="w-full px-2 py-1.5 border border-[#DCDAD4] text-xs bg-white"
                          >
                            <option value="">미신청</option>
                            {opts.map((o, idx) => (
                              <option key={idx} value={o}>
                                {o}
                              </option>
                            ))}
                          </select>
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddRegForm(false)}
                      className="px-3.5 py-1.5 border border-[#DCDAD4] bg-white text-xs"
                    >
                      취소
                    </button>
                    <button type="submit" className="px-4 py-1.5 bg-[#111111] text-white text-xs">
                      등록 저장
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-2.5 max-h-[520px] overflow-y-auto">
                {filteredRegistrations.length === 0 ? (
                  <div className="p-6 text-center text-xs text-[#767570] border border-[#E5E4DF] bg-[#FAF9F6]">
                    표시할 신청자 내역이 없습니다.
                  </div>
                ) : (
                  filteredRegistrations.map((reg) => {
                    const isEditing = editingRegKey === reg.user_key;
                    const part = participants.find((p) => p.user_key === reg.user_key);

                    return (
                      <div
                        key={reg.user_key}
                        className="p-4 border border-[#E5E4DF] bg-white space-y-3"
                      >
                        {!isEditing ? (
                          <>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <span className="font-medium text-sm text-[#111111]">
                                  {reg.name}
                                </span>
                                <span className="text-xs text-[#767570] ml-2 tabular-nums">
                                  ({reg.phone_last4})
                                </span>
                                {(part?.cell_corps || part?.cell_group) && (
                                  <span className="text-xs text-[#55544F] ml-2 bg-[#F5F4F0] px-2 py-0.5">
                                    {[part?.cell_corps, part?.cell_group].filter(Boolean).join(' · ')}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => startEditRegistration(reg)}
                                  className="px-3 py-1.5 border border-[#DCDAD4] bg-[#FAF9F6] hover:border-[#111111] text-[#111111] text-xs flex items-center gap-1"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                  <span>편집</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteRegistration(reg)}
                                  className="px-3 py-1.5 border border-[#F2C7C4] bg-[#FDF4F3] hover:bg-[#FCE8E6] text-[#8A1C1C] text-xs flex items-center gap-1"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>삭제</span>
                                </button>
                              </div>
                            </div>

                            <div className="flex flex-wrap gap-1.5">
                              {mealConfigs.map((cfg) => {
                                const opts = parseMenuOptions(cfg.menu);
                                const chosen = getSelectedMealLabel(reg.meals?.[cfg.slot_key], opts);
                                return (
                                  <span
                                    key={cfg.slot_key}
                                    className={`px-2.5 py-1 text-xs border ${
                                      chosen
                                        ? 'bg-[#F3F7F4] border-[#C8DEC9] text-[#1E462E]'
                                        : 'bg-[#FAF9F6] border-[#EFECE6] text-[#8E8D87]'
                                    }`}
                                  >
                                    {cfg.label}: <strong>{chosen || '미신청'}</strong>
                                  </span>
                                );
                              })}
                            </div>
                          </>
                        ) : (
                          <div className="space-y-3 bg-[#FAF9F6] p-3 border border-[#111111]">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <input
                                type="text"
                                value={editRegDraft.name}
                                onChange={(e) =>
                                  setEditRegDraft({ ...editRegDraft, name: e.target.value })
                                }
                                placeholder="성함"
                                className="px-3 py-1.5 border border-[#DCDAD4] text-xs sm:text-sm bg-white"
                              />
                              <input
                                type="text"
                                maxLength={4}
                                value={editRegDraft.phone_last4}
                                onChange={(e) =>
                                  setEditRegDraft({
                                    ...editRegDraft,
                                    phone_last4: e.target.value.replace(/\D/g, ''),
                                  })
                                }
                                placeholder="휴대폰 뒤 4자리"
                                className="px-3 py-1.5 border border-[#DCDAD4] text-xs sm:text-sm bg-white"
                              />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                              {mealConfigs.map((cfg) => {
                                const opts = parseMenuOptions(cfg.menu);
                                const curVal = editRegDraft.meals[cfg.slot_key] || '';
                                const displayOpts =
                                  curVal && !opts.includes(curVal) ? [curVal, ...opts] : opts;
                                return (
                                  <div
                                    key={cfg.slot_key}
                                    className="bg-white p-2 border border-[#E5E4DF]"
                                  >
                                    <div className="text-[11px] text-[#55544F] mb-1 font-medium">
                                      {cfg.label}
                                    </div>
                                    <select
                                      value={curVal}
                                      onChange={(e) =>
                                        setEditRegDraft({
                                          ...editRegDraft,
                                          meals: {
                                            ...editRegDraft.meals,
                                            [cfg.slot_key]: e.target.value,
                                          },
                                        })
                                      }
                                      className="w-full px-2 py-1.5 border border-[#DCDAD4] text-xs bg-white"
                                    >
                                      <option value="">미신청</option>
                                      {displayOpts.map((o, idx) => (
                                        <option key={idx} value={o}>
                                          {o}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                );
                              })}
                            </div>

                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={cancelEditRegistration}
                                className="px-3 py-1.5 border border-[#DCDAD4] bg-white text-xs flex items-center gap-1"
                              >
                                <X className="w-3.5 h-3.5" /> 취소
                              </button>
                              <button
                                type="button"
                                onClick={() => saveEditedRegistration(reg.user_key)}
                                className="px-4 py-1.5 bg-[#111111] text-white text-xs flex items-center gap-1"
                              >
                                <Check className="w-3.5 h-3.5" /> 수정 저장
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </section>

        {/* 5. 식사 미신청자 / 신청자 확인 (ADMIN 전용) */}
        <section className="bg-white border border-[#E5E4DF]">
          <button
            type="button"
            onClick={() => toggleMenu('unregistered')}
            className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-[#FAF9F6] transition"
          >
            <span className="flex items-center gap-3 font-medium text-[#111111] text-sm sm:text-base">
              <UserX className="w-4 h-4 text-[#55544F]" />
              <span>5. 식사 미신청자 · 신청자 확인 (ADMIN 전용)</span>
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
                  먼저 <strong>[2. 대량 명단 Excel 업로드]</strong>에서 전체 참가자 명단을 등록하면 미신청자를 확인할 수 있습니다.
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

        {/* 6. 페이지 제목 및 기간 문구 수정 */}
        <section className="bg-white border border-[#E5E4DF]">
          <button
            type="button"
            onClick={() => toggleMenu('general')}
            className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-[#FAF9F6] transition"
          >
            <span className="flex items-center gap-3 font-medium text-[#111111] text-sm sm:text-base">
              <Type className="w-4 h-4 text-[#55544F]" />
              <span>6. 페이지 제목 및 기간 문구 수정</span>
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

        {/* 7. ADMIN 비밀번호 변경 */}
        <section className="bg-white border border-[#E5E4DF]">
          <button
            type="button"
            onClick={() => toggleMenu('security')}
            className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-[#FAF9F6] transition"
          >
            <span className="flex items-center gap-3 font-medium text-[#111111] text-sm sm:text-base">
              <KeyRound className="w-4 h-4 text-[#55544F]" />
              <span>7. ADMIN 비밀번호 변경</span>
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

        {/* 8. 길안내 목적지 등록/관리 */}
        <section className="bg-white border border-[#E5E4DF]">
          <button
            type="button"
            onClick={() => toggleMenu('locations')}
            className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-[#FAF9F6] transition"
          >
            <span className="flex items-center gap-3 font-medium text-[#111111] text-sm sm:text-base">
              <Navigation className="w-4 h-4 text-[#55544F]" />
              <span>8. 길안내 목적지 등록/관리</span>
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
                  placeholder="장소명 (예: 제주 세미나 본관)"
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
                  placeholder="위도 (예: 33.4507)"
                  value={newLoc.lat}
                  onChange={(e) => setNewLoc({ ...newLoc, lat: e.target.value })}
                  className="px-3 py-2 border border-[#DCDAD4] text-sm bg-white"
                />
                <input
                  type="text"
                  placeholder="경도 (예: 126.5706)"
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

        {/* 9. 세미나 일정표 관리 */}
        <section className="bg-white border border-[#E5E4DF]">
          <button
            type="button"
            onClick={() => toggleMenu('schedules')}
            className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-[#FAF9F6] transition"
          >
            <span className="flex items-center gap-3 font-medium text-[#111111] text-sm sm:text-base">
              <Calendar className="w-4 h-4 text-[#55544F]" />
              <span>9. 세미나 일정표 관리</span>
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
