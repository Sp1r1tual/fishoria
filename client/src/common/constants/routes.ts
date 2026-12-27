/** The same for everyone. The script in index.html knows them too. */
const LEGAL_ROUTES = ['/privacy', '/terms'] as const;

const PUBLIC_ROUTES = ['/welcome', '/reset-password', ...LEGAL_ROUTES] as const;

export const isLegalRoute = (pathname: string): boolean => {
  return (LEGAL_ROUTES as readonly string[]).includes(pathname);
};

export const isPublicRoute = (pathname: string): boolean => {
  return (PUBLIC_ROUTES as readonly string[]).includes(pathname);
};
