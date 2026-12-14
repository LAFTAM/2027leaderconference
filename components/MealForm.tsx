'use client';

import React, { useState } from 'react';
import { Lock, Search, ChevronDown } from 'lucide-react';
import { supabase, MealConfig, parseMenuOptions, getSelectedMealLabel } from '@/lib/supabase';

export default function MealForm({ mealConfigs }: { mealConfigs: MealConfig[] }) {
  const [name, setName] = useState('');
  const [phoneLast4, setPhoneLast4] = useState('');
  const [isLoaded, setIsLoaded] = useState(false);
  const [participantInfo, setParticipantInfo] = useState<{ cell_group?: string; note?: string } | null>(null);

  // 각 끼니별 선택된 메뉴명 저장 ('' = 미신청 / 먹지 않음)
  const [meals, setMeals] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const getUserKey = () => `${name.trim()}_${phoneLast4.trim()}`;

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || phoneLast4.trim().length !== 4) {
      setStatusMsg({ type: 'err', text: '성함과 휴대폰 번호 뒤 4자리를 정확히 입력해주세요.' });
      return;
    }

    setLoading(true);
    setStatusMsg(null);
    setParticipantInfo(null);
    const userKey = getUserKey();

    try {
      const [regRes, partRes] = await Promise.all([
        supabase.from('meal_registrations').select('*').eq('user_key', userKey).maybeSingle(),
        supabase.from('participants').select('cell_group, note').eq('user_key', userKey).maybeSingle(),
      ]);

      setLoading(false);

      if (regRes.error) {
        setStatusMsg({ type: 'err', text: '조회 중 오류가 발생했습니다: ' + regRes.error.message });
        return;
      }

      if (partRes.data) {
        setParticipantInfo(partRes.data);
      }

      const normalizedMeals: Record<string, string> = {};
      mealConfigs.forEach((cfg) => {
        const options = parseMenuOptions(cfg.menu);
        const rawVal = regRes.data?.meals?.[cfg.slot_key];
        normalizedMeals[cfg.slot_key] = getSelectedMealLabel(rawVal, options);
      });

      setMeals(normalizedMeals);

      if (regRes.data && regRes.data.meals) {
        setStatusMsg({
          type: 'ok',
          text: `${name.trim()}님의 식사 신청 내역을 불러왔습니다. 각 끼니별 드롭메뉴에서 원하시는 메뉴를 선택하세요.`,
        });
      } else {
        setStatusMsg({
          type: 'ok',
          text: `${name.trim()}님${partRes.data?.cell_group ? ` (${partRes.data.cell_group})` : ''} — 각 끼니별 드롭메뉴에서 메뉴를 선택 후 저장하세요.`,
        });
      }
      setIsLoaded(true);
    } catch (err: any) {
      setLoading(false);
      setStatusMsg({ type: 'err', text: '서버 연결에 실패했습니다: ' + (err?.message || 'Load failed') });
    }
  };

  const handleSelectMenu = (slotKey: string, value: string, isLocked: boolean) => {
    if (isLocked) return;
    setMeals((prev) => ({ ...prev, [slotKey]: value }));
  };

  const handleSave = async () => {
    if (!isLoaded) return;
    setSaving(true);
    setStatusMsg(null);

    const payload = {
      user_key: getUserKey(),
      name: name.trim(),
      phone_last4: phoneLast4.trim(),
      meals,
      updated_at: new Date().toISOString(),
    };

    try {
      const { error } = await supabase
        .from('meal_registrations')
        .upsert(payload, { onConflict: 'user_key' });

      setSaving(false);

      if (error) {
        setStatusMsg({ type: 'err', text: '저장에 실패했습니다: ' + error.message });
      } else {
        setStatusMsg({ type: 'ok', text: '끼니별 메뉴 선택 내역이 실시간으로 저장되었습니다.' });
      }
    } catch (err: any) {
      setSaving(false);
      setStatusMsg({ type: 'err', text: '저장 중 네트워크 오류: ' + (err?.message || 'Load failed') });
    }
  };

  const sortedConfigs = [...mealConfigs].sort((a, b) => a.sort_order - b.sort_order);

  return (
    <div>
      {/* Google Search Bar 스타일 본인 조회 폼 */}
      <form onSubmit={handleLookup} className="mb-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center bg-white border border-[#DFE1E5] hover:shadow-google focus-within:shadow-google rounded-2xl sm:rounded-full px-4 py-1.5 transition">
          <div className="flex items-center flex-1 py-1.5 sm:py-0">
            <Search className="w-4 h-4 text-[#9AA0A6] mr-3 shrink-0" />
            <input
              type="text"
              placeholder="성함 입력 (예: 홍길동)"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setIsLoaded(false);
              }}
              className="w-full text-sm text-[#202124] placeholder-[#80868B] bg-transparent focus:outline-none"
            />
          </div>
          <div className="hidden sm:block w-px h-5 bg-[#DADCE0] mx-3" />
          <div className="flex items-center justify-between gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#F1F3F4]">
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              placeholder="휴대폰 뒤 4자리"
              value={phoneLast4}
              onChange={(e) => {
                setPhoneLast4(e.target.value.replace(/\D/g, ''));
                setIsLoaded(false);
              }}
              className="w-32 text-sm text-[#202124] placeholder-[#80868B] bg-transparent focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-1.5 rounded-full bg-[#1A73E8] hover:bg-[#1557B0] text-white text-xs sm:text-sm font-medium transition shrink-0"
            >
              {loading ? '조회중...' : '조회'}
            </button>
          </div>
        </div>
      </form>

      {participantInfo && (participantInfo.cell_group || participantInfo.note) && (
        <div className="mb-3 px-4 py-2 rounded-xl bg-[#F8F9FA] border border-[#DADCE0] text-xs text-[#3C4043] flex flex-wrap gap-3">
          {participantInfo.cell_group && <span>소속셀: <strong>{participantInfo.cell_group}</strong></span>}
          {participantInfo.note && <span>비고: <strong>{participantInfo.note}</strong></span>}
        </div>
      )}

      {statusMsg && (
        <div
          className={`px-4 py-2.5 rounded-xl text-xs font-medium mb-4 border ${
            statusMsg.type === 'ok'
              ? 'bg-[#E6F4EA] text-[#137333] border-[#CEEAD6]'
              : 'bg-[#FCE8E6] text-[#C5221F] border-[#FAD2CF]'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {/* 각 끼니별 드롭다운 메뉴 선택 리스트 */}
      <div className={`space-y-2.5 ${!isLoaded ? 'opacity-65 pointer-events-none' : ''}`}>
        {sortedConfigs.map((cfg) => {
          const options = parseMenuOptions(cfg.menu);
          const selectedValue = meals[cfg.slot_key] || '';
          const isSelected = Boolean(selectedValue);

          // 만약 기존에 선택했던 메뉴가 관리자에 의해 수정되었더라도 선택값이 유실되지 않도록 옵션에 포함
          const displayOptions =
            selectedValue && !options.includes(selectedValue)
              ? [selectedValue, ...options]
              : options;

          return (
            <div
              key={cfg.slot_key}
              className={`p-4 rounded-xl border transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                cfg.is_locked
                  ? 'bg-[#F8F9FA] border-[#DADCE0]'
                  : isSelected
                  ? 'bg-[#E8F0FE]/50 border-[#1A73E8]'
                  : 'bg-white border-[#DADCE0] hover:bg-[#F8F9FA]'
              }`}
            >
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-sm text-[#202124]">{cfg.label}</span>
                  {cfg.is_locked ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#F1F3F4] text-[#5F6368]">
                      <Lock className="w-3 h-3" /> 마감
                    </span>
                  ) : isSelected ? (
                    <span className="inline-flex items-center text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#E8F0FE] text-[#1967D2]">
                      신청됨
                    </span>
                  ) : (
                    <span className="inline-flex items-center text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#F1F3F4] text-[#70757A]">
                      미신청
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#5F6368] mt-1">
                  선택 가능 메뉴: {options.join(' / ')}
                </p>
              </div>

              {/* 드롭다운 Select 박스 */}
              <div className="relative w-full sm:w-56 shrink-0">
                <select
                  disabled={cfg.is_locked || !isLoaded}
                  value={selectedValue}
                  onChange={(e) => handleSelectMenu(cfg.slot_key, e.target.value, cfg.is_locked)}
                  className={`w-full appearance-none pl-3.5 pr-9 py-2.5 rounded-xl border text-xs sm:text-sm font-medium focus:outline-none transition cursor-pointer ${
                    cfg.is_locked
                      ? 'bg-[#F1F3F4] border-[#DADCE0] text-[#80868B] cursor-not-allowed'
                      : isSelected
                      ? 'bg-white border-[#1A73E8] text-[#1967D2] shadow-sm'
                      : 'bg-white border-[#DADCE0] text-[#3C4043] hover:border-[#80868B]'
                  }`}
                >
                  <option value="">미신청 (식사 안 함)</option>
                  {displayOptions.map((opt, i) => (
                    <option key={i} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-[#5F6368] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
              </div>
            </div>
          );
        })}
      </div>

      {isLoaded && (
        <div className="mt-5 flex justify-center gap-3">
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-6 py-2.5 rounded-md bg-[#1A73E8] hover:bg-[#1557B0] text-white font-medium text-sm shadow-sm transition"
          >
            {saving ? '저장 중...' : '식사 신청 저장'}
          </button>
          <button
            type="button"
            onClick={() => setMeals({})}
            className="px-4 py-2.5 rounded-md bg-[#F8F9FA] hover:bg-[#F1F3F4] border border-[#F8F9FA] hover:border-[#DADCE0] text-[#3C4043] font-medium text-sm transition"
          >
            전체 미신청 초기화
          </button>
        </div>
      )}
    </div>
  );
}
