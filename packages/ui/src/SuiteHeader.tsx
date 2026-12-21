import type { ReactNode } from 'react';

export type SuiteApp = { id: string; label: string; href: string };

export const defaultSuiteApps: readonly SuiteApp[] = [
  { id: 'directory', label: 'Directory', href: '/' },
  { id: 'forum', label: 'Forum', href: '/forum' },
  { id: 'chat', label: 'Chat', href: '/chat' },
  { id: 'meetings', label: 'Meetings', href: '/meetings' },
];

export type SuiteHeaderProps = {
  /** The deployment's organization name, for example "Metro DSA". */
  organizationName: string;
  /** App switcher entries, in display order. */
  apps: readonly SuiteApp[];
  /** `id` of the app being shown; its link gets `aria-current="page"`. */
  currentApp: string;
  /** Signed-in handle, or anything else the host app puts at the end of the header. */
  handle?: ReactNode;
  /** Accessible name of the app switcher landmark. */
  navLabel?: string;
};

export function SuiteHeader({ organizationName, apps, currentApp, handle, navLabel = 'Suite apps' }: SuiteHeaderProps) {
  return (
    <header className="dsa-suite-header">
      <p className="dsa-suite-header__org">{organizationName}</p>
      <nav className="dsa-suite-header__nav" aria-label={navLabel}>
        <ul className="dsa-suite-header__list">
          {apps.map((app) => (
            <li key={app.id}>
              <a className="dsa-suite-header__link" href={app.href} aria-current={app.id === currentApp ? 'page' : undefined}>{app.label}</a>
            </li>
          ))}
        </ul>
      </nav>
      {handle ? <span className="dsa-suite-header__handle">{handle}</span> : null}
    </header>
  );
}
