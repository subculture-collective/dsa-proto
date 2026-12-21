import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SuiteHeader, defaultSuiteApps } from './index.js';

describe('SuiteHeader', () => {
  it('shows the organization, a labelled app switcher and the handle in order', () => {
    const html = renderToStaticMarkup(<SuiteHeader organizationName="Metro DSA" apps={defaultSuiteApps} currentApp="directory" handle="@alex.example" />);
    expect(html.indexOf('Metro DSA')).toBeLessThan(html.indexOf('<nav'));
    expect(html.indexOf('</nav>')).toBeLessThan(html.indexOf('@alex.example'));
    expect(html).toContain('<nav class="dsa-suite-header__nav" aria-label="Suite apps">');
    const positions = ['Directory', 'Forum', 'Chat', 'Meetings'].map((label) => html.indexOf(`>${label}</a>`));
    expect(positions.every((position) => position > 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  });

  it('marks only the current app with aria-current="page"', () => {
    const html = renderToStaticMarkup(<SuiteHeader organizationName="Metro DSA" apps={defaultSuiteApps} currentApp="forum" />);
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toMatch(/href="\/forum" aria-current="page">Forum</);
  });

  it('takes links, labels and the nav label from props, and omits the empty handle slot', () => {
    const html = renderToStaticMarkup(<SuiteHeader organizationName="Org" navLabel="Apps" apps={[{ id: 'a', label: 'Alpha', href: 'https://a.example/' }, { id: 'b', label: 'Beta', href: 'https://b.example/' }]} currentApp="b" />);
    expect(html).toContain('aria-label="Apps"');
    expect(html).toContain('href="https://a.example/">Alpha<');
    expect(html).toMatch(/href="https:\/\/b.example\/" aria-current="page">Beta</);
    expect(html).not.toContain('__handle');
  });
});
