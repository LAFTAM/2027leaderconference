import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '2026 세미나 안내 및 식사 신청',
  description: '2월 24일(수) ~ 27일(토) 세미나 일정, 식사 신청 및 내비게이션 안내',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body className="bg-slate-100 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
