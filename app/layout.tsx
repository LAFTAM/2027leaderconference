import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'THE HYUNDAI SEOUL · 세미나 포털',
  description: '세미나 일정표, 식사 신청 및 길안내 내비게이션 연결',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body className="bg-white text-[#111111] antialiased selection:bg-[#111111] selection:text-white">
        {children}
      </body>
    </html>
  );
}
