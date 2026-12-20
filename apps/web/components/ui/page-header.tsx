// Đầu trang chuẩn: eyebrow chữ nhỏ + tiêu đề serif + nội dung phải (select dòng họ, nút…).
export function PageHeader({
  eyebrow,
  title,
  right,
}: {
  eyebrow: string;
  title: string;
  right?: React.ReactNode;
}) {
  return (
    <section className="py-8">
      <p className="text-xs font-bold tracking-[0.2em] text-emerald-800">{eyebrow}</p>
      <h1 className="mt-2 font-serif text-4xl text-emerald-950">{title}</h1>
      {right}
    </section>
  );
}
