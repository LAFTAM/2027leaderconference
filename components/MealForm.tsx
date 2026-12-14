'use client';

import React, { useState } from 'react';
import { Check, Lock, Search } from 'lucide-react';
import { supabase, MealConfig } from '@/lib/supabase';

export default function MealForm({ mealConfigs }: { mealConfigs: MealConfig[] }) {
  const [name, setName] = useState('');
  const [phoneLast4, setPhoneLast4] = useState('');
  const [isLoaded, setIsLoaded] = useState(false);
  const [participantInfo, setParticipantInfo] = useState<{ cell_group?: string; note?: string } | null>(null);
  const [meals, setMeals] = useState<Record<string, boolean>>({});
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

      const initialMeals: Record<string, boolean> = {};
      mealConfigs.forEach((c) => {
        initialMeals[c.slot_key] = false;
      });

      if (regRes.data && regRes.data.meals) {
        setMeals({ ...initialMeals, ...regRes.data.meals });
        setStatusMsg({
          type: 'ok',
          text: `${name.trim()}님의 신청 내역을 불러왔습니다. 식사 여부를 선택 후 저장하세요.`,
        });
      } else {
        setMeals(initialMeals);
        setStatusMsg({
          type: 'ok',
          text: `${name.trim()}님${partRes.data?.cell_group ? ` (${partRes.data.cell_group})` : ''} — 식사하실 일정을 선택 후 저장하세요.`,
        });
      }
      setIsLoaded(true);
    } catch (err: any) {
      setLoading(false);
      setStatusMsg({ type: 'err', text: '서버 연결에 실패했습니다: ' + (err?.message || 'Load failed') });
    }
  };

  const toggleMeal = (slotKey: string, isLocked: boolean) => {
    if (isLocked) return;
    setMeals((prev) => ({ ...prev, [slotKey]: !prev[slotKey] }));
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
        setStatusMsg({ type: 'ok', text: '식사 신청 내역이 실시간으로 저장되었습니다.' });
      }
    } catch (err: any) {
      setSaving(false);
      setStatusMsg({ type: 'err', text: '저장 중 네트워크 오류: ' + (err?.message || 'Load failed') });
    }
  };

  const sortedConfigs = [...mealConfigs].sort((a, b) => a.sort_order - b.sort_order);

  return (
    <div>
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

      <div className={`space-y-2 ${!isLoaded ? 'opacity-65 pointer-events-none' : ''}`}>
        {sortedConfigs.map((cfg) => {
          const checked = !!meals[cfg.slot_key];
          return (
            <div
              key={cfg.slot_key}
              onClick={() => toggleMeal(cfg.slot_key, cfg.is_locked)}
              className={`px-4 py-3.5 rounded-xl border transition cursor-pointer flex items-center justify-between gap-3 ${
                cfg.is_locked
                  ? 'bg-[#F8F9FA] border-[#DADCE0] cursor-not-allowed'
                  : checked
                  ? 'bg-[#E8F0FE]/60 border-[#1A73E8]'
                  : 'bg-white border-[#DADCE0] hover:bg-[#F8F9FA]'
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-medium text-sm text-[#202124]">{cfg.label}</span>
                  {cfg.is_locked && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#F1F3F4] text-[#5F6368]">
                      <Lock className="w-3 h-3" /> 마감
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#5F6368] mt-1">{cfg.menu}</p>
              </div>

              <div
                className={`w-5 h-5 rounded flex items-center justify-center shrink-0 border transition ${
                  checked
                    ? 'bg-[#1A73E8] border-[#1A73E8] text-white'
                    : 'border-[#5F6368] bg-white'
                }`}
              >
                {checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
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
            선택 초기화
          </button>
        </div>
      )}
    </div>
  );
}
