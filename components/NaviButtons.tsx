'use client';

import React, { useEffect } from 'react';
import { MapPin, ArrowUpRight } from 'lucide-react';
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
      <div className="py-12 text-center text-sm text-[#767570] border border-[#E5E4DF] bg-[#FAF9F6]">
        등록된 길안내 목적지 정보가 없습니다.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {locations.map((loc, idx) => (
        <div
          key={loc.id}
          className="border border-[#E5E4DF] bg-white p-6 sm:p-7 transition hover:border-[#111111]"
        >
          <div className="flex flex-col gap-1.5 pb-5 border-b border-[#EFECE6]">
            <span className="text-[11px] font-medium tracking-widecaps text-[#767570] uppercase">
              DESTINATION 0{idx + 1} · WAYFINDING
            </span>
            <h3 className="text-xl sm:text-2xl font-normal tracking-editorial text-[#111111]">
              {loc.title}
            </h3>
            <p className="text-sm text-[#55544F] flex items-center gap-1.5 mt-1">
              <MapPin className="w-4 h-4 text-[#767570] shrink-0" />
              <span>{loc.address}</span>
            </p>
            {loc.note && (
              <p className="text-xs text-[#6E6D68] mt-2 bg-[#F5F4F0] px-3 py-1.5 inline-block self-start">
                {loc.note}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-5">
            <button
              type="button"
              onClick={() => openTmap(loc)}
              className="py-3 px-4 border border-[#111111] bg-[#111111] hover:bg-[#2B2B2B] text-white text-xs sm:text-sm font-normal tracking-wide flex items-center justify-between transition"
            >
              <span>T맵 길안내</span>
              <ArrowUpRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => openKakaoNavi(loc)}
              className="py-3 px-4 border border-[#D8D6D0] bg-[#FAF9F6] hover:border-[#111111] hover:bg-white text-[#111111] text-xs sm:text-sm font-normal tracking-wide flex items-center justify-between transition"
            >
              <span>카카오내비</span>
              <ArrowUpRight className="w-4 h-4 text-[#6E6D68]" />
            </button>
            <button
              type="button"
              onClick={() => openNaverMap(loc)}
              className="py-3 px-4 border border-[#D8D6D0] bg-[#FAF9F6] hover:border-[#111111] hover:bg-white text-[#111111] text-xs sm:text-sm font-normal tracking-wide flex items-center justify-between transition"
            >
              <span>네이버지도</span>
              <ArrowUpRight className="w-4 h-4 text-[#6E6D68]" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
