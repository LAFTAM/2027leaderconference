# 세미나 일정 및 식사 신청 웹 애플리케이션 (v3.0)

최대 200명 동시 접속 및 실시간 동기화를 지원하는 세미나 안내/신청 웹 포털입니다.

## v3.0 업데이트 사항
1. **DB 연결 상태 표시 및 동기화 체크 버튼 추가:** 메인 화면과 관리자 대시보드 상단에서 실시간 동기화 상태 및 마지막 동기화 시각 확인 가능
2. **Vercel-Supabase 연동 환경변수 자동 감지:** 접두사(`SEMINAR_`, `STORAGE_` 등)가 붙은 환경변수도 자동 인식하여 `Load failed` 오류 방지
3. **ADMIN 비밀번호 변경 & 제목/기간 수정 & 드롭다운 메뉴:** 모두 포함

## 적용 방법
1. Vercel 대시보드 > **Settings > Environment Variables**에서 `NEXT_PUBLIC_SUPABASE_URL`과 `NEXT_PUBLIC_SUPABASE_ANON_KEY`가 올바른지 확인합니다.
2. 압축 해제한 전체 파일을 GitHub 리포지토리에 덮어쓰기 업로드하면 Vercel이 자동 배포합니다.
