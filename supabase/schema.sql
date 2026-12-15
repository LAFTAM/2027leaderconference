CREATE TABLE IF NOT EXISTS public.seminar_settings (
  id INT PRIMARY KEY DEFAULT 1,
  badge_text TEXT NOT NULL DEFAULT '2026. 02. 24(수) — 02. 27(토)',
  main_title TEXT NOT NULL DEFAULT '2027 리더 컨퍼런스',
  sub_title TEXT NOT NULL DEFAULT '항공편 체크 · 일정표 · 식사 신청 · 길안내',
  admin_pin TEXT NOT NULL DEFAULT '1234',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO public.seminar_settings (id, badge_text, main_title, sub_title, admin_pin)
VALUES (1, '2026. 02. 24(수) — 02. 27(토)', '2027 리더 컨퍼런스', '항공편 체크 · 일정표 · 식사 신청 · 길안내', '1234')
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.participants (
  user_key TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  cell_corps TEXT DEFAULT '',
  cell_group TEXT DEFAULT '',
  phone TEXT NOT NULL,
  phone_last4 TEXT NOT NULL,
  seoul_to_jeju_airline TEXT DEFAULT '',
  seoul_to_jeju_schedule TEXT DEFAULT '',
  jeju_to_seoul_airline TEXT DEFAULT '',
  jeju_to_seoul_schedule TEXT DEFAULT '',
  airport_transfer TEXT DEFAULT '',
  airport_arrival TEXT DEFAULT '',
  airport_departure TEXT DEFAULT '',
  accompanying_children TEXT DEFAULT '',
  note TEXT DEFAULT '',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.participants ADD COLUMN IF NOT EXISTS cell_corps TEXT DEFAULT '';
ALTER TABLE public.participants ADD COLUMN IF NOT EXISTS seoul_to_jeju_airline TEXT DEFAULT '';
ALTER TABLE public.participants ADD COLUMN IF NOT EXISTS seoul_to_jeju_schedule TEXT DEFAULT '';
ALTER TABLE public.participants ADD COLUMN IF NOT EXISTS jeju_to_seoul_airline TEXT DEFAULT '';
ALTER TABLE public.participants ADD COLUMN IF NOT EXISTS jeju_to_seoul_schedule TEXT DEFAULT '';
ALTER TABLE public.participants ADD COLUMN IF NOT EXISTS airport_transfer TEXT DEFAULT '';
ALTER TABLE public.participants ADD COLUMN IF NOT EXISTS accompanying_children TEXT DEFAULT '';

CREATE TABLE IF NOT EXISTS public.meal_registrations (
  user_key TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone_last4 TEXT NOT NULL,
  meals JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.meal_configs (
  slot_key TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  menu TEXT NOT NULL DEFAULT '메뉴 A, 메뉴 B',
  is_locked BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INT NOT NULL DEFAULT 10
);

INSERT INTO public.meal_configs (slot_key, label, menu, is_locked, sort_order) VALUES
  ('24_dinner', '2/24(수) 저녁식사', '제육볶음 정식, 황태해장국, 고등어구이 정식', FALSE, 1),
  ('25_lunch',  '2/25(목) 점심식사', '소불고기 전골, 산채비빔밥, 갈비탕', FALSE, 2),
  ('25_dinner', '2/25(목) 저녁식사', '흑돼지 바비큐, 해물전골, 치킨스테이크', FALSE, 3),
  ('26_lunch',  '2/26(금) 점심식사', '전복뚝배기, 몸국 정식, 돈가스 정식', FALSE, 4),
  ('26_dinner', '2/26(금) 저녁식사', '닭갈비 철판볶음, 소갈비찜 정식', FALSE, 5),
  ('27_lunch',  '2/27(토) 점심식사', '수제 떡갈비 정식, 해물칼국수', FALSE, 6)
ON CONFLICT (slot_key) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.seminar_locations (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  address TEXT NOT NULL,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  note TEXT
);

INSERT INTO public.seminar_locations (id, title, address, lat, lng, note) VALUES
  (1, '제주 세미나 본관', '제주특별자치도 제주시 첨단로 242', 33.4507, 126.5706, '제주공항 차량 약 25분 소요')
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.seminar_schedules (
  id SERIAL PRIMARY KEY,
  day_key TEXT NOT NULL,
  time_range TEXT NOT NULL,
  title TEXT NOT NULL,
  location TEXT,
  speaker TEXT,
  sort_order INT NOT NULL DEFAULT 0
);

INSERT INTO public.seminar_schedules (day_key, time_range, title, location, speaker, sort_order) VALUES
  ('24', '14:00 - 15:00', '제주 도착 및 숙소 배정', '본관 1층 로비', '운영팀', 1),
  ('24', '15:00 - 17:30', '오프닝 및 기조강연', '대강당', '김대표', 2),
  ('24', '18:00 - 19:30', '저녁식사 및 네트워킹', '식당동', '', 3),
  ('25', '09:30 - 12:00', '오전 세션 I: 핵심 전략 워크숍', '대강당', '이본부장', 1),
  ('25', '12:00 - 13:30', '점심식사', '식당동', '', 2),
  ('25', '14:00 - 17:30', '분과별 토의 및 실습', '소회의실 A/B/C', '각 분과장', 3),
  ('26', '09:30 - 12:00', '오전 세션 II: 사례 발표', '대강당', '박팀장', 1),
  ('26', '12:00 - 13:30', '점심식사', '식당동', '', 2),
  ('26', '14:00 - 17:00', '제주 현장 탐방', '집결지: 본관 앞', '안내팀', 3),
  ('27', '09:30 - 11:30', '종합 정리 및 폐회식', '대강당', '전체', 1),
  ('27', '12:00 - 13:30', '점심식사 후 공항 이동', '식당동', '', 2);

ALTER TABLE public.seminar_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meal_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meal_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seminar_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seminar_schedules ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'seminar_settings' AND policyname = 'Public access seminar_settings') THEN
    CREATE POLICY "Public access seminar_settings" ON public.seminar_settings FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'participants' AND policyname = 'Public access participants') THEN
    CREATE POLICY "Public access participants" ON public.participants FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'meal_registrations' AND policyname = 'Public access meal_registrations') THEN
    CREATE POLICY "Public access meal_registrations" ON public.meal_registrations FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'meal_configs' AND policyname = 'Public access meal_configs') THEN
    CREATE POLICY "Public access meal_configs" ON public.meal_configs FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'seminar_locations' AND policyname = 'Public access seminar_locations') THEN
    CREATE POLICY "Public access seminar_locations" ON public.seminar_locations FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'seminar_schedules' AND policyname = 'Public access seminar_schedules') THEN
    CREATE POLICY "Public access seminar_schedules" ON public.seminar_schedules FOR ALL USING (true) WITH CHECK (true);
  END IF;
END $$;

DO $$
BEGIN
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.seminar_settings; EXCEPTION WHEN duplicate_object THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.participants; EXCEPTION WHEN duplicate_object THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.meal_registrations; EXCEPTION WHEN duplicate_object THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.meal_configs; EXCEPTION WHEN duplicate_object THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.seminar_locations; EXCEPTION WHEN duplicate_object THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.seminar_schedules; EXCEPTION WHEN duplicate_object THEN NULL; END;
END $$;

NOTIFY pgrst, 'reload schema';
