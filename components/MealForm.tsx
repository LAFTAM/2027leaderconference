'use client';

import React, { useState } from 'react';
import { Lock, ChevronDown, UserCheck } from 'lucide-react';
import { supabase, MealConfig, parseMenuOptions, getSelectedMealLabel } from '@/lib/supabase';

interface ParticipantMeta {
  cell_corps?: string;
  cell_group?: string;
  accompanying_children?: string;
  note?: string;
}

export default function MealForm({ mealConfigs }: { mealConfigs: MealConfig[] }) {
  const [name, setName] = useState('');
  const [phoneLast4, setPhoneLast4] = useState('');
  const [isLoaded, setIsLoaded] = useState(false);
  const [participantInfo, setParticipantInfo] = useState<ParticipantMeta | null>(null);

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
        supabase
          .from('participants')
          .select('cell_corps, cell_group, accompanying_children, note')
          .eq('user_key', userKey)
          .maybeSingle(),
      ]);

      setLoading(false);

      if (regRes.error) {
        setStatusMsg({ type: 'err', text: '본인확인 중 오류가 발생했습니다: ' + regRes.error.message });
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

      const affiliationText = [partRes.data?.cell_corps, partRes.data?.cell_group]
        .filter(Boolean)
        .join(' · ');

      if (regRes.data && regRes.data.meals) {
        setStatusMsg({
          type: 'ok',
          text: `${name.trim()}님${affiliationText ? ` (${affiliationText})` : ''} 본인확인 완료 — 기존 신청 내역을 불러왔습니다.`,
        });
      } else {
        setStatusMsg({
          type: 'ok',
          text: `${name.trim()}님${affiliationText ? ` (${affiliationText})` : ''} 본인확인 완료 — 각 끼니별 메뉴를 선택 후 저장하세요.`,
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
        setStatusMsg({ type: 'ok', text: '끼니별 메뉴 신청 내역이 저장되었습니다.' });
      }
    } catch (err: any) {
      setSaving(false);
      setStatusMsg({ type: 'err', text: '저장 중 네트워크 오류: ' + (err?.message || 'Load failed') });
    }
  };

  const sortedConfigs = [...mealConfigs].sort((a, b) => a.sort_order - b.sort_order);

  return (
    <div className="space-y-5">
      <form onSubmit={handleLookup} className="bg-[#FAF9F6] border border-[#E5E4DF] p-4 sm:p-5">
        <div className="text-[11px] font-medium tracking-widecaps text-[#767570] uppercase mb-3">
          MEMBER VERIFICATION · 본인확인
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <input
            type="text"
            placeholder="성함 입력 (예: 홍길동)"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setIsLoaded(false);
            }}
            className="sm:col-span-5 px-3.5 py-2.5 bg-white border border-[#DCDAD4] focus:border-[#111111] focus:outline-none text-sm text-[#111111] placeholder-[#8E8D87]"
          />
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
            className="sm:col-span-4 px-3.5 py-2.5 bg-white border border-[#DCDAD4] focus:border-[#111111] focus:outline-none text-sm text-[#111111] placeholder-[#8E8D87] tabular-nums"
          />
          <button
            type="submit"
            disabled={loading}
            className="sm:col-span-3 py-2.5 px-4 bg-[#111111] hover:bg-[#2B2B2B] text-white text-xs sm:text-sm font-normal tracking-wide flex items-center justify-center gap-1.5 transition"
          >
            <UserCheck className="w-4 h-4" />
            <span>{loading ? '확인중...' : '본인확인'}</span>
          </button>
        </div>
      </form>

      {participantInfo &&
        (participantInfo.cell_corps ||
          participantInfo.cell_group ||
          participantInfo.accompanying_children ||
          participantInfo.note) && (
          <div className="px-4 py-2.5 bg-[#F5F4F0] border border-[#E5E4DF] text-xs text-[#3D3C38] flex flex-wrap gap-4">
            {participantInfo.cell_corps && (
              <span>
                소속 셀군단: <strong className="font-medium">{participantInfo.cell_corps}</strong>
              </span>
            )}
            {participantInfo.cell_group && (
              <span>
                소속셀: <strong className="font-medium">{participantInfo.cell_group}</strong>
              </span>
            )}
            {participantInfo.accompanying_children && (
              <span>
                동반 자녀: <strong className="font-medium">{participantInfo.accompanying_children}</strong>
              </span>
            )}
            {participantInfo.note && (
              <span>
                비고: <strong className="font-medium">{participantInfo.note}</strong>
              </span>
            )}
          </div>
        )}

      {statusMsg && (
        <div
          className={`px-4 py-3 text-xs font-normal border ${
            statusMsg.type === 'ok'
              ? 'bg-[#F3F7F4] text-[#1E462E] border-[#C8DEC9]'
              : 'bg-[#FDF4F3] text-[#8A1C1C] border-[#F2C7C4]'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      <div className={`space-y-2.5 ${!isLoaded ? 'opacity-60 pointer-events-none' : ''}`}>
        {sortedConfigs.map((cfg) => {
          const options = parseMenuOptions(cfg.menu);
          const selectedValue = meals[cfg.slot_key] || '';
          const isSelected = Boolean(selectedValue);

          const displayOptions =
            selectedValue && !options.includes(selectedValue)
              ? [selectedValue, ...options]
              : options;

          return (
            <div
              key={cfg.slot_key}
              className={`p-4 sm:p-5 border transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                cfg.is_locked
                  ? 'bg-[#F5F4F0] border-[#E5E4DF]'
                  : isSelected
                  ? 'bg-[#FAF9F6] border-[#111111]'
                  : 'bg-white border-[#E5E4DF] hover:border-[#B8B6B0]'
              }`}
            >
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-sm text-[#111111]">{cfg.label}</span>
                  {cfg.is_locked ? (
                    <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 bg-[#E5E4DF] text-[#55544F]">
                      <Lock className="w-3 h-3" /> 마감
                    </span>
                  ) : isSelected ? (
                    <span className="inline-flex items-center text-[11px] px-2 py-0.5 bg-[#111111] text-white">
                      선택완료
                    </span>
                  ) : (
                    <span className="inline-flex items-center text-[11px] px-2 py-0.5 bg-[#F5F4F0] text-[#767570]">
                      미선택
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#6E6D68] mt-1">
                  메뉴 옵션: {options.join(' · ')}
                </p>
              </div>

              <div className="relative w-full sm:w-60 shrink-0">
                <select
                  disabled={cfg.is_locked || !isLoaded}
                  value={selectedValue}
                  onChange={(e) => handleSelectMenu(cfg.slot_key, e.target.value, cfg.is_locked)}
                  className={`w-full appearance-none pl-3.5 pr-9 py-2.5 border text-xs sm:text-sm focus:outline-none transition cursor-pointer ${
                    cfg.is_locked
                      ? 'bg-[#EFECE6] border-[#DCDAD4] text-[#8E8D87] cursor-not-allowed'
                      : isSelected
                      ? 'bg-white border-[#111111] text-[#111111] font-medium'
                      : 'bg-white border-[#DCDAD4] text-[#3D3C38] hover:border-[#111111]'
                  }`}
                >
                  <option value="">미신청 (식사 안 함)</option>
                  {displayOptions.map((opt, i) => (
                    <option key={i} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-[#6E6D68] pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
              </div>
            </div>
          );
        })}
      </div>

      {isLoaded && (
        <div className="pt-2 flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={() => setMeals({})}
            className="px-5 py-2.5 border border-[#DCDAD4] bg-white hover:border-[#111111] text-[#3D3C38] text-xs sm:text-sm transition"
          >
            선택 초기화
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-7 py-2.5 bg-[#111111] hover:bg-[#2B2B2B] text-white text-xs sm:text-sm font-normal tracking-wide transition"
          >
            {saving ? '저장 중...' : '식사 신청 저장'}
          </button>
        </div>
      )}
    </div>
  );
}
