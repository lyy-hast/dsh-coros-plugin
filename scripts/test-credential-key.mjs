/**
 * Regression: the CorosAuth credential record key must be the DSH
 * CredentialKey spelling, <scope>/<id>.  dsh-credentials-local stores the
 * COROS grant as `coros-sport/oauth`; a colon (`coros-sport:oauth`) is not a
 * valid CredentialKey and readRecord silently returns undefined, which the
 * panel reads as a signed-out account.
 *
 *   node scripts/test-credential-key.mjs
 */
import assert from 'node:assert/strict'

import { apply } from '../lib/index.js'

const routes = new Map()
const lookups = []
const now = Math.floor(Date.now() / 1000)
const grant = {
  kind: 'grant',
  payload: {
    access_token: 'stub-access-token',
    refresh_token: 'stub-refresh-token',
    token_type: 'Bearer',
    scope: 'mcp.tools openid offline_access',
    client_id: 'stub-client',
    expires_at_epoch: now + 86400,
    obtained_at_epoch: now,
    region: 'cn',
    issuer: 'https://mcpcn.coros.com',
  },
}

const credentials = {
  async readRecord(key) {
    lookups.push(key)
    return key === 'coros-sport/oauth' ? grant : undefined
  },
  async modifyRecord() {},
  async deleteRecord() {},
}

const ctx = {
  logger: { info: () => {}, warn: () => {}, error: () => {} },
  get: (name) => (name === 'credentials' ? credentials : undefined),
  inject: () => () => {},
  effect: (fn) => fn(),
  webServer: {
    register: ({ path, handler }) => {
      routes.set(path, handler)
      return () => routes.delete(path)
    },
  },
}

apply(ctx, {})

const handler = routes.get('/coros-sport/status')
assert.ok(handler, 'status route must be registered')

let body = ''
const res = { setHeader() {}, writeHead() {}, end(value) { body = value ?? '' } }
await handler({ url: '/coros-sport/status' }, res)
const json = JSON.parse(body)

assert.deepEqual(lookups, ['coros-sport/oauth'], 'the credential record key must use <scope>/<id>')
assert.equal(json.state, 'authenticated', 'a record stored under coros-sport/oauth must be found')
console.log('ok — credential record key uses <scope>/<id>')
