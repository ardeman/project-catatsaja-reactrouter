import { spawn } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// Builds functions, writes emulator secrets, and runs the functions' tests
// against the Auth, Firestore and Functions emulators (needs Java 21).

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const secretFile = join(root, 'functions/.secret.local')
const deliverySecret = 'local-delivery-secret'
const checkoutSecret = 'local-checkout-secret'

// The functions that send email need their secrets to load; none sends here.
writeFileSync(
  secretFile,
  `DAHLUNAS_DELIVERY_SECRET=${deliverySecret}\nPLUS_CHECKOUT_SECRET=${checkoutSecret}\nCLOUDFLARE_EMAIL_TOKEN=unused\nCLOUDFLARE_ACCOUNT_ID=unused\n`,
)

const run = (command, args, env = {}) =>
  new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: root,
      stdio: 'inherit',
      env: { ...process.env, ...env },
    })
    child.on('exit', (code) =>
      code === 0 ? resolve() : reject(new Error(`${command} exited ${code}`)),
    )
  })

await run('pnpm', ['build:functions'])
await run(
  'pnpm',
  [
    'dlx',
    'firebase-tools@15.33.0',
    'emulators:exec',
    '--only',
    'auth,firestore,functions',
    '--project',
    'demo-catatsaja',
    'node --test --test-concurrency=1 tests/plus-delivery.emulator.test.mjs tests/plus-account.emulator.test.mjs tests/delete-account.emulator.test.mjs',
  ],
  { DAHLUNAS_DELIVERY_SECRET: deliverySecret, PATH: process.env.PATH },
)
