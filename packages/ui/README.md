# Suite UI

`@dsaslate/ui` holds the look and navigation shared by the DSA Slate apps: design tokens, a Tailwind v4 theme, and a React header with an app switcher. It is ESM-only and has no runtime dependency except the self-hosted Roboto Slab font; it loads no remote fonts, stylesheets or scripts.

## Use

```css
/* app stylesheet */
@import 'tailwindcss';
@import '@dsaslate/ui/styles.css';  /* font, tokens, header styles */
@import '@dsaslate/ui/theme.css';   /* Tailwind utilities: bg-surface, text-ink, text-brand-text, font-heading, ... */
```

```tsx
import { SuiteHeader, defaultSuiteApps } from '@dsaslate/ui';

<SuiteHeader
  organizationName="Metro DSA"
  apps={defaultSuiteApps}        // or your own { id, label, href }[]
  currentApp="directory"
  handle="@alex.example"         // optional
/>
```

The header shows the organization name, an app switcher in a labelled `nav` landmark (the current app gets `aria-current="page"`) and the optional handle. The organization name, links, labels and current app all come from props. `defaultSuiteApps` is Directory · Forum · Chat · Meetings with relative links.

## Themes

Tokens are CSS custom properties from `@dsaslate/ui/tokens.css` (included by `styles.css`). Set attributes on `<html>`:

| Attribute | Values | Default |
|---|---|---|
| `data-theme` | `dsa` | neutral theme |
| `data-mode` | `dark` | light |

Only the neutral theme is the default: grey surfaces and one blue accent. The `dsa` theme uses the DSA National Design Committee's palette (`--brand` `#EC1F27` for large or bold text and shapes only, `--brand-text` `#DB1D24` for normal-size red text, `--ink` `#231F20`, `--ink-muted` `#605C5C`, `--line` `#8C8989` for borders only, plus `#F04C53` red text on `#231F20` in dark mode). Each deployment chooses its theme; another organization adds its own block of the same tokens.

Every text and background pair the tokens define meets WCAG AA (4.5:1) in all four theme and mode combinations. `src/tokens.test.ts` computes them.

## Type

Headings use Roboto Slab (variable, Apache-2.0) through `@fontsource-variable/roboto-slab`, bundled from `node_modules`. Body text uses the system sans stack with Helvetica first (`--type-body`).

## Not included

The DSA logo and the licensed DSA fonts (Manifold DSA, Styrene, Klima) are not part of this package: the DSA brand guide limits them to official DSA business and this repository is public. A deployment that holds the right supplies them itself, for example on sign-in and landing pages.

The GPL-3.0-only source is in [`dsa-proto`](https://git.subcult.tv/patrickfanella/dsa-proto/src/branch/main/packages/ui). Publishing happens from a `ui-v<version>` tag.
