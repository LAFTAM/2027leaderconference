'use client';

import React, { useState } from 'react';
import { CheckCircle2, Lock, Search, Save } from 'lucide-react';
import { supabase, MealConfig, MealSlotKey } from '@/lib/supabase';

const DEFAULT_MEALS: Record<MealSlotKey, boolean> = {
  '24_dinner': false,
  '25_lunch': false,
  '25_dinner': false,
  '26_lunch': false,
  '26_dinner': false,
  '27_lunch': false,
};

export default function MealForm({ mealConfigs }: { mealConfigs: MealConfig[] }) {
  const [name, setName] = useState('');
  const [phoneLast4, setPhoneLast4] = useState('');
  const [isLoaded, setIsLoaded] = useState(false);
  const [meals, setMeals] = useState<Record<MealSlotKey, boolean>>(DEFAULT_MEALS);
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
    const userKey = getUserKey();

    try {
      const { data, error } = await supabase
        .from('meal_registrations')
        .select('*')
        .eq('user_key', userKey)
        .maybeSingle();

      setLoading(false);

      if (error) {
        setStatusMsg({ type: 'err', text: '조회 중 오류가 발생했습니다: ' + error.message });
        return;
      }

      if (data && data.meals) {
        setMeals({ ...DEFAULT_MEALS, ...data.meals });
        setStatusMsg({ type: 'ok', text: '기존 신청 내역을 불러왔습니다. 수정 후 저장을 눌러주세요.' });
      } else {
        setMeals(DEFAULT_MEALS);
        setStatusMsg({ type: 'ok', text: '신규 신청자입니다. 식사하실 일정을 선택 후 저장해주세요.' });
      }
      setIsLoaded(true);
    } catch (err: any) {
      setLoading(false);
      setStatusMsg({ type: 'err', text: '서버 연결에 실패했습니다: ' + (err?.message || 'Load failed') });
    }
  };

  const toggleMeal = (slotKey: MealSlotKey, isLocked: boolean) => {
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
        setStatusMsg({ type: 'ok', text: '식사 신청 내역이 실시간으로 저장되었습니다!' });
      }
    } catch (err: any) {
      setSaving(false);
      setStatusMsg({ type: 'err', text: '저장 중 네트워크 오류: ' + (err?.message || 'Load failed') });
    }
  };

  const sortedConfigs = [...mealConfigs].sort((a, b) => a.sort_order - b.sort_order);

  return (
    <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
      <p className="text-xs text-slate-500 mb-4">
        본인 확인 후 2/24(수) 저녁 ~ 2/27(토) 점심 식사 여부를 체크해주세요.
      </p>

      <form onSubmit={handleLookup} className="grid grid-cols-1 sm:grid-cols-12 gap-2 mb-4">
        <input
          type="text"
          placeholder="성함 (예: 홍길동)"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setIsLoaded(false);
          }}
          className="sm:col-span-5 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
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
          className="sm:col-span-4 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <button
          type="submit"
          disabled={loading}
          className="sm:col-span-3 py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold flex items-center justify-center gap-1.5 transition"
        >
          <Search className="w-4 h-4" />
          {loading ? '조회중...' : '조회 / 신청'}
        </button>
      </form>

      {statusMsg && (
        <div
          className={`p-3 rounded-xl text-xs font-medium mb-4 ${
            statusMsg.type === 'ok'
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              : 'bg-rose-50 text-rose-700 border border-rose-200'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      <div className={`space-y-2.5 ${!isLoaded ? 'opacity-60 pointer-events-none' : ''}`}>
        {sortedConfigs.map((cfg) => {
          const checked = !!meals[cfg.slot_key];
          return (
            <div
              key={cfg.slot_key}
              onClick={() => toggleMeal(cfg.slot_key, cfg.is_locked)}
              className={`p-3.5 rounded-xl border transition cursor-pointer flex items-center justify-between gap-3 ${
                cfg.is_locked
                  ? 'bg-slate-100 border-slate-200 cursor-not-allowed'
                  : checked
                  ? 'bg-blue-50/70 border-blue-500'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm text-slate-900">{cfg.label}</span>
                  {cfg.is_locked && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
                      <Lock className="w-3 h-3" /> 신청마감
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-600 mt-1">메뉴: {cfg.menu}</p>
              </div>

              <div
                className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 border ${
                  checked
                    ? 'bg-blue-600 border-blue-600 text-white'
                    : 'border-slate-300 bg-white'
                }`}
              >
                {checked && <CheckCircle2 className="w-4 h-4" />}
              </div>
            </div>
          );
        })}
      </div>

      {isLoaded && (
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="mt-4 w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition"
        >
          <Save className="w-4 h-4" />
          {saving ? '저장 중...' : '식사 신청 내역 저장하기'}
        </button>
      )}
    </section>
  );
}
