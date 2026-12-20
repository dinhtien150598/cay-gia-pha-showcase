'use client';
import { Component, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

// Chặn crash render của React — thay màn hình TRẮNG bằng thông báo + nút tải lại trang.
type Props = { children: ReactNode };
type State = { error: Error | null };
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };
  static getDerivedStateFromError(error: Error): State {
    return { error };
  }
  componentDidCatch(error: Error) {
    console.error('[ErrorBoundary]', error);
  }
  render() {
    if (this.state.error)
      return (
        <main className="flex min-h-screen items-center justify-center px-6">
          <Card className="max-w-md p-8 text-center">
            <h1 className="font-serif text-2xl text-stone-800">Có lỗi khi hiển thị trang</h1>
            <p className="mt-2 break-words text-sm text-stone-600">{this.state.error.message}</p>
            <div className="mt-5 flex justify-center gap-2">
              <Button onClick={() => window.location.reload()}>Tải lại trang</Button>
              <Button variant="outline" onClick={() => (window.location.href = '/')}>
                Về trang chủ
              </Button>
            </div>
          </Card>
        </main>
      );
    return this.props.children;
  }
}
