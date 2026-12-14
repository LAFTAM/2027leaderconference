'use client';

import React, { useState } from 'react';
import { Calendar, Clock, MapPin, User } from 'lucide-react';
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
    <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
      <div className="flex items-center gap-2 mb-4">
        <Calendar className="w-5 h-5 text-blue-600" />
        <h2 className="text-lg font-bold text-slate-900">세미나 일정표</h2>
      </div>

      {/* 일자별 탭 */}
      <div className="grid grid-cols-4 gap-1.5 bg-slate-100 p-1 rounded-xl mb-4">
        {DAYS.map((day) => (
          <button
            key={day.key}
            type="button"
            onClick={() => setSelectedDay(day.key)}
            className={`py-2 text-xs sm:text-sm font-semibold rounded-lg transition ${
              selectedDay === day.key
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {day.label}
          </button>
        ))}
      </div>

      {/* 타임테이블 리스트 */}
      <div className="divide-y divide-slate-100">
        {filtered.length === 0 ? (
          <p className="text-center text-sm text-slate-400 py-8">등록된 일정이 없습니다.</p>
        ) : (
          filtered.map((item) => (
            <div key={item.id} className="py-3.5 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
              <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-blue-600 min-w-[125px]">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>{item.time_range}</span>
              </div>
              <div className="flex-1">
                <div className="font-semibold text-slate-900 text-sm sm:text-base">{item.title}</div>
                <div className="flex flex-wrap gap-3 mt-1 text-xs text-slate-500">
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
    </section>
  );
}
