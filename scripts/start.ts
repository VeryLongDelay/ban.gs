import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { normalize } from 'node:path';
import { handleOpenSearchRequest, handleSuggestRequest } from '../src/server/handlers';
import { pageHeaders, SW_HEADERS } from '../src/server/headers';
import { getHostRedirect, getStaticRedirect } from '../src/server/redirects';
import { readPathname } from '../src/shared/raw-url';
import { contentType, redirectResponse, requestFromNode, sendNodeResponse } from './node-http';
import { listFilesRecursive, pathExists } from './package-tools';

const SECURITY_HEADERS = pageHeaders("'unsafe-inline'");

interface StaticAsset {
  br: Buffer | null;
  body: Buffer;
  type: string | null;
}

async function buildStaticManifest(): Promise<Map<string, StaticAsset>> {
  const files = await listFilesRecursive('dist');
  const byName = new Set(files);
  const map = new Map<string, StaticAsset>();

  for (const name of files) {
    if (name.endsWith('.br')) {
      continue;
    }
    const filePath = `dist/${name}`;
    const brPath = `dist/${name}.br`;
    const [body, br] = await Promise.all([
      readFile(filePath),
      byName.has(`${name}.br`) ? readFile(brPath) : Promise.resolve(null)
    ]);
    map.set(`/${name}`, {
      body,
      br,
      type: contentType(name)
    });
  }

  return map;
}

const distIndexExists = await pathExists('dist/index.html');
if (!distIndexExists) {
  console.error('dist/index.html not found. Run `pnpm run build` first.');
  process.exit(1);
}

const STATIC_MANIFEST = await buildStaticManifest();
const SW_FILE = STATIC_MANIFEST.get('/sw.js')?.body ?? (await readFile('dist/sw.js'));

function serveCompressed(req: Request, assetPath: string, extraHeaders?: Record<string, string>) {
  const asset = STATIC_MANIFEST.get(assetPath);
  if (!asset) {
    return null;
  }

  const accept = req.headers.get('accept-encoding') ?? '';

  if (asset.br && accept.includes('br')) {
    return new Response(new Uint8Array(asset.br), {
      headers: {
        'Content-Encoding': 'br',
        ...(asset.type ? { 'Content-Type': asset.type } : {}),
        ...SECURITY_HEADERS,
        ...extraHeaders
      }
    });
  }

  return new Response(new Uint8Array(asset.body), {
    headers: {
      ...(asset.type ? { 'Content-Type': asset.type } : {}),
      ...SECURITY_HEADERS,
      ...extraHeaders
    }
  });
}

const port = Number(process.env.PORT) || 3000;
console.log(`Production server: http://localhost:${port}`);

createServer(async (req, res) => {
  const request = requestFromNode(req);
  const url = new URL(request.url);
  const hostRedirect = getHostRedirect(url.hostname);
  if (hostRedirect) {
    await sendNodeResponse(redirectResponse(`${hostRedirect}${url.search}`, 301), res);
    return;
  }
  const pathname = readPathname(request.url);
  const redirectTarget = getStaticRedirect(pathname);

  if (redirectTarget) {
    const url = new URL(request.url);
    await sendNodeResponse(redirectResponse(`${redirectTarget}${url.search}`), res);
    return;
  }

  if (pathname === '/health') {
    await sendNodeResponse(new Response('ok'), res);
    return;
  }

  if (pathname === '/suggest') {
    const response = await handleSuggestRequest(request);
    for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
      response.headers.set(key, value);
    }
    await sendNodeResponse(response, res);
    return;
  }

  if (pathname === '/opensearch.xml') {
    const response = handleOpenSearchRequest(request);
    for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
      response.headers.set(key, value);
    }
    await sendNodeResponse(response, res);
    return;
  }

  if (pathname === '/sw.js') {
    await sendNodeResponse(new Response(new Uint8Array(SW_FILE), { headers: SW_HEADERS }), res);
    return;
  }

  const path = pathname === '/' ? '/index.html' : pathname;
  const normalized = normalize(`dist${path}`);
  if (!normalized.startsWith('dist/')) {
    await sendNodeResponse(
      new Response('Not found', {
        status: 404,
        headers: SECURITY_HEADERS
      }),
      res
    );
    return;
  }

  const fromDist = serveCompressed(request, `/${normalized.substring(5)}`);
  if (fromDist) {
    await sendNodeResponse(fromDist, res);
    return;
  }

  const htmlNormalized = normalize(`dist${path}.html`);
  if (htmlNormalized.startsWith('dist/')) {
    const fromHtml = serveCompressed(request, `/${htmlNormalized.substring(5)}`);
    if (fromHtml) {
      await sendNodeResponse(fromHtml, res);
      return;
    }
  }

  await sendNodeResponse(serveCompressed(request, '/index.html')!, res);
}).listen(port);
