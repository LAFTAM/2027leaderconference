'use client';

import React, { useState } from 'react';
import { Plane, UserCheck, CheckCircle2, ClipboardList, ChevronDown } from 'lucide-react';
import {
  supabase,
  AIRLINE_OPTIONS,
  SEOUL_TO_JEJU_DATE_OPTIONS,
  FLIGHT_DATE_OPTIONS,
  HOUR_OPTIONS,
  MINUTE_OPTIONS,
} from '@/lib/supabase';

interface FlightState {
  cell_corps: string;
  cell_group: string;
  phone: string;
  seoul_to_jeju_airline: string;
  seoul_to_jeju_custom_airline: string;
  seoul_to_jeju_date: string;
  seoul_to_jeju_flight_no: string;
  seoul_to_jeju_hour: string;
  seoul_to_jeju_minute: string;
  jeju_to_seoul_airline: string;
  jeju_to_seoul_custom_airline: string;
  jeju_to_seoul_date: string;
  jeju_to_seoul_flight_no: string;
  jeju_to_seoul_hour: string;
  jeju_to_seoul_minute: string;
  accompanying_children: string;
  note: string;
}

const EMPTY_FLIGHT: FlightState = {
  cell_corps: '',
  cell_group: '',
  phone: '',
  seoul_to_jeju_airline: '대한항공',
  seoul_to_jeju_custom_airline: '',
  seoul_to_jeju_date: '2/24(수)',
  seoul_to_jeju_flight_no: '',
  seoul_to_jeju_hour: '9',
  seoul_to_jeju_minute: '00',
  jeju_to_seoul_airline: '대한항공',
  jeju_to_seoul_custom_airline: '',
  jeju_to_seoul_date: '2/27(토)',
  jeju_to_seoul_flight_no: '',
  jeju_to_seoul_hour: '17',
  jeju_to_seoul_minute: '00',
  accompanying_children: '',
  note: '',
};

const KNOWN_AIRLINES = AIRLINE_OPTIONS.filter((a) => a !== '기타/직접입력');

// 저장된 문자열("2/24(수) KE1205 08:30" 등)을 드롭다운 필드로 복원
function parseSavedFlightSchedule(
  raw: string,
  defaultDate: string,
  defaultHour: string,
  defaultMinute: string
) {
  let date = defaultDate;
  let flightNo = '';
  let hour = defaultHour;
  let minute = defaultMinute;

  if (!raw) return { date, flightNo, hour, minute };

  for (const d of FLIGHT_DATE_OPTIONS) {
    if (raw.includes(d)) {
      date = d;
      break;
    }
  }

  const timeMatch = raw.match(/(\d{1,2}):(\d{2})/);
  if (timeMatch) {
    const parsedH = String(parseInt(timeMatch[1], 10));
    if (HOUR_OPTIONS.includes(parsedH)) hour = parsedH;
    if (MINUTE_OPTIONS.includes(timeMatch[2])) minute = timeMatch[2];
  }

  const cleaned = raw
    .replace(date, '')
    .replace(/(\d{1,2}):(\d{2})/, '')
    .replace(/[()]/g, '')
    .trim();

  if (cleaned) {
    flightNo = cleaned;
  }

  return { date, flightNo, hour, minute };
}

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

  const formatScheduleString = (
    airline: string,
    date: string,
    flightNo: string,
    hour: string,
    minute: string
  ) => {
    if (airline === '미정') return '미정';
    const hh = hour.padStart(2, '0');
    const fn = flightNo.trim() ? ` ${flightNo.trim().toUpperCase()}` : '';
    return `${date}${fn} ${hh}:${minute}`;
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
        const s2jParsed = parseSavedFlightSchedule(
          data.seoul_to_jeju_schedule || data.airport_arrival || '',
          '2/24(수)',
          '9',
          '00'
        );

        const j2sRaw = data.jeju_to_seoul_airline || '대한항공';
        const j2sIsKnown = KNOWN_AIRLINES.includes(j2sRaw);
        const j2sParsed = parseSavedFlightSchedule(
          data.jeju_to_seoul_schedule || data.airport_departure || '',
          '2/27(토)',
          '17',
          '00'
        );

        const loaded: FlightState = {
          cell_corps: data.cell_corps || '',
          cell_group: data.cell_group || '',
          phone: data.phone || `010-____-${phoneLast4.trim()}`,
          seoul_to_jeju_airline: s2jIsKnown ? s2jRaw : '기타/직접입력',
          seoul_to_jeju_custom_airline: s2jIsKnown ? '' : s2jRaw,
          seoul_to_jeju_date: s2jParsed.date,
          seoul_to_jeju_flight_no: s2jParsed.flightNo,
          seoul_to_jeju_hour: s2jParsed.hour,
          seoul_to_jeju_minute: s2jParsed.minute,
          jeju_to_seoul_airline: j2sIsKnown ? j2sRaw : '기타/직접입력',
          jeju_to_seoul_custom_airline: j2sIsKnown ? '' : j2sRaw,
          jeju_to_seoul_date: j2sParsed.date,
          jeju_to_seoul_flight_no: j2sParsed.flightNo,
          jeju_to_seoul_hour: j2sParsed.hour,
          jeju_to_seoul_minute: j2sParsed.minute,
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
          text: `${name.trim()}님 본인확인 완료 — 서울↔제주 항공사, 편명번호 및 시간·분을 선택 후 저장하세요.`,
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

    const s2jScheduleStr = formatScheduleString(
      s2jAirline,
      formData.seoul_to_jeju_date,
      formData.seoul_to_jeju_flight_no,
      formData.seoul_to_jeju_hour,
      formData.seoul_to_jeju_minute
    );

    const j2sScheduleStr = formatScheduleString(
      j2sAirline,
      formData.jeju_to_seoul_date,
      formData.jeju_to_seoul_flight_no,
      formData.jeju_to_seoul_hour,
      formData.jeju_to_seoul_minute
    );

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
      seoul_to_jeju_schedule: s2jScheduleStr,
      jeju_to_seoul_airline: j2sAirline,
      jeju_to_seoul_schedule: j2sScheduleStr,
      airport_arrival: `${s2jAirline} ${s2jScheduleStr}`,
      airport_departure: `${j2sAirline} ${j2sScheduleStr}`,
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

      {/* 2. 제주도 항공편 스케줄 및 항공사 입력 (드롭메뉴) */}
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
          <span className="text-[11px] text-[#767570]">드롭메뉴 선택</span>
        </div>

        {/* 기본 소속/연락처 */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs text-[#6E6D68] mb-1">소속 셀군단</label>
            <input
              type="text"
              placeholder="예: 천의진 셀군단"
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
              placeholder="예: 천의진셀"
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

        {/* 서울 → 제주 (입도 항공편) */}
        <div className="p-4 bg-[#FAF9F6] border border-[#E5E4DF] space-y-3">
          <div className="text-xs font-semibold tracking-wide text-[#111111]">
            서울 → 제주 (입도 항공편)
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            {/* 항공사 드롭메뉴 */}
            <div className="sm:col-span-4">
              <label className="block text-[11px] text-[#6E6D68] mb-1">항공사</label>
              <div className="relative">
                <select
                  value={formData.seoul_to_jeju_airline}
                  onChange={(e) => {
                    setFormData({ ...formData, seoul_to_jeju_airline: e.target.value });
                    setIsSubmitted(false);
                  }}
                  className="w-full appearance-none pl-3 pr-8 py-2 border border-[#DCDAD4] text-sm bg-white focus:border-[#111111] focus:outline-none"
                >
                  {AIRLINE_OPTIONS.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-[#6E6D68] pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
              </div>
            </div>

            {formData.seoul_to_jeju_airline === '기타/직접입력' && (
              <div className="sm:col-span-4">
                <label className="block text-[11px] text-[#6E6D68] mb-1">항공사 직접입력</label>
                <input
                  type="text"
                  placeholder="항공사명 입력"
                  value={formData.seoul_to_jeju_custom_airline}
                  onChange={(e) => {
                    setFormData({ ...formData, seoul_to_jeju_custom_airline: e.target.value });
                    setIsSubmitted(false);
                  }}
                  className="w-full px-3 py-2 border border-[#DCDAD4] text-sm bg-white focus:border-[#111111] focus:outline-none"
                />
              </div>
            )}

            {/* 날짜 드롭메뉴 */}
            <div className="sm:col-span-4">
              <label className="block text-[11px] text-[#6E6D68] mb-1">탑승 날짜</label>
              <div className="relative">
                <select
                  value={formData.seoul_to_jeju_date}
                  onChange={(e) => {
                    setFormData({ ...formData, seoul_to_jeju_date: e.target.value });
                    setIsSubmitted(false);
                  }}
                  className="w-full appearance-none pl-3 pr-8 py-2 border border-[#DCDAD4] text-sm bg-white focus:border-[#111111] focus:outline-none"
                >
                  {SEOUL_TO_JEJU_DATE_OPTIONS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-[#6E6D68] pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
              </div>
            </div>

            {/* 편명번호 */}
            <div
              className={
                formData.seoul_to_jeju_airline === '기타/직접입력' ? 'sm:col-span-4' : 'sm:col-span-4'
              }
            >
              <label className="block text-[11px] text-[#6E6D68] mb-1">편명번호</label>
              <input
                type="text"
                placeholder="예: KE1205"
                value={formData.seoul_to_jeju_flight_no}
                onChange={(e) => {
                  setFormData({ ...formData, seoul_to_jeju_flight_no: e.target.value });
                  setIsSubmitted(false);
                }}
                className="w-full px-3 py-2 border border-[#DCDAD4] text-sm bg-white focus:border-[#111111] focus:outline-none uppercase"
              />
            </div>

            {/* 시간(1~24) 드롭메뉴 */}
            <div className="sm:col-span-4">
              <label className="block text-[11px] text-[#6E6D68] mb-1">출발 시간 (1~24시)</label>
              <div className="relative">
                <select
                  value={formData.seoul_to_jeju_hour}
                  onChange={(e) => {
                    setFormData({ ...formData, seoul_to_jeju_hour: e.target.value });
                    setIsSubmitted(false);
                  }}
                  className="w-full appearance-none pl-3 pr-8 py-2 border border-[#DCDAD4] text-sm bg-white focus:border-[#111111] focus:outline-none tabular-nums"
                >
                  {HOUR_OPTIONS.map((h) => (
                    <option key={h} value={h}>
                      {h}시
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-[#6E6D68] pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
              </div>
            </div>

            {/* 분(01~00) 드롭메뉴 */}
            <div className="sm:col-span-4">
              <label className="block text-[11px] text-[#6E6D68] mb-1">출발 분 (01~00분)</label>
              <div className="relative">
                <select
                  value={formData.seoul_to_jeju_minute}
                  onChange={(e) => {
                    setFormData({ ...formData, seoul_to_jeju_minute: e.target.value });
                    setIsSubmitted(false);
                  }}
                  className="w-full appearance-none pl-3 pr-8 py-2 border border-[#DCDAD4] text-sm bg-white focus:border-[#111111] focus:outline-none tabular-nums"
                >
                  {MINUTE_OPTIONS.map((m) => (
                    <option key={m} value={m}>
                      {m}분
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-[#6E6D68] pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
              </div>
            </div>
          </div>
        </div>

        {/* 제주 → 서울 (출도 항공편) */}
        <div className="p-4 bg-[#FAF9F6] border border-[#E5E4DF] space-y-3">
          <div className="text-xs font-semibold tracking-wide text-[#111111]">
            제주 → 서울 (출도 항공편)
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            {/* 항공사 드롭메뉴 */}
            <div className="sm:col-span-4">
              <label className="block text-[11px] text-[#6E6D68] mb-1">항공사</label>
              <div className="relative">
                <select
                  value={formData.jeju_to_seoul_airline}
                  onChange={(e) => {
                    setFormData({ ...formData, jeju_to_seoul_airline: e.target.value });
                    setIsSubmitted(false);
                  }}
                  className="w-full appearance-none pl-3 pr-8 py-2 border border-[#DCDAD4] text-sm bg-white focus:border-[#111111] focus:outline-none"
                >
                  {AIRLINE_OPTIONS.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-[#6E6D68] pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
              </div>
            </div>

            {formData.jeju_to_seoul_airline === '기타/직접입력' && (
              <div className="sm:col-span-4">
                <label className="block text-[11px] text-[#6E6D68] mb-1">항공사 직접입력</label>
                <input
                  type="text"
                  placeholder="항공사명 입력"
                  value={formData.jeju_to_seoul_custom_airline}
                  onChange={(e) => {
                    setFormData({ ...formData, jeju_to_seoul_custom_airline: e.target.value });
                    setIsSubmitted(false);
                  }}
                  className="w-full px-3 py-2 border border-[#DCDAD4] text-sm bg-white focus:border-[#111111] focus:outline-none"
                />
              </div>
            )}

            {/* 날짜 드롭메뉴 */}
            <div className="sm:col-span-4">
              <label className="block text-[11px] text-[#6E6D68] mb-1">탑승 날짜</label>
              <div className="relative">
                <select
                  value={formData.jeju_to_seoul_date}
                  onChange={(e) => {
                    setFormData({ ...formData, jeju_to_seoul_date: e.target.value });
                    setIsSubmitted(false);
                  }}
                  className="w-full appearance-none pl-3 pr-8 py-2 border border-[#DCDAD4] text-sm bg-white focus:border-[#111111] focus:outline-none"
                >
                  {FLIGHT_DATE_OPTIONS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-[#6E6D68] pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
              </div>
            </div>

            {/* 편명번호 */}
            <div className="sm:col-span-4">
              <label className="block text-[11px] text-[#6E6D68] mb-1">편명번호</label>
              <input
                type="text"
                placeholder="예: KE1214"
                value={formData.jeju_to_seoul_flight_no}
                onChange={(e) => {
                  setFormData({ ...formData, jeju_to_seoul_flight_no: e.target.value });
                  setIsSubmitted(false);
                }}
                className="w-full px-3 py-2 border border-[#DCDAD4] text-sm bg-white focus:border-[#111111] focus:outline-none uppercase"
              />
            </div>

            {/* 시간(1~24) 드롭메뉴 */}
            <div className="sm:col-span-4">
              <label className="block text-[11px] text-[#6E6D68] mb-1">출발 시간 (1~24시)</label>
              <div className="relative">
                <select
                  value={formData.jeju_to_seoul_hour}
                  onChange={(e) => {
                    setFormData({ ...formData, jeju_to_seoul_hour: e.target.value });
                    setIsSubmitted(false);
                  }}
                  className="w-full appearance-none pl-3 pr-8 py-2 border border-[#DCDAD4] text-sm bg-white focus:border-[#111111] focus:outline-none tabular-nums"
                >
                  {HOUR_OPTIONS.map((h) => (
                    <option key={h} value={h}>
                      {h}시
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-[#6E6D68] pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
              </div>
            </div>

            {/* 분(01~00) 드롭메뉴 */}
            <div className="sm:col-span-4">
              <label className="block text-[11px] text-[#6E6D68] mb-1">출발 분 (01~00분)</label>
              <div className="relative">
                <select
                  value={formData.jeju_to_seoul_minute}
                  onChange={(e) => {
                    setFormData({ ...formData, jeju_to_seoul_minute: e.target.value });
                    setIsSubmitted(false);
                  }}
                  className="w-full appearance-none pl-3 pr-8 py-2 border border-[#DCDAD4] text-sm bg-white focus:border-[#111111] focus:outline-none tabular-nums"
                >
                  {MINUTE_OPTIONS.map((m) => (
                    <option key={m} value={m}>
                      {m}분
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-[#6E6D68] pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
              </div>
            </div>
          </div>
        </div>

        {/* 동반 자녀 / 비고 (제주공항 이동방식 삭제됨) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
              <span className="text-[#3D3C38]">
                {formatScheduleString(
                  resolveAirline(savedSummary.seoul_to_jeju_airline, savedSummary.seoul_to_jeju_custom_airline),
                  savedSummary.seoul_to_jeju_date,
                  savedSummary.seoul_to_jeju_flight_no,
                  savedSummary.seoul_to_jeju_hour,
                  savedSummary.seoul_to_jeju_minute
                )}
              </span>
            </div>
            <div>
              <span className="text-[#767570] block mb-0.5">제주 → 서울 (출도)</span>
              <strong className="text-sm text-[#111111]">
                [{resolveAirline(savedSummary.jeju_to_seoul_airline, savedSummary.jeju_to_seoul_custom_airline)}]
              </strong>{' '}
              <span className="text-[#3D3C38]">
                {formatScheduleString(
                  resolveAirline(savedSummary.jeju_to_seoul_airline, savedSummary.jeju_to_seoul_custom_airline),
                  savedSummary.jeju_to_seoul_date,
                  savedSummary.jeju_to_seoul_flight_no,
                  savedSummary.jeju_to_seoul_hour,
                  savedSummary.jeju_to_seoul_minute
                )}
              </span>
            </div>
            <div>
              <span className="text-[#767570]">동반 자녀: </span>
              <strong className="text-[#111111]">{savedSummary.accompanying_children || '없음'}</strong>
            </div>
            <div>
              <span className="text-[#767570]">비고: </span>
              <strong className="text-[#111111]">{savedSummary.note || '-'}</strong>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
