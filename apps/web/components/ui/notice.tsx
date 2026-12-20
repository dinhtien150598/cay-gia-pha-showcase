import { cn } from '@/lib/utils';

// Banner thông báo lỗi/thành công — thay các div bg-red-50/bg-emerald-50 lặp lại.
export function Notice({
  tone = 'error',
  children,
  className,
}: {
  tone?: 'error' | 'success';
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <p
      className={cn(
        'rounded-lg px-3 py-2 text-sm',
        tone === 'error' ? 'bg-red-50 text-red-800' : 'bg-emerald-50 text-emerald-900',
        className,
      )}
    >
      {children}
    </p>
  );
}
