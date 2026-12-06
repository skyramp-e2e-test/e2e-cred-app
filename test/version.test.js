'use strict';

const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const net = require('node:net');
const { createApp } = require('../src/app');

let queryCalls = 0;

const stubPool = {
  query() {
    queryCalls += 1;
    throw new Error('database must not be queried');
  },
};

const app = createApp({ pool: stubPool, signingSecret: 'test-secret' });

// Drives the Express app in this process: no socket is opened or connected.
function request(path, { headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const req = new http.IncomingMessage(new net.Socket());
    req.method = 'GET';
    req.url = path;
    req.headers = Object.fromEntries(
      Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])
    );
    req.push(null);

    const res = new http.ServerResponse(req);
    const chunks = [];
    res.write = (chunk) => {
      if (chunk) chunks.push(Buffer.from(chunk));
      return true;
    };
    res.end = (chunk) => {
      if (chunk && typeof chunk !== 'function') chunks.push(Buffer.from(chunk));
      const text = Buffer.concat(chunks).toString('utf8');
      resolve({
        status: res.statusCode,
        headers: { get: (name) => res.getHeader(name) ?? null },
        json: async () => JSON.parse(text),
      });
      return res;
    };
    app.handle(req, res, reject);
  });
}

beforeEach(() => {
  queryCalls = 0;
});

test('GET /api/version answers 200 JSON with only the version field', async () => {
  const res = await request('/api/version');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /^application\/json/);
  assert.deepEqual(await res.json(), { version: 'e2e-08-4' });
});

test('GET /api/version needs no sign-in and does not query the database', async () => {
  const forged = { headers: { Cookie: 'session=s%3Aforged.bad' } };

  const anon = await request('/api/version');
  assert.equal(anon.status, 200);
  assert.deepEqual(await anon.json(), { version: 'e2e-08-4' });

  const tampered = await request('/api/version', forged);
  assert.equal(tampered.status, 200);
  assert.deepEqual(await tampered.json(), { version: 'e2e-08-4' });

  assert.equal(queryCalls, 0);

  // The same cookie is treated as not signed in elsewhere.
  const me = await request('/api/me', forged);
  assert.equal(me.status, 401);
  assert.deepEqual(await me.json(), { error: 'Not signed in' });
});

test('paths next to /api/version fall through to the not-found handler', async () => {
  const unknown = await request('/api/does-not-exist');
  assert.equal(unknown.status, 404);
  const notFoundBody = await unknown.json();
  assert.deepEqual(notFoundBody, { error: 'Not found' });

  for (const path of ['/api/versions', '/api/version/extra']) {
    const res = await request(path);
    assert.equal(res.status, 404, `${path} status`);
    assert.deepEqual(await res.json(), notFoundBody, `${path} body`);
  }
});

test('GET /health and GET /healthz still answer 200 {"status":"ok"}', async () => {
  for (const path of ['/health', '/healthz']) {
    const res = await request(path);
    assert.equal(res.status, 200, `${path} status`);
    assert.deepEqual(await res.json(), { status: 'ok' }, `${path} body`);
  }
});
