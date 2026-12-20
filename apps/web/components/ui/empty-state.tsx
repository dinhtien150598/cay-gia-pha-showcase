import { Card } from '@/components/ui/card';

// Card trống/trạng thái chưa có dữ liệu — dùng thay các Card p-10 text-center lặp lại.
export function EmptyState({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <Card className="mb-16 p-10 text-center text-stone-600">
      {title && <h2 className="font-serif text-2xl text-stone-800">{title}</h2>}
      <div className={title ? 'mt-2' : ''}>{children}</div>
    </Card>
  );
}
