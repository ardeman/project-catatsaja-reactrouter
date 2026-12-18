// Marks one account as the site owner (`staff/{uid}`), so they can open the
// owner page. Written through Firestore's REST API with your gcloud sign-in
// (`gcloud auth login`), like `pnpm maintenance`.
//
//   pnpm staff:owner --email you@example.com
//   pnpm staff:owner --uid <account id>
//
// `--project` picks another Firebase project than `.firebaserc`'s default.
// The account must already have signed in once, so its profile exists.

import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'

const { values } = parseArgs({
  options: {
    email: { type: 'string' },
    uid: { type: 'string' },
    project: { type: 'string' },
  },
})

const fail = (message) => {
  console.error(message)
  process.exit(1)
}

if (!values.email && !values.uid)
  fail('Usage: pnpm staff:owner --email you@example.com | --uid <account id>')

const project =
  values.project ??
  JSON.parse(readFileSync(new URL('../.firebaserc', import.meta.url), 'utf8'))
    .projects.default

let token
try {
  token = execFileSync('gcloud', ['auth', 'print-access-token'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  }).trim()
} catch {
  fail('Could not get a token from gcloud: run `gcloud auth login` first.')
}

const root = `https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents`
const headers = {
  Authorization: `Bearer ${token}`,
  'x-goog-user-project': project,
  'Content-Type': 'application/json',
}

const field = (body, name) => body.fields?.[name]?.stringValue

const read = async (path) => {
  const response = await fetch(`${root}/${path}`, { headers })
  if (response.status === 404) return
  const body = await response.json()
  if (!response.ok)
    fail(`Firestore refused (${response.status}): ${body.error?.message}`)
  return body
}

let uid = values.uid
let email = values.email?.trim().toLowerCase()
if (!uid && email) {
  const lookup = await read(`userLookup/${encodeURIComponent(email)}`)
  uid = lookup && field(lookup, 'uid')
  if (!uid)
    fail(`No account is filed under ${email}. Sign in once, then retry.`)
}

const profile = await read(`users/${uid}`)
if (!profile) fail(`No profile users/${uid} in ${project}.`)
email = field(profile, 'email') ?? email ?? ''
const displayName = field(profile, 'displayName') ?? ''

const response = await fetch(`${root}/staff/${uid}`, {
  method: 'PATCH',
  headers,
  body: JSON.stringify({
    fields: {
      role: { stringValue: 'owner' },
      email: { stringValue: email },
      displayName: { stringValue: displayName },
      createdAt: { timestampValue: new Date().toISOString() },
      createdBy: { stringValue: 'staff-owner' },
    },
  }),
})
const body = await response.json()
if (!response.ok)
  fail(`Firestore refused (${response.status}): ${body.error?.message}`)

console.log(`staff/${uid} in ${project}: owner (${email || 'no email'})`)
