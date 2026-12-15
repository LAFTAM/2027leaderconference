'use client';

import React, { useState } from 'react';
import { Lock, ChevronDown, UserCheck, CheckCircle2, ClipboardList, BarChart3 } from 'lucide-react';
import {
  supabase,
  MealConfig,
  MealRegistration,
  parseMenuOptions,
  getSelectedMealLabel,
} from '@/lib/supabase';

interface ParticipantMeta {
  cell_corps?: string;
  cell_group?: string;
  seoul_to_jeju_airline?: string;
  seoul_to_jeju_schedule?: string;
  jeju_to_seoul_airline?: string;
  jeju_to_seoul_schedule?: string;
  accompanying_children?: string;
  note?: string;
}

const DAY_FILTERS = [
  { key: 'ALL', label: '전체 요일' },
  { key: '2/24', label: '2/24 (수)' },
  { key: '2/25', label: '2/25 (목)' },
  { key: '2/26', label: '2/26 (금)' },
  { key: '2/27', label: '2/27 (토)' },
];

export default function MealForm({
  mealConfigs,
  registrations,
  onSaved,
}: {
  mealConfigs: MealConfig[];
  registrations: MealRegistration[];
  onSaved?: () => void;
}) {
  const [name, setName] = useState('');
  const [phoneLast4, setPhoneLast4] = useState('');
  const [isLoaded, setIsLoaded] = useState(false);
  const [participantInfo, setParticipantInfo] = useState<ParticipantMeta | null>(null);

  const [meals, setMeals] = useState<Record<string, string>>({});
  const [savedSnapshot, setSavedSnapshot] = useState<Record<string, string>>({});
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [savedAtText, setSavedAtText] = useState('');

  const [statsDayFilter, setStatsDayFilter] = useState<string>('ALL');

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
    setIsSubmitted(false);
    const userKey = getUserKey();

    try {
      const [regRes, partRes] = await Promise.all([
        supabase.from('meal_registrations').select('*').eq('user_key', userKey).maybeSingle(),
        supabase
          .from('participants')
          .select(
            'cell_corps, cell_group, seoul_to_jeju_airline, seoul_to_jeju_schedule, jeju_to_seoul_airline, jeju_to_seoul_schedule, accompanying_children, note'
          )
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
        setSavedSnapshot(normalizedMeals);
        setIsSubmitted(true);
        setSavedAtText(
          regRes.data.updated_at
            ? new Date(regRes.data.updated_at).toLocaleTimeString('ko-KR')
            : '저장됨'
        );
        setStatusMsg({
          type: 'ok',
          text: `${name.trim()}님${affiliationText ? ` (${affiliationText})` : ''} 본인확인 완료 — 기존 식사 신청 내역을 불러왔습니다.`,
        });
      } else {
        setSavedSnapshot({});
        setIsSubmitted(false);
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
    setIsSubmitted(false);
  };

  const handleSave = async () => {
    if (!isLoaded) return;
    setSaving(true);
    setStatusMsg(null);

    const nowIso = new Date().toISOString();
    const payload = {
      user_key: getUserKey(),
      name: name.trim(),
      phone_last4: phoneLast4.trim(),
      meals,
      updated_at: nowIso,
    };

    try {
      const { error } = await supabase
        .from('meal_registrations')
        .upsert(payload, { onConflict: 'user_key' });

      setSaving(false);

      if (error) {
        setStatusMsg({ type: 'err', text: '저장에 실패했습니다: ' + error.message });
      } else {
        setSavedSnapshot({ ...meals });
        setIsSubmitted(true);
        setSavedAtText(new Date().toLocaleTimeString('ko-KR'));
        setStatusMsg({ type: 'ok', text: '신청완료 — 식사 메뉴 신청이 정상 저장되었습니다.' });
        if (onSaved) onSaved();
      }
    } catch (err: any) {
      setSaving(false);
      setStatusMsg({ type: 'err', text: '저장 중 네트워크 오류: ' + (err?.message || 'Load failed') });
    }
  };

  const sortedConfigs = [...mealConfigs].sort((a, b) => a.sort_order - b.sort_order);
  const activeSummarySource = isSubmitted ? savedSnapshot : meals;
  const selectedCount = sortedConfigs.filter((cfg) => Boolean(activeSummarySource[cfg.slot_key])).length;

  const filteredStatsConfigs = sortedConfigs.filter((cfg) => {
    if (statsDayFilter === 'ALL') return true;
    return cfg.label.includes(statsDayFilter);
  });

  const getSlotStats = (cfg: MealConfig) => {
    const options = parseMenuOptions(cfg.menu);
    const counts: Record<string, number> = {};
    options.forEach((opt) => {
      counts[opt] = 0;
    });

    let total = 0;
    registrations.forEach((r) => {
      const chosen = getSelectedMealLabel(r.meals?.[cfg.slot_key], options);
      if (chosen) {
        total += 1;
        counts[chosen] = (counts[chosen] || 0) + 1;
      }
    });

    return { total, counts };
  };

  return (
    <div className="space-y-6">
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
              setIsSubmitted(false);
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
              setIsSubmitted(false);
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
          participantInfo.seoul_to_jeju_schedule ||
          participantInfo.jeju_to_seoul_schedule ||
          participantInfo.accompanying_children ||
          participantInfo.note) && (
          <div className="px-4 py-2.5 bg-[#F5F4F0] border border-[#E5E4DF] text-xs text-[#3D3C38] space-y-1">
            <div className="flex flex-wrap gap-4">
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
            </div>
            {(participantInfo.seoul_to_jeju_schedule || participantInfo.jeju_to_seoul_schedule) && (
              <div className="flex flex-wrap gap-4 text-[#55544F]">
                {participantInfo.seoul_to_jeju_schedule && (
                  <span>
                    서울→제주: <strong>[{participantInfo.seoul_to_jeju_airline || '항공'}]</strong>{' '}
                    {participantInfo.seoul_to_jeju_schedule}
                  </span>
                )}
                {participantInfo.jeju_to_seoul_schedule && (
                  <span>
                    제주→서울: <strong>[{participantInfo.jeju_to_seoul_airline || '항공'}]</strong>{' '}
                    {participantInfo.jeju_to_seoul_schedule}
                  </span>
                )}
              </div>
            )}
          </div>
        )}

      {statusMsg && (
        <div
          className={`px-4 py-3 text-xs font-normal border flex items-center justify-between gap-2 ${
            statusMsg.type === 'ok'
              ? 'bg-[#F3F7F4] text-[#1E462E] border-[#C8DEC9]'
              : 'bg-[#FDF4F3] text-[#8A1C1C] border-[#F2C7C4]'
          }`}
        >
          <span>{statusMsg.text}</span>
          {isSubmitted && (
            <span className="px-2.5 py-0.5 bg-[#1E462E] text-white text-[11px] font-medium shrink-0">
              신청완료
            </span>
          )}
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
                  메뉴 옵션: {options.length > 0 ? options.join(' · ') : '등록된 메뉴 없음'}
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
        <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
          <div>
            {isSubmitted && (
              <span className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#F3F7F4] border border-[#1E462E] text-[#1E462E] text-xs font-medium">
                <CheckCircle2 className="w-4 h-4" />
                <span>신청완료 {savedAtText ? `(${savedAtText})` : ''}</span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setMeals({});
                setIsSubmitted(false);
              }}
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
              {saving ? '저장 중...' : isSubmitted ? '신청완료 (수정 저장)' : '식사 신청 저장'}
            </button>
          </div>
        </div>
      )}

      {isLoaded && isSubmitted && (
        <div className="border border-[#111111] bg-[#FAF9F6] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5E4DF]">
            <div className="flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-[#111111]" />
              <h3 className="text-sm sm:text-base font-medium text-[#111111]">
                {name.trim()}님 식사 신청 내역 정리표
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 bg-[#1E462E] text-white text-xs font-medium">
                신청완료
              </span>
              <span className="text-xs text-[#55544F]">
                신청 끼니: <strong>{selectedCount}</strong> / {sortedConfigs.length}끼
              </span>
            </div>
          </div>

          <div className="divide-y divide-[#E5E4DF] bg-white border border-[#E5E4DF]">
            {sortedConfigs.map((cfg) => {
              const chosen = activeSummarySource[cfg.slot_key] || '';
              return (
                <div
                  key={cfg.slot_key}
                  className="px-4 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm"
                >
                  <span className="font-medium text-[#111111]">{cfg.label}</span>
                  {chosen ? (
                    <span className="font-medium text-[#1E462E] bg-[#F3F7F4] border border-[#C8DEC9] px-3 py-1">
                      {chosen}
                    </span>
                  ) : (
                    <span className="text-[#8E8D87] bg-[#F5F4F0] px-3 py-1">
                      미신청
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="pt-6 border-t border-[#E5E4DF] space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <span className="text-[11px] font-medium tracking-widecaps text-[#767570] uppercase flex items-center gap-1.5">
              <BarChart3 className="w-3.5 h-3.5" />
              <span>LIVE DINING STATUS</span>
            </span>
            <h3 className="text-lg font-normal tracking-editorial text-[#111111] mt-1">
              실시간 식사 신청 현황 (요일 · 메뉴별 인원)
            </h3>
          </div>
          <span className="text-xs text-[#55544F] bg-[#FAF9F6] border border-[#E5E4DF] px-3 py-1">
            전체 응답 인원: <strong>{registrations.length}명</strong>
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {DAY_FILTERS.map((df) => (
            <button
              key={df.key}
              type="button"
              onClick={() => setStatsDayFilter(df.key)}
              className={`px-3.5 py-1.5 text-xs border transition ${
                statsDayFilter === df.key
                  ? 'bg-[#111111] border-[#111111] text-white font-medium'
                  : 'bg-[#FAF9F6] border-[#E5E4DF] text-[#55544F] hover:border-[#111111]'
              }`}
            >
              {df.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {filteredStatsConfigs.map((cfg) => {
            const { total, counts } = getSlotStats(cfg);
            const entries = Object.entries(counts);

            return (
              <div
                key={cfg.slot_key}
                className="border border-[#E5E4DF] bg-white p-4 flex flex-col justify-between space-y-3"
              >
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#EFECE6]">
                  <span className="font-medium text-sm text-[#111111]">{cfg.label}</span>
                  <span className="px-2.5 py-0.5 bg-[#111111] text-white text-xs tabular-nums">
                    합계 {total}명
                  </span>
                </div>

                <div className="space-y-2">
                  {entries.length === 0 ? (
                    <div className="text-xs text-[#8E8D87]">메뉴 미설정</div>
                  ) : (
                    entries.map(([menuName, cnt]) => {
                      const ratio = total > 0 ? Math.round((cnt / total) * 100) : 0;
                      return (
                        <div key={menuName} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-[#3D3C38]">{menuName}</span>
                            <span className="font-medium text-[#111111] tabular-nums">
                              {cnt}명 ({ratio}%)
                            </span>
                          </div>
                          <div className="w-full h-1.5 bg-[#F5F4F0] overflow-hidden">
                            <div
                              className="h-full bg-[#111111] transition-all duration-300"
                              style={{ width: `${ratio}%` }}
                            />
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
