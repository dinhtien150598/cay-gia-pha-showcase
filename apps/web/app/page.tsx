import {
  ArrowRight,
  BellRing,
  CalendarDays,
  ClipboardCheck,
  Network,
  Search,
  Users,
} from 'lucide-react';
import { SiteNav } from '@/components/site-nav';
import { UpcomingEventsWidget } from '@/components/upcoming-events-widget';
import { Card } from '@/components/ui/card';
export default function Home() {
  const items = [
    {
      icon: Network,
      title: 'Cây gia phả',
      text: 'Khám phá các nhánh họ và câu chuyện nối tiếp qua nhiều thế hệ.',
      href: '/tree',
    },
    {
      icon: CalendarDays,
      title: 'Lịch dòng họ',
      text: 'Nhớ ngày giỗ (tự quy đổi âm lịch), sinh nhật, họp họ và RSVP.',
      href: '/calendar',
    },
    {
      icon: BellRing,
      title: 'Thông báo & nhắc lịch',
      text: 'Nhận lời nhắc trong app và email trước các dịp quan trọng.',
      href: '/notifications',
    },
    {
      icon: ClipboardCheck,
      title: 'Đề xuất & duyệt',
      text: 'Thành viên đề xuất, quản trị duyệt thay đổi dữ liệu phả hệ.',
      href: '/requests',
    },
    {
      icon: Users,
      title: 'Thành viên',
      text: 'Mời người thân qua email, phân vai quản trị/biên tập/thành viên.',
      href: '/admin/members',
    },
  ];
  return (
    <main className="mx-auto min-h-screen max-w-6xl px-6">
      <SiteNav />
      <section className="py-20 md:py-28">
        <p className="text-xs font-bold tracking-[0.2em] text-emerald-800">
          KHÔNG GIAN RIÊNG CỦA DÒNG HỌ
        </p>
        <h1 className="mt-4 max-w-3xl font-serif text-5xl leading-none tracking-tight text-emerald-950 md:text-7xl">
          Gìn giữ gốc rễ.
          <br />
          Kết nối các thế hệ.
        </h1>
        <p className="mt-6 max-w-xl text-lg leading-8 text-stone-600">
          Một nơi kín đáo để cùng nhau viết lại gia phả, lưu ký ức và không bỏ lỡ ngày quan trọng
          của gia đình.
        </p>
        <a
          className="mt-8 inline-flex items-center gap-2 rounded-lg bg-emerald-800 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-900"
          href="/tree"
        >
          Khám phá cây gia phả <ArrowRight size={16} />
        </a>
      </section>
      <section className="grid gap-4 pb-16 md:grid-cols-3">
        {items.map(({ icon: Icon, title, text, href }) => (
          <a key={title} href={href}>
            <Card className="h-full p-6 transition hover:-translate-y-1 hover:border-emerald-800/30">
              <Icon className="mb-5 text-emerald-800" />
              <h2 className="font-serif text-2xl">{title}</h2>
              <p className="mt-2 text-sm leading-6 text-stone-600">{text}</p>
              <span className="mt-5 inline-block text-sm font-bold text-emerald-800">
                Xem thêm →
              </span>
            </Card>
          </a>
        ))}
      </section>
      <section className="mx-auto max-w-3xl pb-16">
        <UpcomingEventsWidget />
      </section>
    </main>
  );
}
