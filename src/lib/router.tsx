import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

/**
 * Small dependency-free History-API router with clean, crawlable URLs (`/products/wedding-cards`).
 *
 * Links shared before the move to path routing look like `/#/preview/<token>`; they are rewritten to
 * the matching path on load (`migrateLegacyHash`), so every previously sent customer link keeps working.
 * Hosting must serve `index.html` for unknown paths (see `vercel.json`; Vite's dev server does this).
 */

export type RouterValue = {
  path: string;
  segments: string[];
  query: URLSearchParams;
  navigate: (to: string, options?: { replace?: boolean }) => void;
};

const RouterContext = createContext<RouterValue | null>(null);

/** Demo builds (VITE_DEMO=1) keep the address in memory so the app works inside an embedded page. */
const DEMO = import.meta.env.VITE_DEMO === '1';
let demoLocation = { path: '/', search: '' };

const normalise = (to: string) => (to.startsWith('/') ? to : `/${to}`);

/** Rewrites an old `/#/path?query` address to `/path?query` without adding a history entry. */
function migrateLegacyHash(): void {
  if (DEMO) return;
  const { hash } = window.location;
  if (!hash.startsWith('#/')) return;
  window.history.replaceState(null, '', normalise(hash.slice(1)));
}

function readLocation(): { path: string; query: URLSearchParams } {
  if (DEMO) return { path: demoLocation.path, query: new URLSearchParams(demoLocation.search) };
  const raw = window.location.pathname.replace(/\/{2,}/g, '/');
  const path = raw.length > 1 ? raw.replace(/\/+$/, '') : '/';
  return { path: path || '/', query: new URLSearchParams(window.location.search) };
}

export function RouterProvider({ children }: { children: ReactNode }) {
  const [location, setLocation] = useState(() => {
    migrateLegacyHash();
    return readLocation();
  });

  useEffect(() => {
    const sync = () => {
      migrateLegacyHash();
      setLocation(readLocation());
    };
    window.addEventListener('popstate', sync);
    window.addEventListener('hashchange', sync);
    return () => {
      window.removeEventListener('popstate', sync);
      window.removeEventListener('hashchange', sync);
    };
  }, []);

  const navigate = useCallback((to: string, options?: { replace?: boolean }) => {
    const next = normalise(to);
    if (DEMO) {
      const [pathPart, searchPart = ''] = next.split('?');
      demoLocation = { path: pathPart.length > 1 ? pathPart.replace(/\/+$/, '') : '/', search: searchPart ? `?${searchPart}` : '' };
      setLocation(readLocation());
      window.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }
    const current = `${window.location.pathname}${window.location.search}`;
    if (next !== current) {
      if (options?.replace) window.history.replaceState(null, '', next);
      else window.history.pushState(null, '', next);
      setLocation(readLocation());
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  // Plain same-site anchors (for example the LinkButton component) navigate without a page reload.
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as Element | null)?.closest?.('a');
      if (!anchor || anchor.target === '_blank' || anchor.hasAttribute('download')) return;
      const href = anchor.getAttribute('href');
      if (!href || !href.startsWith('/') || href.startsWith('//')) return;
      event.preventDefault();
      navigate(href);
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [navigate]);

  const value = useMemo<RouterValue>(
    () => ({
      path: location.path,
      segments: location.path.split('/').filter(Boolean),
      query: location.query,
      navigate,
    }),
    [location, navigate],
  );

  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;
}

export function useRouter(): RouterValue {
  const value = useContext(RouterContext);
  if (!value) throw new Error('useRouter must be used inside <RouterProvider>');
  return value;
}

export function Link({
  to,
  children,
  className,
  activeClassName,
  onNavigate,
}: {
  to: string;
  children: ReactNode;
  className?: string;
  activeClassName?: string;
  onNavigate?: () => void;
}) {
  const { navigate, path } = useRouter();
  const isActive = path === normalise(to);
  const classes = [className, isActive ? activeClassName : ''].filter(Boolean).join(' ');
  return (
    <a
      href={normalise(to)}
      className={classes || undefined}
      aria-current={isActive ? 'page' : undefined}
      onClick={(event) => {
        event.preventDefault();
        navigate(to);
        onNavigate?.();
      }}
    >
      {children}
    </a>
  );
}

export function isActivePath(current: string, target: string): boolean {
  if (target === '/') return current === '/';
  return current === target || current.startsWith(`${target}/`);
}
