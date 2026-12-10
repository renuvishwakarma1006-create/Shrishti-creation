import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

/**
 * Small dependency-free hash router. Hash routing keeps the build portable to static hosts
 * (Vercel, Supabase Storage, any CDN) without server rewrite rules.
 */

export type RouterValue = {
  path: string;
  segments: string[];
  query: URLSearchParams;
  navigate: (to: string, options?: { replace?: boolean }) => void;
};

const RouterContext = createContext<RouterValue | null>(null);

const normalise = (to: string) => (to.startsWith('/') ? to : `/${to}`);

function readLocation(): { path: string; query: URLSearchParams } {
  const raw = window.location.hash.replace(/^#/, '');
  const [rawPath = '/', rawQuery = ''] = raw.split('?');
  const path = rawPath ? normalise(rawPath) : '/';
  return { path, query: new URLSearchParams(rawQuery) };
}

export function RouterProvider({ children }: { children: ReactNode }) {
  const [location, setLocation] = useState(readLocation);

  useEffect(() => {
    const onHashChange = () => setLocation(readLocation());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((to: string, options?: { replace?: boolean }) => {
    const next = normalise(to);
    const current = `${readLocation().path}`;
    if (current === next) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (options?.replace) {
      window.history.replaceState(null, '', `#${next}`);
      setLocation(readLocation());
    } else {
      window.location.hash = next;
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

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
      href={`#${normalise(to)}`}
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
