'use client';

import React, { useEffect } from 'react';
import { Navigation, MapPin } from 'lucide-react';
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

  if (!locations.length) return null;

  return (
    <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
      <div className="flex items-center gap-2 mb-4">
        <Navigation className="w-5 h-5 text-blue-600" />
        <h2 className="text-lg font-bold text-slate-900">오시는 길 · 내비게이션 안내</h2>
      </div>

      <div className="space-y-4">
        {locations.map((loc) => (
          <div key={loc.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-bold text-slate-900 text-base">{loc.title}</h3>
                <p className="text-sm text-slate-600 flex items-center gap-1 mt-1">
                  <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>{loc.address}</span>
                </p>
                {loc.note && (
                  <p className="text-xs text-blue-600 mt-1 font-medium">※ {loc.note}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 mt-4">
              <button
                type="button"
                onClick={() => openTmap(loc)}
                className="py-2.5 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold transition text-center"
              >
                T맵 길안내
              </button>
              <button
                type="button"
                onClick={() => openKakaoNavi(loc)}
                className="py-2.5 px-3 rounded-lg bg-amber-400 hover:bg-amber-500 text-slate-900 text-xs sm:text-sm font-semibold transition text-center"
              >
                카카오내비
              </button>
              <button
                type="button"
                onClick={() => openNaverMap(loc)}
                className="py-2.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold transition text-center"
              >
                네이버지도
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
