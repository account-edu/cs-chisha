import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AppRoute, buildPath, parseRoute } from '../services/routes';

interface RouteLocation {
  pathname: string;
  search: string;
}

interface NavigateOptions {
  replace?: boolean;
  /** 记录来源页路径；传 null 表示不记录来源（如直接入口） */
  from?: string | null;
}

interface RouterValue {
  route: AppRoute;
  path: string;
  from: string | null;
  navigate: (to: AppRoute, options?: NavigateOptions) => void;
  back: () => void;
}

const RouterContext = createContext<RouterValue | null>(null);

const hasHistory = () =>
  typeof window !== 'undefined' && !!window.history && typeof window.history.pushState === 'function';

const readLocation = (): RouteLocation => ({
  pathname: window.location.pathname,
  search: window.location.search,
});

const readFrom = (): string | null => {
  if (!hasHistory()) return null;
  const state = window.history.state as { from?: unknown } | null;
  return state && typeof state.from === 'string' && state.from.startsWith('/') ? state.from : null;
};

export const RouterProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [location, setLocation] = useState<RouteLocation>(() =>
    hasHistory() ? readLocation() : { pathname: '/', search: '' });

  useEffect(() => {
    if (!hasHistory()) return;
    const onPop = () => setLocation(readLocation());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const path = location.pathname + location.search;
  const route = useMemo(() => parseRoute(location.pathname, location.search), [location.pathname, location.search]);

  const navigate = useCallback((to: AppRoute, options: NavigateOptions = {}) => {
    if (!hasHistory()) return;
    const target = buildPath(to);
    const current = window.location.pathname + window.location.search;
    if (target === current && !options.replace) return;

    let state: Record<string, unknown>;
    if (options.from !== undefined) {
      state = options.from ? { from: options.from } : {};
    } else if (options.replace) {
      state = (window.history.state as Record<string, unknown> | null) ?? {};
    } else {
      // 同路径仅 query 变化（如搜索词）时保留原来源
      state = target.split('?')[0] === current.split('?')[0] && readFrom()
        ? { from: readFrom() }
        : { from: current };
    }

    const pathChanged = target.split('?')[0] !== window.location.pathname;
    if (options.replace) window.history.replaceState(state, '', target);
    else window.history.pushState(state, '', target);
    setLocation(readLocation());
    // 仅页面路径变化时回顶；同页 query 同步（搜索词、个人中心标签）不打断浏览位置
    if (pathChanged && typeof window.scrollTo === 'function') window.scrollTo(0, 0);
  }, []);

  const back = useCallback(() => {
    if (hasHistory()) window.history.back();
  }, []);

  // 依赖 path 以便每次导航后重新读取 history.state
  const from = useMemo(() => readFrom(), [path]);

  const value = useMemo<RouterValue>(() => ({ route, path, from, navigate, back }), [route, path, from, navigate, back]);

  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;
};

export const useRouter = (): RouterValue => {
  const value = useContext(RouterContext);
  if (!value) throw new Error('useRouter 必须在 RouterProvider 内使用');
  return value;
};

interface LinkProps extends Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  to: AppRoute;
}

export const Link: React.FC<LinkProps> = ({ to, onClick, target, children, ...rest }) => {
  const { navigate } = useRouter();
  const href = buildPath(to);
  const handleClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);
    if (event.defaultPrevented) return;
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (target && target !== '_self') return;
    event.preventDefault();
    navigate(to);
  };
  return (
    <a {...rest} href={href} target={target} onClick={handleClick}>
      {children}
    </a>
  );
};
