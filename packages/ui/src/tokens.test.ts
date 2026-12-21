import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

function block(selector: string) {
  const match = css.split('}').map((part) => part.split('{')).find(([head]) => head?.trim() === selector);
  if (!match?.[1]) throw new Error(`missing ${selector} in tokens.css`);
  return Object.fromEntries([...match[1].matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value.trim()]));
}

const neutralLight = block(':root');
const neutralDark = { ...neutralLight, ...block("[data-mode='dark']") };
const dsaLight = { ...neutralLight, ...block("[data-theme='dsa']") };
const dsaDark = { ...neutralDark, ...block("[data-theme='dsa']"), ...block("[data-theme='dsa'][data-mode='dark']") };

const themes = { 'neutral light': neutralLight, 'neutral dark': neutralDark, 'dsa light': dsaLight, 'dsa dark': dsaDark };

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(foreground: string, background: string) {
  const [hi, lo] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (hi! + 0.05) / (lo! + 0.05);
}

// [text token, background token]: every pair that appears as text on a background.
const textPairs: [string, string][] = [
  ['ink', 'surface'], ['ink', 'surface-raised'],
  ['ink-muted', 'surface'], ['ink-muted', 'surface-raised'],
  ['brand-text', 'surface'], ['brand-text', 'surface-raised'], ['brand-text', 'brand-tint'],
  ['on-brand', 'brand-text'],
  ['ok-text', 'surface'], ['ok-text', 'surface-raised'], ['ok-text', 'ok-tint'],
  ['warn-text', 'surface'], ['warn-text', 'surface-raised'], ['warn-text', 'warn-tint'],
  ['danger-text', 'surface'], ['danger-text', 'surface-raised'], ['danger-text', 'danger-tint'],
];

describe('suite tokens', () => {
  it('defines every token as a hex colour in every theme and mode', () => {
    for (const [name, theme] of Object.entries(themes)) {
      for (const token of new Set(textPairs.flat().concat(['brand', 'line']))) expect(theme[token], `${name} ${token}`).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  for (const [name, theme] of Object.entries(themes)) {
    describe(name, () => {
      it.each(textPairs)('%s on %s meets 4.5:1', (foreground, background) => {
        expect(contrast(theme[foreground]!, theme[background]!)).toBeGreaterThanOrEqual(4.5);
      });
      it('keeps brand (large text and shapes) and line (borders) at 3:1 on the surface', () => {
        expect(contrast(theme.brand!, theme.surface!)).toBeGreaterThanOrEqual(3);
        expect(contrast(theme.line!, theme.surface!)).toBeGreaterThanOrEqual(3);
      });
    });
  }

  it('uses the DSA guide values in the dsa theme', () => {
    expect(dsaLight).toMatchObject({ brand: '#ec1f27', 'brand-text': '#db1d24', ink: '#231f20', 'ink-muted': '#605c5c', line: '#8c8989', surface: '#ffffff' });
    expect(dsaDark).toMatchObject({ surface: '#231f20', ink: '#ffffff', 'brand-text': '#f04c53' });
  });

  it('loads nothing from a remote origin', () => {
    expect(css).not.toMatch(/https?:|\/\//);
  });
});
