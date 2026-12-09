const BANGS_HOST = 'bangs.ban.gs';

export function getHostRedirect(hostname: string): string | null {
  return hostname.toLowerCase() === BANGS_HOST ? 'https://ban.gs/bangs' : null;
}

export function getStaticRedirect(pathname: string): string | null {
  switch (pathname) {
    case '/history':
    case '/history.html':
      return '/stats';
    default:
      return null;
  }
}
