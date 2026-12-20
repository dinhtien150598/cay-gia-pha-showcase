import eslintConfigPrettier from 'eslint-config-prettier';
import tseslint from 'typescript-eslint';
// eslint-config-prettier đặt CUỐI cùng — tắt mọi rule format của ESLint để Prettier phụ trách.
export default tseslint.config(...tseslint.configs.recommended, eslintConfigPrettier, {
  ignores: ['dist/**'],
});
