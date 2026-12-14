'use client';

import React, { useState } from 'react';
import { Clock, MapPin, User } from 'lucide-react';
import { SeminarSchedule } from '@/lib/supabase';

const DAYS = [
  { key: '24', label: '2/24 (수)' },
  { key: '25', label: '2/25 (목)' },
  { key: '26', label: '2/26 (금)' },
  { key: '27', label: '2/27 (토)' },
];

export default function ScheduleSection({ schedules }: { schedules: SeminarSchedule[] }) {
  const [selectedDay, setSelectedDay] = useState<string>('24');

  const filtered = schedules
    .filter((s) => s.day_key === selectedDay)
    .sort((a, b) => a.sort_order - b.sort_order);

  return (
    <div className="space-y-5">
      {/* 더현대 서울 에디토리얼 날짜 필터 */}
      <div className="flex flex-wrap gap-2">
        {DAYS.map((day) => {
          const active = selectedDay === day.key;
          return (
            <button
              key={day.key}
              type="button"
              onClick={() => setSelectedDay(day.key)}
              className={`px-4 py-2 text-xs sm:text-sm tracking-wide transition border ${
                active
                  ? 'bg-[#111111] border-[#111111] text-white font-medium'
                  : 'bg-[#FAF9F6] border-[#E5E4DF] text-[#55544F] hover:border-[#111111] hover:text-[#111111]'
              }`}
            >
              {day.label}
            </button>
          );
        })}
      </div>

      {/* 타임테이블 리스트 */}
      <div className="border-t border-[#E5E4DF] divide-y divide-[#EFECE6] bg-white">
        {filtered.length === 0 ? (
          <p className="text-center text-sm text-[#767570] py-12">등록된 일정이 없습니다.</p>
        ) : (
          filtered.map((item) => (
            <div
              key={item.id}
              className="py-4 px-1 flex flex-col sm:flex-row sm:items-baseline gap-1.5 sm:gap-6 hover:bg-[#FAF9F6] transition"
            >
              <div className="flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[#111111] min-w-[130px] tabular-nums">
                <Clock className="w-3.5 h-3.5 text-[#767570] shrink-0" />
                <span>{item.time_range}</span>
              </div>
              <div className="flex-1">
                <div className="font-normal text-[#111111] text-sm sm:text-base tracking-editorial">
                  {item.title}
                </div>
                <div className="flex flex-wrap gap-4 mt-1.5 text-xs text-[#767570]">
                  {item.location && (
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3 h-3" /> {item.location}
                    </span>
                  )}
                  {item.speaker && (
                    <span className="flex items-center gap-1">
                      <User className="w-3 h-3" /> {item.speaker}
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
