import type { IncomingMessage, ServerResponse } from 'http';
import express from 'express';
import { securityHeadersMiddleware } from '../../server/http.ts';
import { createApiRouter } from '../../server/router.ts';

const app = express();
app.disable('x-powered-by');
app.use(securityHeadersMiddleware);
app.use(express.json({ limit: '256kb' }));
app.use('/api', createApiRouter());
app.use('/.netlify/functions/api', createApiRouter());

interface NetlifyEvent {
  httpMethod: string;
  path: string;
  rawQuery?: string;
  headers?: Record<string, string>;
  body?: string | null;
  isBase64Encoded?: boolean;
}

export async function handler(event: NetlifyEvent) {
  return new Promise<{
    statusCode: number;
    headers: Record<string, string>;
    body: string;
  }>((resolve) => {
    const querySuffix = event.rawQuery ? `?${event.rawQuery}` : '';
    const targetPath = event.path.startsWith('/.netlify/functions/api')
      ? event.path.replace('/.netlify/functions/api', '/api')
      : event.path;

    const chunks: Buffer[] = [];
    const req = Object.assign(Object.create(null), {
      method: event.httpMethod,
      url: `${targetPath}${querySuffix}`,
      headers: event.headers ?? {},
      body: event.body ? JSON.parse(event.body) : undefined,
      ip: event.headers?.['x-nf-client-connection-ip'] || '127.0.0.1',
    }) as IncomingMessage;

    const responseHeaders: Record<string, string> = {};
    let statusCode = 200;

    const res = {
      statusCode: 200,
      setHeader(name: string, value: string | string[]) {
        responseHeaders[name.toLowerCase()] = Array.isArray(value) ? value.join(', ') : String(value);
      },
      getHeader(name: string) {
        return responseHeaders[name.toLowerCase()];
      },
      removeHeader(name: string) {
        delete responseHeaders[name.toLowerCase()];
      },
      status(code: number) {
        statusCode = code;
        return this;
      },
      write(chunk: string | Buffer) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        return true;
      },
      end(chunk?: string | Buffer) {
        if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        resolve({
          statusCode,
          headers: responseHeaders,
          body: Buffer.concat(chunks).toString('utf8'),
        });
      },
    } as unknown as ServerResponse;

    app(req, res);
  });
}
