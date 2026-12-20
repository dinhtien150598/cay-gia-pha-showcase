import './styles.css';
import type { Metadata } from 'next';
import { ErrorBoundary } from '@/components/error-boundary';
export const metadata: Metadata = {
  title: 'Cây Gia Phả',
  description: 'Không gian riêng của dòng họ',
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi">
      <body>
        <ErrorBoundary>{children}</ErrorBoundary>
      </body>
    </html>
  );
}
