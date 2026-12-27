import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { include: ['tests/**/*.test.ts'] }, resolve: { alias: { '@react-native-async-storage/async-storage': new URL('./tests/no-storage.ts', import.meta.url).pathname } } });
