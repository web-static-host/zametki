import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
export default defineConfig({
    plugins: [react()],
    resolve: {
        alias: {
            '@': path.resolve(__dirname, './src'),
        },
    },
    build: {
        outDir: 'dist',
        sourcemap: false,
        // Транспилируем современный синтаксис (?. ?? и т.п.) в эквивалент для старых WebView.
        // es2019 покрывает Chrome 70+; на новых WebView влияния на быстродействие нет
        // (V8 одинаково оптимизирует и нативный, и транспилированный код).
        target: 'es2019',
    },
    server: {
        host: true,
        port: 5173,
    },
});
