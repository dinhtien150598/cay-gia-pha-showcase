import Link from 'next/link';
import { Suspense } from 'react';
import { SiteNav } from '@/components/site-nav';
import { TreeWorkspace } from '@/components/tree/tree-workspace';
export default function TreePage() {
  return (
    <main className="mx-auto min-h-screen max-w-7xl px-6">
      <SiteNav
        right={
          <Link className="text-sm font-semibold text-emerald-900 hover:underline" href="/requests">
            Đề xuất
          </Link>
        }
      />
      <section className="py-8">
        <p className="text-xs font-bold tracking-[0.2em] text-emerald-800">CÂY GIA PHẢ</p>
        <h1 className="mt-2 font-serif text-4xl text-emerald-950">Các thế hệ</h1>
        <p className="mt-2 text-stone-600">
          Kéo để di chuyển, cuộn để phóng to/thu nhỏ, chọn một người để mở hồ sơ.
        </p>
      </section>
      <Suspense>
        <TreeWorkspace />
      </Suspense>
    </main>
  );
}
