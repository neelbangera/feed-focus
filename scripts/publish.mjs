// Uploads a zip to the Chrome Web Store and submits it for review.
// Usage: node scripts/publish.mjs dist/feed-focus-1.0.1.zip
// Needs CWS_PUBLISHER_ID, CWS_ITEM_ID and CWS_SERVICE_ACCOUNT_KEY (see README).
import { createSign } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const API = process.env.CWS_API_BASE || 'https://chromewebstore.googleapis.com';
const POLL_MS = Number(process.env.CWS_POLL_MS) || 5000;
const MAX_POLLS = 60;

function env(name) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

async function request(what, url, options) {
  const response = await fetch(url, options);
  const text = await response.text();
  if (!response.ok) throw new Error(`${what} failed (${response.status}): ${text}`);
  return JSON.parse(text);
}

// Trades the service account's key for a short-lived access token.
async function accessToken() {
  const key = JSON.parse(env('CWS_SERVICE_ACCOUNT_KEY'));
  const now = Math.floor(Date.now() / 1000);
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const claims = {
    iss: key.client_email,
    scope: 'https://www.googleapis.com/auth/chromewebstore',
    aud: key.token_uri,
    iat: now,
    exp: now + 3600,
  };
  const unsigned = `${encode({ alg: 'RS256', typ: 'JWT' })}.${encode(claims)}`;
  const signature = createSign('RSA-SHA256').update(unsigned).sign(key.private_key, 'base64url');
  const body = new URLSearchParams({
    grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
    assertion: `${unsigned}.${signature}`,
  });
  return (await request('Sign-in', key.token_uri, { method: 'POST', body })).access_token;
}

const zip = await readFile(process.argv[2]);
const item = `publishers/${env('CWS_PUBLISHER_ID')}/items/${env('CWS_ITEM_ID')}`;
const headers = { Authorization: `Bearer ${await accessToken()}` };

const upload = await request('Upload', `${API}/upload/v2/${item}:upload`, { method: 'POST', headers, body: zip });
let state = upload.uploadState;
for (let i = 0; state === 'IN_PROGRESS' && i < MAX_POLLS; i++) {
  await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  state = (await request('Status check', `${API}/v2/${item}:fetchStatus`, { headers })).lastAsyncUploadState;
}
if (state !== 'SUCCEEDED') throw new Error(`Upload did not finish: ${state} ${JSON.stringify(upload)}`);
console.log('Uploaded', upload.crxVersion || '');

const result = await request('Publish', `${API}/v2/${item}:publish`, {
  method: 'POST',
  headers: { ...headers, 'Content-Type': 'application/json' },
  body: '{}',
});
for (const warning of result.warningInfo?.warnings || []) console.log('Warning:', warning.reason, warning.description);
if (!['PENDING_REVIEW', 'PUBLISHED', 'PUBLISHED_TO_TESTERS'].includes(result.state)) {
  throw new Error(`Not submitted: ${JSON.stringify(result)}`);
}
console.log('Submitted:', result.state);
