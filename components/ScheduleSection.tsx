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
    <div>
      <div className="flex flex-wrap gap-2 mb-4">
        {DAYS.map((day) => {
          const active = selectedDay === day.key;
          return (
            <button
              key={day.key}
              type="button"
              onClick={() => setSelectedDay(day.key)}
              className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-medium border transition ${
                active
                  ? 'bg-[#E8F0FE] border-[#D2E3FC] text-[#1967D2]'
                  : 'bg-white border-[#DADCE0] text-[#3C4043] hover:bg-[#F8F9FA]'
              }`}
            >
              {day.label}
            </button>
          );
        })}
      </div>

      <div className="divide-y divide-[#F1F3F4] border border-[#DADCE0] rounded-xl bg-white px-4">
        {filtered.length === 0 ? (
          <p className="text-center text-sm text-[#70757A] py-8">등록된 일정이 없습니다.</p>
        ) : (
          filtered.map((item) => (
            <div
              key={item.id}
              className="py-3.5 flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-4"
            >
              <div className="flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[#1A73E8] min-w-[125px]">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>{item.time_range}</span>
              </div>
              <div className="flex-1">
                <div className="font-medium text-[#202124] text-sm sm:text-base">{item.title}</div>
                <div className="flex flex-wrap gap-3 mt-1 text-xs text-[#5F6368]">
                  {item.location && (
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-[#70757A]" /> {item.location}
                    </span>
                  )}
                  {item.speaker && (
                    <span className="flex items-center gap-1">
                      <User className="w-3 h-3 text-[#70757A]" /> {item.speaker}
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
