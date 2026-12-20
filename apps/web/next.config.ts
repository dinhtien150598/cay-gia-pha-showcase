import type { NextConfig } from 'next';
const nextConfig: NextConfig = {
  // Standalone để đóng gói Docker production (copy .next/standalone + static + public).
  output: 'standalone',
  // Đường dẫn cũ (trước khi tách vùng /admin) — giữ link cũ không chết.
  async redirects() {
    return [
      { source: '/members', destination: '/admin/members', permanent: false },
      { source: '/history', destination: '/admin/history', permanent: false },
    ];
  },
  // Dev: ảnh /uploads nằm ở API (:3001) — rewrite để <img src="/uploads/..."> không 404.
  // Production không cần: Caddy đã route /uploads/* → api trước khi tới Next.
  async rewrites() {
    if (process.env.NODE_ENV === 'production') return [];
    return [{ source: '/uploads/:path*', destination: 'http://localhost:3001/uploads/:path*' }];
  },
};
export default nextConfig;
