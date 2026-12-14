'use client';

import React, { useEffect } from 'react';
import { MapPin, ExternalLink } from 'lucide-react';
import { SeminarLocation } from '@/lib/supabase';

declare global {
  interface Window {
    Kakao?: any;
  }
}

export default function NaviButtons({ locations }: { locations: SeminarLocation[] }) {
  useEffect(() => {
    const kakaoKey = process.env.NEXT_PUBLIC_KAKAO_JS_KEY;
    if (!kakaoKey) return;

    const scriptId = 'kakao-js-sdk';
    if (!document.getElementById(scriptId)) {
      const script = document.createElement('script');
      script.id = scriptId;
      script.src = 'https://t1.kakaocdn.net/kakao_js_sdk/2.7.2/kakao.min.js';
      script.async = true;
      script.onload = () => {
        if (window.Kakao && !window.Kakao.isInitialized()) {
          window.Kakao.init(kakaoKey);
        }
      };
      document.head.appendChild(script);
    }
  }, []);

  const openTmap = (loc: SeminarLocation) => {
    const url = `tmap://route?goalname=${encodeURIComponent(loc.title)}&goalx=${loc.lng}&goaly=${loc.lat}`;
    window.location.href = url;
  };

  const openKakaoNavi = (loc: SeminarLocation) => {
    if (window.Kakao && window.Kakao.isInitialized() && window.Kakao.Navi) {
      window.Kakao.Navi.start({
        name: loc.title,
        x: loc.lng,
        y: loc.lat,
        coordType: 'wgs84',
      });
    } else {
      window.open(
        `https://map.kakao.com/link/to/${encodeURIComponent(loc.title)},${loc.lat},${loc.lng}`,
        '_blank'
      );
    }
  };

  const openNaverMap = (loc: SeminarLocation) => {
    const appName = typeof window !== 'undefined' ? window.location.hostname : 'seminar.app';
    const schemeUrl = `nmap://navigation?dlat=${loc.lat}&dlng=${loc.lng}&dname=${encodeURIComponent(loc.title)}&appname=${encodeURIComponent(appName)}`;
    const webFallback = `https://map.naver.com/v5/directions/-/${loc.lng},${loc.lat},${encodeURIComponent(loc.title)}/-/car`;

    const clickedAt = Date.now();
    window.location.href = schemeUrl;
    setTimeout(() => {
      if (Date.now() - clickedAt < 2000) {
        window.open(webFallback, '_blank');
      }
    }, 1500);
  };

  if (!locations.length) {
    return (
      <div className="py-6 text-center text-sm text-[#70757A]">
        등록된 목적지 정보가 없습니다.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {locations.map((loc) => (
        <div
          key={loc.id}
          className="p-4 rounded-xl bg-white border border-[#DADCE0] hover:shadow-google-sm transition"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 text-xs text-[#5F6368] mb-1">
                <span className="inline-block w-2 h-2 rounded-full bg-[#34A853]" />
                <span>목적지 길안내 · 내비게이션 바로가기</span>
              </div>
              <h3 className="text-lg font-medium text-[#1A0DAB]">{loc.title}</h3>
              <p className="text-sm text-[#4D5156] flex items-center gap-1.5 mt-1">
                <MapPin className="w-4 h-4 text-[#EA4335] shrink-0" />
                <span>{loc.address}</span>
              </p>
              {loc.note && (
                <p className="text-xs text-[#5F6368] mt-1.5 bg-[#F8F9FA] px-2.5 py-1 rounded-md inline-block">
                  {loc.note}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2 mt-4 pt-3 border-t border-[#F1F3F4]">
            <button
              type="button"
              onClick={() => openTmap(loc)}
              className="flex-1 min-w-[96px] py-2 px-3 rounded-full border border-[#DADCE0] bg-white hover:bg-[#F8F9FA] hover:border-[#4285F4] text-[#202124] text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 transition"
            >
              <span className="w-2 h-2 rounded-full bg-[#4285F4]" />
              <span>T맵</span>
              <ExternalLink className="w-3 h-3 text-[#70757A]" />
            </button>
            <button
              type="button"
              onClick={() => openKakaoNavi(loc)}
              className="flex-1 min-w-[96px] py-2 px-3 rounded-full border border-[#DADCE0] bg-white hover:bg-[#F8F9FA] hover:border-[#FBBC05] text-[#202124] text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 transition"
            >
              <span className="w-2 h-2 rounded-full bg-[#FBBC05]" />
              <span>카카오내비</span>
              <ExternalLink className="w-3 h-3 text-[#70757A]" />
            </button>
            <button
              type="button"
              onClick={() => openNaverMap(loc)}
              className="flex-1 min-w-[96px] py-2 px-3 rounded-full border border-[#DADCE0] bg-white hover:bg-[#F8F9FA] hover:border-[#34A853] text-[#202124] text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 transition"
            >
              <span className="w-2 h-2 rounded-full bg-[#34A853]" />
              <span>네이버지도</span>
              <ExternalLink className="w-3 h-3 text-[#70757A]" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
