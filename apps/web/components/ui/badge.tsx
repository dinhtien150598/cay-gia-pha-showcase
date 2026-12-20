import { cn } from '@/lib/utils';

// Pill trạng thái/vai trò — truyền cặp class theo trạng thái từ trang (màu do trang quyết).
export function Badge({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold', className)}>
      {children}
    </span>
  );
}
