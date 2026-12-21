import { cpSync, mkdirSync, readdirSync } from 'node:fs';

mkdirSync('dist', { recursive: true });
for (const file of readdirSync('src').filter((name) => name.endsWith('.css'))) cpSync(`src/${file}`, `dist/${file}`);
