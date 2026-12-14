# 2026 세미나 일정 및 식사 신청 웹 애플리케이션 (최대 200명 지원)

2월 24일(수) ~ 2월 27일(토) 세미나 운영을 위한 모바일 최적화 웹 프로젝트입니다.
Next.js(App Router)와 Supabase(PostgreSQL + Realtime)를 기반으로 제작되어 200명 동시 접속 시에도 데이터 충돌 없이 안정적으로 동기화됩니다.

## 주요 기능
1. **식사 신청 및 실시간 동기화 (2/24 저녁 ~ 2/27 점심, 총 6끼)**
   - 이름 + 휴대폰 뒤 4자리 기반의 간편 조회 및 수정 (`UPSERT` 방식 개별 레코드 동기화)
   - 관리자의 메뉴 수정 및 마감(Lock) 상태 실시간 반영
2. **관리자(ADMIN) 페이지 (`/admin`)**
   - PIN 번호 인증
   - 6개 식사 슬롯별 메뉴 수정 및 신청 마감 토글
   - 실시간 식수 집계 현황 및 전체 명단 CSV(엑셀 호환) 다운로드
   - 세미나 목적지(주소/좌표) 및 일자별 일정표 등록/수정
3. **내비게이션 앱 연동**
   - 관리자가 등록한 목적지 좌표를 바탕으로 **티맵(TMAP)**, **카카오내비**, **네이버지도** 앱 즉시 호출
4. **일자별 세미나 일정표**
   - 2/24(수) ~ 2/27(토) 탭 전환 방식 일정표 제공

---

## GitHub 업로드 및 Vercel 배포 방법

### 1. GitHub 리포지토리 생성 및 푸시
```bash
git init
git add .
git commit -m "Initial commit: Seminar portal"
git branch -M main
git remote add origin https://github.com/<사용자계정>/<리포지토리명>.git
git push -u origin main
```

### 2. Supabase 데이터베이스 설정
1. [Supabase](https://supabase.com)에서 새 프로젝트를 생성합니다.
2. **SQL Editor** 메뉴로 이동해 `supabase/schema.sql` 파일의 내용을 복사하여 실행합니다.
3. **Project Settings > API**에서 `Project URL`과 `anon public` 키를 복사합니다.

### 3. Vercel 배포
1. [Vercel](https://vercel.com)에서 GitHub 리포지토리를 Import 합니다.
2. **Environment Variables**에 `.env.example`을 참고하여 환경변수를 등록합니다.
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_KAKAO_JS_KEY` (선택: 카카오 개발자센터 JavaScript 키)
   - `NEXT_PUBLIC_ADMIN_PIN` (관리자 접속 비밀번호, 예: `2026`)
3. **Deploy**를 클릭하면 즉시 배포됩니다.
