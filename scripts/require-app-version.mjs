// Raises `minAppVersion` in `config/app` to this release's `appVersion`, so
// apps still open on an older version are asked to reload (README →
// Deployment → Maintenance mode). The deploy workflow runs it once Hosting
// serves the release:
//
//   FIREBASE_SA='<service account JSON>' node ./scripts/require-app-version.mjs
//
// Never lowers it, and leaves every other field alone. The service account
// needs the role Cloud Datastore User. With FIRESTORE_EMULATOR_HOST set it
// writes to the emulator instead. Plain Node: the deploy job installs nothing.

import { createSign } from 'node:crypto'
import { readFileSync } from 'node:fs'

import { appVersion } from '../app/lib/constants/app-version.ts'

const emulator = process.env.FIRESTORE_EMULATOR_HOST
const project = JSON.parse(
  readFileSync(new URL('../.firebaserc', import.meta.url), 'utf8'),
).projects.default

const base64url = (value) =>
  Buffer.from(JSON.stringify(value)).toString('base64url')

// An access token for the service account (OAuth's JWT bearer grant).
const accessToken = async () => {
  if (emulator) return 'owner'
  if (!process.env.FIREBASE_SA) throw new Error('FIREBASE_SA is not set')
  const account = JSON.parse(process.env.FIREBASE_SA)
  const audience = 'https://oauth2.googleapis.com/token'
  const now = Math.floor(Date.now() / 1000)
  const unsigned = `${base64url({ alg: 'RS256', typ: 'JWT' })}.${base64url({
    iss: account.client_email,
    scope: 'https://www.googleapis.com/auth/datastore',
    aud: audience,
    iat: now,
    exp: now + 600,
  })}`
  const signature = createSign('RSA-SHA256')
    .update(unsigned)
    .sign(account.private_key, 'base64url')
  const response = await fetch(audience, {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${unsigned}.${signature}`,
    }),
  })
  const body = await response.json()
  if (!response.ok)
    throw new Error(`No access token (${response.status}): ${body.error}`)
  return body.access_token
}

const database = `projects/${project}/databases/(default)`
const host = emulator
  ? `http://${emulator}`
  : 'https://firestore.googleapis.com'
const response = await fetch(`${host}/v1/${database}/documents:commit`, {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${await accessToken()}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    writes: [
      {
        // Firestore keeps the larger of the two itself, so nothing read
        // beforehand can be out of date.
        transform: {
          document: `${database}/documents/config/app`,
          fieldTransforms: [
            {
              fieldPath: 'minAppVersion',
              maximum: { integerValue: String(appVersion) },
            },
          ],
        },
      },
    ],
  }),
})
const body = await response.json()
if (!response.ok)
  throw new Error(
    `Firestore refused (${response.status}): ${body.error?.message}`,
  )
const [result] = body.writeResults[0].transformResults
console.log(
  `This release is version ${appVersion}; minAppVersion is ${result.integerValue ?? result.doubleValue}.`,
)
