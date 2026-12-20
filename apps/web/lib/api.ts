// Fetch wrapper duy nhất để gọi API — tự gắn JWT. Đừng gọi fetch trực tiếp trong page.
// Type hợp đồng nằm ở @cay-gia-pha/shared (nguồn duy nhất cho cả API lẫn web).
import type { SessionUser } from '@cay-gia-pha/shared';
export type { SessionUser };
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? '/api'; // production: same-origin qua Caddy; dev đặt ở .env.development
const TOKEN_KEY = 'cay-gia-pha-token';
const REFRESH_KEY = 'cay-gia-pha-refresh-token';
const USER_KEY = 'cay-gia-pha-user';
// "Ghi nhớ đăng nhập": bật → localStorage (sống qua lần tắt trình duyệt, refresh 30 ngày);
// tắt → sessionStorage (đóng tab là hết phiên). Đọc luôn soi cả hai kho.
const storages = (): Storage[] => {
  const list: Storage[] = [];
  try {
    list.push(localStorage, sessionStorage);
  } catch {
    /* chế độ riêng tư */
  }
  return list;
};
const storageGet = (key: string): string | null => {
  for (const storage of storages()) {
    const value = storage.getItem(key);
    if (value) return value;
  }
  return null;
};
const storageSet = (key: string, value: string, remember: boolean) => {
  const target = remember ? localStorage : sessionStorage;
  try {
    target.setItem(key, value);
  } catch {
    /* bỏ qua */
  }
};
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}
// Đọc JWT payload mà không cần thư viện (base64url decode phần giữa).
function jwtExpiry(token: string): number {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return Number(JSON.parse(atob(payload)).exp ?? 0);
  } catch {
    return 0;
  }
}
// Khi token tồn tại ở CẢ HAI kho (phiên cũ còn sót), luôn lấy token CÒN HẠN DÀI HƠN —
// triệt tiêu trạng thái "token chết trong localStorage che token sống" (bug owner gặp).
function pickFreshest(key: string): string | null {
  let best: string | null = null;
  let bestExp = -1;
  for (const storage of storages()) {
    const value = storage.getItem(key);
    if (!value) continue;
    const exp = jwtExpiry(value);
    if (exp >= bestExp) {
      best = value;
      bestExp = exp;
    }
  }
  return best;
}
export function getToken(): string | null {
  try {
    return pickFreshest(TOKEN_KEY);
  } catch {
    return null;
  }
}
function getRefreshToken(): string | null {
  try {
    return pickFreshest(REFRESH_KEY);
  } catch {
    return null;
  }
}
export function setSession(
  token: string,
  refreshToken: string,
  user: SessionUser,
  remember = true,
) {
  // Ghi vào kho theo lựa chọn và DỌN kho đối diện — tránh token cũ ở kho kia
  // che token mới (người dùng login nhiều lần từng bị đá ra login oan vì lý do này).
  const target = remember ? localStorage : sessionStorage;
  const other = remember ? sessionStorage : localStorage;
  try {
    target.setItem(TOKEN_KEY, token);
    target.setItem(REFRESH_KEY, refreshToken);
    target.setItem(USER_KEY, JSON.stringify(user));
    for (const key of [TOKEN_KEY, REFRESH_KEY, USER_KEY]) other.removeItem(key);
  } catch {
    /* chế độ riêng tư: bỏ qua */
  }
}
/** Cập nhật user trong kho hiện có (sau khi đổi avatar/tên) — giữ đúng storage nơi session đang sống. */
export function updateStoredUser(user: SessionUser) {
  for (const storage of storages()) {
    if (storage.getItem(USER_KEY)) storage.setItem(USER_KEY, JSON.stringify(user));
  }
}
export function getSessionUser(): SessionUser | null {
  try {
    const raw = storageGet(USER_KEY);
    return raw ? (JSON.parse(raw) as SessionUser) : null;
  } catch {
    return null;
  }
}
export function clearSession() {
  for (const key of [TOKEN_KEY, REFRESH_KEY, USER_KEY]) {
    try {
      localStorage.removeItem(key);
      sessionStorage.removeItem(key);
    } catch {
      /* bỏ qua */
    }
  }
}
// Đổi refreshToken lấy accessToken mới — single-flight để nhiều request 401 cùng lúc chỉ refresh 1 lần.
// Thử TỪNG kho (localStorage trước, sessionStorage sau): tự hồi phục trạng thái token cũ
// ở một kho che token mới ở kho kia; token chết bị gỡ khỏi kho của nó.
let refreshing: Promise<string | null> | null = null;
function refreshAccessToken(): Promise<string | null> {
  refreshing ??= (async () => {
    for (const storage of storages()) {
      const refreshToken = storage.getItem(REFRESH_KEY);
      if (!refreshToken) continue;
      try {
        const response = await fetch(`${API_URL}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        });
        if (!response.ok) {
          if (response.status === 401) {
            // refresh token này đã chết — gỡ khỏi kho của nó rồi thử kho kế
            try {
              storage.removeItem(REFRESH_KEY);
              storage.removeItem(TOKEN_KEY);
            } catch {
              /* bỏ qua */
            }
          }
          continue; // lỗi máy chủ (5xx) → giữ token, thử kho kế
        }
        const data = (await response.json()) as { accessToken: string; refreshToken: string };
        try {
          storage.setItem(TOKEN_KEY, data.accessToken);
          storage.setItem(REFRESH_KEY, data.refreshToken);
          const other = storage === localStorage ? sessionStorage : localStorage;
          for (const key of [TOKEN_KEY, REFRESH_KEY]) other.removeItem(key); // dọn kho đối diện
        } catch {
          /* bỏ qua */
        }
        return data.accessToken;
      } catch {
        continue; // mạng/API lỗi — thử kho kế
      }
    }
    return null;
  })().finally(() => {
    // nhả khóa ở microtask sau để các request đang chờ vẫn nhận được cùng kết quả.
    setTimeout(() => {
      refreshing = null;
    }, 0);
  });
  return refreshing;
}
export async function api<T>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  const call = (token: string | null) =>
    fetch(`${API_URL}${path}`, {
      method: options.method ?? 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  let response = await call(getToken());
  // Access hết hạn (15 phút) → tự refresh ngầm rồi thử lại đúng 1 lần; người dùng không hay biết.
  if (response.status === 401 && !path.startsWith('/auth/')) {
    const newToken = await refreshAccessToken();
    if (newToken) response = await call(newToken);
  }
  if (!response.ok) {
    const payload = await response
      .json()
      .catch(() => ({ message: 'Lỗi không xác định từ máy chủ.' }));
    throw new ApiError(
      response.status,
      Array.isArray(payload.message)
        ? payload.message.join(', ')
        : String(payload.message ?? 'Lỗi không xác định.'),
    );
  }
  return response.json() as Promise<T>;
}
// Upload multipart — KHÔNG set Content-Type để trình duyệt tự sinh boundary.
export async function apiUpload<T>(path: string, file: File): Promise<T> {
  const token = getToken();
  const form = new FormData();
  form.append('file', file);
  const response = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  });
  if (!response.ok) {
    const payload = await response
      .json()
      .catch(() => ({ message: 'Lỗi không xác định từ máy chủ.' }));
    throw new ApiError(
      response.status,
      Array.isArray(payload.message)
        ? payload.message.join(', ')
        : String(payload.message ?? 'Lỗi không xác định.'),
    );
  }
  return response.json() as Promise<T>;
}
// Tải file từ API (backup JSON…) — fetch blob rồi kích download, giữ JWT.
export async function apiDownload(path: string, fallbackName = 'tai-xuong.json'): Promise<string> {
  const token = getToken();
  const response = await fetch(`${API_URL}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => ({ message: 'Lỗi không xác định.' }));
    throw new ApiError(
      response.status,
      Array.isArray(payload.message)
        ? payload.message.join(', ')
        : String(payload.message ?? 'Lỗi không xác định.'),
    );
  }
  const disposition = response.headers.get('Content-Disposition') ?? '';
  const match = /filename="([^"]+)"/.exec(disposition);
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = match?.[1] ?? fallbackName;
  anchor.click();
  URL.revokeObjectURL(url);
  return anchor.download;
}
