/**
 * lint-staged — chạy prettier trên file staged lúc pre-commit.
 * Bổ sung cho `pnpm format:check` trong CI, không thay thế: hook sửa file
 * staged trước khi commit, CI vẫn là đường phòng thủ cuối cùng.
 */
export default {
  '*.{js,jsx,mjs,cjs,ts,tsx,json,md,yml,yaml,css}': ['prettier --write'],
};
