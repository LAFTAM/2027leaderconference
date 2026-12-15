'use client';

import React, { useState } from 'react';
import { Plane, UserCheck, CheckCircle2, ClipboardList } from 'lucide-react';
import {
  supabase,
  AIRLINE_OPTIONS,
  AIRPORT_TRANSFER_OPTIONS,
} from '@/lib/supabase';

interface FlightState {
  cell_corps: string;
  cell_group: string;
  phone: string;
  seoul_to_jeju_airline: string;
  seoul_to_jeju_custom_airline: string;
  seoul_to_jeju_schedule: string;
  jeju_to_seoul_airline: string;
  jeju_to_seoul_custom_airline: string;
  jeju_to_seoul_schedule: string;
  airport_transfer: string;
  accompanying_children: string;
  note: string;
}

const EMPTY_FLIGHT: FlightState = {
  cell_corps: '',
  cell_group: '',
  phone: '',
  seoul_to_jeju_airline: '대한항공',
  seoul_to_jeju_custom_airline: '',
  seoul_to_jeju_schedule: '',
  jeju_to_seoul_airline: '대한항공',
  jeju_to_seoul_custom_airline: '',
  jeju_to_seoul_schedule: '',
  airport_transfer: '픽업 필요',
  accompanying_children: '',
  note: '',
};

const KNOWN_AIRLINES = AIRLINE_OPTIONS.filter((a) => a !== '기타/직접입력');

export default function FlightForm({ onSaved }: { onSaved?: () => void }) {
  const [name, setName] = useState('');
  const [phoneLast4, setPhoneLast4] = useState('');
  const [isVerified, setIsVerified] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [savedAtText, setSavedAtText] = useState('');

  const [formData, setFormData] = useState<FlightState>(EMPTY_FLIGHT);
  const [savedSummary, setSavedSummary] = useState<FlightState | null>(null);

  const [verifying, setVerifying] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const getUserKey = () => `${name.trim()}_${phoneLast4.trim()}`;

  const resolveAirline = (selected: string, custom: string) => {
    if (selected === '기타/직접입력') {
      return custom.trim() || '기타';
    }
    return selected;
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || phoneLast4.trim().length !== 4) {
      setStatusMsg({ type: 'err', text: '성함과 휴대폰 번호 뒤 4자리를 정확히 입력해주세요.' });
      return;
    }

    setVerifying(true);
    setStatusMsg(null);
    setIsSubmitted(false);

    const userKey = getUserKey();

    try {
      const { data, error } = await supabase
        .from('participants')
        .select('*')
        .eq('user_key', userKey)
        .maybeSingle();

      setVerifying(false);

      if (error) {
        setStatusMsg({ type: 'err', text: '본인확인 중 오류: ' + error.message });
        return;
      }

      if (data) {
        const s2jRaw = data.seoul_to_jeju_airline || '대한항공';
        const s2jIsKnown = KNOWN_AIRLINES.includes(s2jRaw);

        const j2sRaw = data.jeju_to_seoul_airline || '대한항공';
        const j2sIsKnown = KNOWN_AIRLINES.includes(j2sRaw);

        const loaded: FlightState = {
          cell_corps: data.cell_corps || '',
          cell_group: data.cell_group || '',
          phone: data.phone || `010-____-${phoneLast4.trim()}`,
          seoul_to_jeju_airline: s2jIsKnown ? s2jRaw : '기타/직접입력',
          seoul_to_jeju_custom_airline: s2jIsKnown ? '' : s2jRaw,
          seoul_to_jeju_schedule: data.seoul_to_jeju_schedule || data.airport_arrival || '',
          jeju_to_seoul_airline: j2sIsKnown ? j2sRaw : '기타/직접입력',
          jeju_to_seoul_custom_airline: j2sIsKnown ? '' : j2sRaw,
          jeju_to_seoul_schedule: data.jeju_to_seoul_schedule || data.airport_departure || '',
          airport_transfer: data.airport_transfer || '픽업 필요',
          accompanying_children: data.accompanying_children || '',
          note: data.note || '',
        };

        setFormData(loaded);
        setSavedSummary(loaded);
        setIsSubmitted(true);
        setSavedAtText(
          data.updated_at ? new Date(data.updated_at).toLocaleTimeString('ko-KR') : '저장됨'
        );
        setStatusMsg({
          type: 'ok',
          text: `${name.trim()}님 본인확인 완료 — 기존 항공편 정보를 불러왔습니다.`,
        });
      } else {
        setFormData({
          ...EMPTY_FLIGHT,
          phone: `010-____-${phoneLast4.trim()}`,
        });
        setSavedSummary(null);
        setIsSubmitted(false);
        setStatusMsg({
          type: 'ok',
          text: `${name.trim()}님 본인확인 완료 — 서울↔제주 항공편 스케줄 및 항공사를 작성 후 저장하세요.`,
        });
      }

      setIsVerified(true);
    } catch (err: any) {
      setVerifying(false);
      setStatusMsg({ type: 'err', text: '연결 실패: ' + (err?.message || 'Load failed') });
    }
  };

  const handleSaveFlight = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isVerified) return;

    const s2jAirline = resolveAirline(
      formData.seoul_to_jeju_airline,
      formData.seoul_to_jeju_custom_airline
    );
    const j2sAirline = resolveAirline(
      formData.jeju_to_seoul_airline,
      formData.jeju_to_seoul_custom_airline
    );

    if (!formData.seoul_to_jeju_schedule.trim() || !formData.jeju_to_seoul_schedule.trim()) {
      setStatusMsg({
        type: 'err',
        text: '서울→제주 및 제주→서울 항공편 스케줄(날짜·출발/도착 시각)을 입력해주세요.',
      });
      return;
    }

    setSaving(true);
    setStatusMsg(null);

    const nowIso = new Date().toISOString();
    const cleanPhone = formData.phone.trim() || `010-____-${phoneLast4.trim()}`;

    const payload = {
      user_key: getUserKey(),
      name: name.trim(),
      cell_corps: formData.cell_corps.trim(),
      cell_group: formData.cell_group.trim(),
      phone: cleanPhone,
      phone_last4: phoneLast4.trim(),
      seoul_to_jeju_airline: s2jAirline,
      seoul_to_jeju_schedule: formData.seoul_to_jeju_schedule.trim(),
      jeju_to_seoul_airline: j2sAirline,
      jeju_to_seoul_schedule: formData.jeju_to_seoul_schedule.trim(),
      airport_transfer: formData.airport_transfer,
      airport_arrival: `${s2jAirline} ${formData.seoul_to_jeju_schedule.trim()}`,
      airport_departure: `${j2sAirline} ${formData.jeju_to_seoul_schedule.trim()}`,
      accompanying_children: formData.accompanying_children.trim(),
      note: formData.note.trim(),
      updated_at: nowIso,
    };

    try {
      const { error } = await supabase
        .from('participants')
        .upsert(payload, { onConflict: 'user_key' });

      setSaving(false);

      if (error) {
        setStatusMsg({ type: 'err', text: '저장에 실패했습니다: ' + error.message });
      } else {
        setSavedSummary({ ...formData });
        setIsSubmitted(true);
        setSavedAtText(new Date().toLocaleTimeString('ko-KR'));
        setStatusMsg({ type: 'ok', text: '항공편 체크 정보가 저장되었습니다.' });
        if (onSaved) onSaved();
      }
    } catch (err: any) {
      setSaving(false);
      setStatusMsg({ type: 'err', text: '저장 중 네트워크 오류: ' + (err?.message || 'Load failed') });
    }
  };

  return (
    <div className="space-y-5">
      {/* 1. 본인확인 입력 */}
      <form onSubmit={handleVerify} className="bg-[#FAF9F6] border border-[#E5E4DF] p-4 sm:p-5">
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
              setIsVerified(false);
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
              setIsVerified(false);
              setIsSubmitted(false);
            }}
            className="sm:col-span-4 px-3.5 py-2.5 bg-white border border-[#DCDAD4] focus:border-[#111111] focus:outline-none text-sm text-[#111111] placeholder-[#8E8D87] tabular-nums"
          />
          <button
            type="submit"
            disabled={verifying}
            className="sm:col-span-3 py-2.5 px-4 bg-[#111111] hover:bg-[#2B2B2B] text-white text-xs sm:text-sm font-normal tracking-wide flex items-center justify-center gap-1.5 transition"
          >
            <UserCheck className="w-4 h-4" />
            <span>{verifying ? '확인중...' : '본인확인'}</span>
          </button>
        </div>
      </form>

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
              작성완료
            </span>
          )}
        </div>
      )}

      {/* 2. 서울-제주 / 제주-서울 항공편 체크 작성 폼 */}
      <form
        onSubmit={handleSaveFlight}
        className={`border border-[#E5E4DF] bg-white p-5 sm:p-6 space-y-5 transition ${
          !isVerified ? 'opacity-60 pointer-events-none' : ''
        }`}
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#EFECE6]">
          <div className="flex items-center gap-2">
            <Plane className="w-4 h-4 text-[#111111]" />
            <h3 className="text-sm sm:text-base font-medium text-[#111111]">
              제주도 항공편 스케줄 및 항공사 입력
            </h3>
          </div>
          <span className="text-[11px] text-[#767570]">24시간제 · 편명 권장</span>
        </div>

        {/* 기본 소속/연락처/동반자녀 */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs text-[#6E6D68] mb-1">소속 셀군단</label>
            <input
              type="text"
              placeholder="예: 1군단"
              value={formData.cell_corps}
              onChange={(e) => {
                setFormData({ ...formData, cell_corps: e.target.value });
                setIsSubmitted(false);
              }}
              className="w-full px-3 py-2 border border-[#DCDAD4] text-sm bg-[#FAF9F6] focus:bg-white focus:border-[#111111] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs text-[#6E6D68] mb-1">소속셀</label>
            <input
              type="text"
              placeholder="예: 1셀 (강서)"
              value={formData.cell_group}
              onChange={(e) => {
                setFormData({ ...formData, cell_group: e.target.value });
                setIsSubmitted(false);
              }}
              className="w-full px-3 py-2 border border-[#DCDAD4] text-sm bg-[#FAF9F6] focus:bg-white focus:border-[#111111] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs text-[#6E6D68] mb-1">연락처</label>
            <input
              type="text"
              placeholder="예: 010-1234-5678"
              value={formData.phone}
              onChange={(e) => {
                setFormData({ ...formData, phone: e.target.value });
                setIsSubmitted(false);
              }}
              className="w-full px-3 py-2 border border-[#DCDAD4] text-sm bg-[#FAF9F6] focus:bg-white focus:border-[#111111] focus:outline-none"
            />
          </div>
        </div>

        {/* 서울 → 제주 구간 */}
        <div className="p-4 bg-[#FAF9F6] border border-[#E5E4DF] space-y-3">
          <div className="text-xs font-semibold tracking-wide text-[#111111]">
            서울 → 제주 (입도 항공편)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <div className="sm:col-span-4">
              <label className="block text-[11px] text-[#6E6D68] mb-1">항공사 선택</label>
              <select
                value={formData.seoul_to_jeju_airline}
                onChange={(e) => {
                  setFormData({ ...formData, seoul_to_jeju_airline: e.target.value });
                  setIsSubmitted(false);
                }}
                className="w-full px-3 py-2 border border-[#DCDAD4] text-sm bg-white focus:border-[#111111] focus:outline-none"
              >
                {AIRLINE_OPTIONS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>

            {formData.seoul_to_jeju_airline === '기타/직접입력' ? (
              <div className="sm:col-span-3">
                <label className="block text-[11px] text-[#6E6D68] mb-1">항공사 직접입력</label>
                <input
                  type="text"
                  placeholder="항공사명"
                  value={formData.seoul_to_jeju_custom_airline}
                  onChange={(e) => {
                    setFormData({ ...formData, seoul_to_jeju_custom_airline: e.target.value });
                    setIsSubmitted(false);
                  }}
                  className="w-full px-3 py-2 border border-[#DCDAD4] text-sm bg-white focus:border-[#111111] focus:outline-none"
                />
              </div>
            ) : null}

            <div
              className={
                formData.seoul_to_jeju_airline === '기타/직접입력' ? 'sm:col-span-5' : 'sm:col-span-8'
              }
            >
              <label className="block text-[11px] text-[#6E6D68] mb-1">
                날짜 · 출발/도착 시각 · 편명
              </label>
              <input
                type="text"
                placeholder="예: 2/24 08:30 출발 / 09:45 도착 (KE1205)"
                value={formData.seoul_to_jeju_schedule}
                onChange={(e) => {
                  setFormData({ ...formData, seoul_to_jeju_schedule: e.target.value });
                  setIsSubmitted(false);
                }}
                className="w-full px-3 py-2 border border-[#DCDAD4] text-sm bg-white focus:border-[#111111] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* 제주 → 서울 구간 */}
        <div className="p-4 bg-[#FAF9F6] border border-[#E5E4DF] space-y-3">
          <div className="text-xs font-semibold tracking-wide text-[#111111]">
            제주 → 서울 (출도 항공편)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <div className="sm:col-span-4">
              <label className="block text-[11px] text-[#6E6D68] mb-1">항공사 선택</label>
              <select
                value={formData.jeju_to_seoul_airline}
                onChange={(e) => {
                  setFormData({ ...formData, jeju_to_seoul_airline: e.target.value });
                  setIsSubmitted(false);
                }}
                className="w-full px-3 py-2 border border-[#DCDAD4] text-sm bg-white focus:border-[#111111] focus:outline-none"
              >
                {AIRLINE_OPTIONS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>

            {formData.jeju_to_seoul_airline === '기타/직접입력' ? (
              <div className="sm:col-span-3">
                <label className="block text-[11px] text-[#6E6D68] mb-1">항공사 직접입력</label>
                <input
                  type="text"
                  placeholder="항공사명"
                  value={formData.jeju_to_seoul_custom_airline}
                  onChange={(e) => {
                    setFormData({ ...formData, jeju_to_seoul_custom_airline: e.target.value });
                    setIsSubmitted(false);
                  }}
                  className="w-full px-3 py-2 border border-[#DCDAD4] text-sm bg-white focus:border-[#111111] focus:outline-none"
                />
              </div>
            ) : null}

            <div
              className={
                formData.jeju_to_seoul_airline === '기타/직접입력' ? 'sm:col-span-5' : 'sm:col-span-8'
              }
            >
              <label className="block text-[11px] text-[#6E6D68] mb-1">
                날짜 · 출발/도착 시각 · 편명
              </label>
              <input
                type="text"
                placeholder="예: 2/27 16:40 출발 / 17:55 도착 (KE1214)"
                value={formData.jeju_to_seoul_schedule}
                onChange={(e) => {
                  setFormData({ ...formData, jeju_to_seoul_schedule: e.target.value });
                  setIsSubmitted(false);
                }}
                className="w-full px-3 py-2 border border-[#DCDAD4] text-sm bg-white focus:border-[#111111] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* 공항 이동 / 동반 자녀 / 비고 */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs text-[#6E6D68] mb-1">제주공항 이동 방식</label>
            <select
              value={formData.airport_transfer}
              onChange={(e) => {
                setFormData({ ...formData, airport_transfer: e.target.value });
                setIsSubmitted(false);
              }}
              className="w-full px-3 py-2 border border-[#DCDAD4] text-sm bg-[#FAF9F6] focus:bg-white focus:border-[#111111] focus:outline-none"
            >
              {AIRPORT_TRANSFER_OPTIONS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-[#6E6D68] mb-1">동반 자녀</label>
            <input
              type="text"
              placeholder="예: 없음 / 1명 (아들 7세)"
              value={formData.accompanying_children}
              onChange={(e) => {
                setFormData({ ...formData, accompanying_children: e.target.value });
                setIsSubmitted(false);
              }}
              className="w-full px-3 py-2 border border-[#DCDAD4] text-sm bg-[#FAF9F6] focus:bg-white focus:border-[#111111] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs text-[#6E6D68] mb-1">비고</label>
            <input
              type="text"
              placeholder="전달 사항"
              value={formData.note}
              onChange={(e) => {
                setFormData({ ...formData, note: e.target.value });
                setIsSubmitted(false);
              }}
              className="w-full px-3 py-2 border border-[#DCDAD4] text-sm bg-[#FAF9F6] focus:bg-white focus:border-[#111111] focus:outline-none"
            />
          </div>
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
          <div>
            {isSubmitted && (
              <span className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#F3F7F4] border border-[#1E462E] text-[#1E462E] text-xs font-medium">
                <CheckCircle2 className="w-4 h-4" />
                <span>항공편 체크 완료 {savedAtText ? `(${savedAtText})` : ''}</span>
              </span>
            )}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="px-7 py-2.5 bg-[#111111] hover:bg-[#2B2B2B] text-white text-xs sm:text-sm font-normal tracking-wide transition"
          >
            {saving ? '저장 중...' : isSubmitted ? '항공편 정보 수정 저장' : '항공편 체크 저장'}
          </button>
        </div>
      </form>

      {/* 3. 저장 후 본인 항공편 요약 카드 */}
      {isVerified && isSubmitted && savedSummary && (
        <div className="border border-[#111111] bg-[#FAF9F6] p-5 space-y-3">
          <div className="flex items-center justify-between pb-2.5 border-b border-[#E5E4DF]">
            <div className="flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-[#111111]" />
              <h4 className="text-sm font-medium text-[#111111]">
                {name.trim()}님 항공편 체크 요약
              </h4>
            </div>
            <span className="px-2.5 py-0.5 bg-[#1E462E] text-white text-xs">저장완료</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-white border border-[#E5E4DF] p-4">
            <div>
              <span className="text-[#767570] block mb-0.5">서울 → 제주 (입도)</span>
              <strong className="text-sm text-[#111111]">
                [{resolveAirline(savedSummary.seoul_to_jeju_airline, savedSummary.seoul_to_jeju_custom_airline)}]
              </strong>{' '}
              <span className="text-[#3D3C38]">{savedSummary.seoul_to_jeju_schedule || '-'}</span>
            </div>
            <div>
              <span className="text-[#767570] block mb-0.5">제주 → 서울 (출도)</span>
              <strong className="text-sm text-[#111111]">
                [{resolveAirline(savedSummary.jeju_to_seoul_airline, savedSummary.jeju_to_seoul_custom_airline)}]
              </strong>{' '}
              <span className="text-[#3D3C38]">{savedSummary.jeju_to_seoul_schedule || '-'}</span>
            </div>
            <div>
              <span className="text-[#767570]">공항 이동: </span>
              <strong className="text-[#111111]">{savedSummary.airport_transfer}</strong>
            </div>
            <div>
              <span className="text-[#767570]">동반 자녀: </span>
              <strong className="text-[#111111]">{savedSummary.accompanying_children || '없음'}</strong>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
