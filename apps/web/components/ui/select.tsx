'use client';
// Các primitive UI dùng chung — mọi trang/form dựng từ đây để đồng bộ khuôn.
import { cn } from '@/lib/utils';

export function Select({ className, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        'rounded-lg border border-emerald-800/20 bg-white px-3 py-2 text-sm text-stone-800 outline-none focus:border-emerald-800',
        className,
      )}
      {...props}
    />
  );
}
