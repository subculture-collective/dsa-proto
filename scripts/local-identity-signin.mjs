// Completes one identity-only sign-in against the local suite stack, the way a
// browser would, and checks the exchange result.
//
// Usage: node scripts/local-identity-signin.mjs <foundation-app-url> <return-origin>
// Environment: LOCAL_ROOT_HANDLE, LOCAL_ROOT_PASSWORD (the stack's disposable test account),
// NODE_EXTRA_CA_CERTS (the suite gateway's CA).
//
// The PDS's sign-in API accepts only what its own page sends: Sec-Fetch headers,
// its Origin, a Referer on the authorize page and a matching CSRF cookie and
// header. Node's fetch always sends `Sec-Fetch-Mode: cors`, so this uses
// node:https. It signs in through the PDS's normal page API and does not
// bypass consent. It never prints the code, verifier, state or tokens.
import { createHash, randomBytes } from 'node:crypto';
import { request } from 'node:https';

const [appUrl, returnOrigin] = process.argv.slice(2);
const handle = process.env.LOCAL_ROOT_HANDLE;
const password = process.env.LOCAL_ROOT_PASSWORD;
if (!appUrl || !returnOrigin || !handle || !password) {
  console.error('usage: LOCAL_ROOT_HANDLE=… LOCAL_ROOT_PASSWORD=… node local-identity-signin.mjs <foundation-app-url> <return-origin>');
  process.exit(2);
}

const base64url = (bytes) => bytes.toString('base64url');
const verifier = base64url(randomBytes(32));
const challenge = base64url(createHash('sha256').update(verifier).digest());
const state = base64url(randomBytes(16));
const audience = new URL(returnOrigin).origin;
const returnUri = new URL('/signin-check', audience).toString();

const cookies = new Map(); // host -> Map(name -> value)
function send(url, { method = 'GET', headers = {}, body } = {}) {
  const { host } = new URL(url);
  const cookie = [...(cookies.get(host) ?? new Map())].map(([name, value]) => `${name}=${value}`).join('; ');
  return new Promise((resolve, reject) => {
    const req = request(url, { method, headers: { ...headers, ...(cookie ? { cookie } : {}) } }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => {
        for (const line of res.headers['set-cookie'] ?? []) {
          const pair = line.split(';')[0];
          const at = pair.indexOf('=');
          if (!cookies.has(host)) cookies.set(host, new Map());
          cookies.get(host).set(pair.slice(0, at).trim(), pair.slice(at + 1).trim());
        }
        resolve({ status: res.statusCode, location: res.headers.location, text: Buffer.concat(chunks).toString() });
      });
    });
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

function fail(step, response) {
  console.error(`${step} failed: HTTP ${response.status} ${response.text.slice(0, 300)}`);
  process.exit(1);
}

const navigation = { accept: 'text/html', 'sec-fetch-mode': 'navigate', 'sec-fetch-dest': 'document', 'sec-fetch-user': '?1' };

// 1. The app starts the handoff at the Foundation.
const begin = new URL('/oauth/identity/v1/authorize', appUrl);
for (const [name, value] of Object.entries({ handle, audience, return_uri: returnUri, state, code_challenge: challenge })) begin.searchParams.set(name, value);
let response = await send(begin, { headers: { ...navigation, 'sec-fetch-site': 'cross-site' } });
if (response.status !== 302 || !response.location) fail('begin', response);
const authorizeUrl = response.location;
const pds = new URL(authorizeUrl).origin;
console.log(`begin: redirected to ${pds}/oauth/authorize`);

// 2. The browser loads the PDS authorize page, which sets the CSRF and device cookies.
response = await send(authorizeUrl, { headers: { ...navigation, 'sec-fetch-site': 'cross-site' } });
if (response.status !== 200) fail('authorize page', response);

const pageApi = (path, input, bearer) => send(`${pds}/@atproto/oauth-provider/~api${path}`, {
  method: 'POST',
  body: JSON.stringify(input),
  headers: {
    'content-type': 'application/json',
    origin: pds,
    referer: authorizeUrl,
    'sec-fetch-mode': 'same-origin',
    'sec-fetch-site': 'same-origin',
    'sec-fetch-dest': 'empty',
    'x-csrf-token': cookies.get(new URL(pds).host)?.get('csrf-token') ?? '',
    ...(bearer ? { authorization: `Bearer ${bearer}` } : {}),
  },
});

// 3. Sign in. With remember: false the PDS returns a token bound to this request.
response = await pageApi('/sign-in', { locale: 'en', username: handle, password, remember: false });
if (response.status !== 200) fail('sign-in', response);
const { account, ephemeralToken } = JSON.parse(response.text);
console.log(`sign-in: ${account.handle}`);

// 4. Consent.
response = await pageApi('/consent', { did: account.did }, ephemeralToken);
if (response.status !== 200) fail('consent', response);
let next = JSON.parse(response.text).url;

// 5. Follow the PDS redirect and the Foundation callback until the app's return URI.
for (let hop = 0; hop < 5 && new URL(next).origin !== audience; hop += 1) {
  const onPds = new URL(next).origin === pds;
  response = await send(next, { headers: { ...navigation, 'sec-fetch-site': onPds ? 'same-origin' : 'cross-site', ...(onPds ? { origin: pds, referer: authorizeUrl } : {}) } });
  if (!response.location) fail(`redirect from ${new URL(next).origin}${new URL(next).pathname}`, response);
  next = new URL(response.location, next).toString();
}
const returned = new URL(next);
if (returned.origin !== audience || returned.pathname !== '/signin-check') throw new Error(`did not return to ${returnUri}`);
if (returned.searchParams.get('state') !== state) throw new Error('returned state does not match');
console.log(`returned: ${returned.origin}${returned.pathname} with a code and the matching state`);

// 6. The app exchanges the code at the Foundation.
response = await send(new URL('/oauth/identity/v1/exchange', appUrl), {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ code: returned.searchParams.get('code'), verifier, audience }),
});
if (response.status !== 200) fail('exchange', response);
const identity = JSON.parse(response.text);
const keys = Object.keys(identity).sort().join(',');
if (keys !== 'audience,authenticatedAt,did,expiresIn' || identity.audience !== audience || identity.expiresIn !== 60 || identity.did !== account.did) {
  throw new Error(`unexpected exchange result: ${keys}`);
}
console.log(`exchange: ${JSON.stringify(identity)}`);
