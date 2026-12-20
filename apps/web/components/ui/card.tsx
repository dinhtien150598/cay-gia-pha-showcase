import { cn } from '@/lib/utils';
import type { HTMLAttributes } from 'react';
export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('rounded-2xl border border-stone-200 bg-white shadow-sm', className)}
      {...props}
    />
  );
}
