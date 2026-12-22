import type { IncomingMessage, ServerResponse } from 'node:http';
import { Readable } from 'node:stream';

export function redirectResponse(location: string, status = 302): Response {
  return new Response(null, {
    status,
    headers: { Location: location }
  });
}

export function contentType(path: string): string | null {
  if (path.endsWith('.html')) {
    return 'text/html; charset=utf-8';
  }
  if (path.endsWith('.js')) {
    return 'text/javascript; charset=utf-8';
  }
  if (path.endsWith('.css')) {
    return 'text/css; charset=utf-8';
  }
  if (path.endsWith('.json') || path.endsWith('.webmanifest')) {
    return 'application/json; charset=utf-8';
  }
  if (path.endsWith('.svg')) {
    return 'image/svg+xml';
  }
  if (path.endsWith('.png')) {
    return 'image/png';
  }
  if (path.endsWith('.ico')) {
    return 'image/x-icon';
  }
  if (path.endsWith('.xml')) {
    return 'application/xml; charset=utf-8';
  }
  if (path.endsWith('.txt')) {
    return 'text/plain; charset=utf-8';
  }
  return null;
}

export function requestFromNode(req: IncomingMessage): Request {
  const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
  const body =
    req.method === 'GET' || req.method === 'HEAD' ? undefined : (Readable.toWeb(req) as BodyInit);
  const init: RequestInit & { duplex?: 'half' } = {
    method: req.method,
    headers: new Headers(req.headers as Record<string, string>),
    body
  };
  if (body) {
    init.duplex = 'half';
  }
  return new Request(url, init);
}

export async function sendNodeResponse(response: Response, res: ServerResponse): Promise<void> {
  res.statusCode = response.status;
  for (const [key, value] of response.headers) {
    res.setHeader(key, value);
  }
  if (!response.body) {
    res.end();
    return;
  }
  const reader = response.body.getReader();
  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    res.write(value);
  }
  res.end();
}

