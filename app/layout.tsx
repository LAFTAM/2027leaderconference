import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '2027 리더 컨퍼런스',
  description: '2027 리더 컨퍼런스 항공편 체크, 일정표, 식사 신청 및 길안내',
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
