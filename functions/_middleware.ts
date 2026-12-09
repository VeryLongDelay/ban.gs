import { getHostRedirect } from '../src/server/redirects';

interface RequestContext {
  request: Request;
  next: () => Promise<Response>;
}

export const onRequest = ({ request, next }: RequestContext) => {
  const url = new URL(request.url);
  const target = getHostRedirect(url.hostname);

  if (target) {
    return Response.redirect(`${target}${url.search}`, 301);
  }

  return next();
};
