import { open } from 'node:fs/promises';
import { join } from 'node:path';
import { Readable } from 'node:stream';

const files = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/login', ['login.html', 'text/html; charset=utf-8']],
  ['/account', ['account.html', 'text/html; charset=utf-8']],
]);

export function publicAssets(directory) {
  return {
    async fetch(request) {
      const path = new URL(request.url).pathname;
      const asset = files.get(path);
      if (!asset) return new Response(null, { status: 404 });

      let file;
      try {
        file = await open(join(directory, asset[0]), 'r');
        const { size } = await file.stat();
        const headers = new Headers({ 'Content-Type': asset[1] });
        headers.set('Content-Length', String(size));
        if (request.method === 'HEAD') return new Response(null, { headers });
        const body = Readable.toWeb(file.createReadStream());
        file = undefined; // The stream now owns and closes the file descriptor.
        return new Response(body, { headers });
      } catch (error) {
        if (error.code === 'ENOENT') return new Response(null, { status: 404 });
        throw error;
      } finally {
        await file?.close();
      }
    }
  };
}

export async function setHtmlAttributes(response, attributes) {
  if (!response.ok) return response;
  const html = await response.text();
  const escaped = Object.entries(attributes).map(([key, value]) =>
    ' ' + key + '="' + String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;') + '"'
  ).join('');
  const headers = new Headers(response.headers);
  headers.delete('content-length');
  return new Response(html.replace(/<html(?=[\s>])/i, () => '<html' + escaped), {
    status: response.status, headers
  });
}
