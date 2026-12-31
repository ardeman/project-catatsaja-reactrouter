<h1 align="center">
  project-catatsaja-reactrouter
</h1>

<p align="center">
  <a href="https://github.com/ardeman/project-catatsaja-reactrouter/actions/workflows/firebase-remix.yml" target="_blank">
    <img src="https://github.com/ardeman/project-catatsaja-reactrouter/actions/workflows/firebase-remix.yml/badge.svg?branch=main" alt="Deployment Status" />
  </a>
</p>

**Catat Saja** ("just write it down") is a personal productivity web app for notes, tasks, finances and health, in English and Bahasa Indonesia. Live at [catatsaja.ardeman.com](https://catatsaja.ardeman.com).

## Objective

One simple, private place to write things down and keep track of them:

- **Capture quickly:** a note or a checklist is one tap away, saves itself as you type, and works on a phone as well as on a desktop.
- **Share when needed:** any note or task can be shared with other users, read-only or editable, and updates show up for everyone in real time.
- **Track money in one place:** record income and expenses in several currencies, converted with your own rates and formatted the way you read numbers.

## Status

Notes, tasks, finances, health logs, sharing, accounts and currency settings are done and live, and the app installs as a standalone app. See the [Roadmap](#roadmap) for what's next.

## Features

**Done**

- **Notes:** rich Markdown editor (Milkdown) with live preview cards, pinning, autosave, and a page per note.
- **Tasks:** checklists with an Add button or Enter, add-by-paste (one item per line), tap an item or its pencil to edit it, reordering, check all, a confirmation before removing an item or the completed ones, undo after removing an item, and completed items grouped at the bottom. Unfinished item text is kept when saving or leaving. An item can have a due date and time; due items show in the bell and on the Tasks menu, and a push notification is sent at that time.
- **Saving:** notes and tasks save as you type and when you leave the page, with a "Saving… / Saved" status; a new note or task is kept when you leave it. Undo and redo in the icon bar of every note, task list, finance book and health log step over the whole item, including edits and deletions (a step at each pause in changes; AI's changes are a step of their own). Deleting stored data asks for confirmation first.
- **Search:** one search box finds notes, tasks, finances and health logs together by title and content (Ctrl/⌘ K or `/` from anywhere); "See all" filters a list.
- **Offline:** items are kept in the browser, so saves made offline upload when you're back online, even after a reload; a new entry or Quick add text you haven't saved comes back when you open the book again. Signing out removes both from that browser.
- **Archive:** move a note, task list, book or health log out of your main list without deleting it; it waits under Archived at the bottom, for you only, and comes back with one tap.
- **Trash:** deleting a note, task list, book or health log moves it to Trash for 30 days. Restore it from the account menu, or delete it forever. Undo right after deleting puts the same item back, with its sharing.
- **Backup:** download a copy of your notes, tasks, books, health logs and currencies from Settings → Account. The file is decrypted on your device. Free.
- **Card look:** give a note, task list, book or health log a colour and a background emoji, from its card or its page; everyone it is shared with sees the same look, encrypted with the rest.
- **Sharing:** find users by email and invite them with read or write access to a note or task; it joins their lists only once they accept (or decline); someone without an account yet can be invited by email (or sent the link), and gets the invitation once they sign up with that address; read-only is enforced by the database rules; copy a link; confirm before removing someone, then undo from the share dialog; shared items update in real time; a reader can remove a shared item from their own list.
- **End-to-end encryption:** notes, tasks, books and health logs encrypted on the device (Web Crypto) so nobody else, including the database, can read them; a passphrase, a recovery code and optional passkey unlock; shared items sealed for each person; on for new accounts, opt-in in Settings → Account for existing ones, and can be turned off again; works alongside unencrypted accounts, sharing both ways.
- **Accounts:** email and password sign-up with email verification, Google sign-in and linking, forgot password, change email, change password, display name, and the Google profile photo when signing in with Google.
- **Delete account:** from Settings → Account, after signing in again. Everything the person owns is deleted, also for the people it was shared with, and they leave what others shared with them. Payment records stay.
- **Invite friends:** each account has an invite link that opens the landing page. After the new account verifies its email, both people get 7 days of Plus. If the invited account later buys Plus, the inviter is owed 20% of the catalog price, held for the 7-day refund window; the owner marks it paid after transferring it.
- **Report an issue:** send a problem or a suggestion in the app, with several images dropped or chosen and shrunk before upload. Staff read the report on Find account. A valid problem report gives the sender 7 days of Plus.
- **Find account and manage site:** people named as staff find an account by email, set Plus (the owner also records a refund of an order), and review problem reports and suggestions. The owner also sees the account list, invite shares waiting to be paid, an overview of how many items have been created and how many times AI has been used, turns maintenance on or off, and names admins. Encrypted item content stays unreadable.
- **Appearance:** light, dark or system theme, three text sizes, English or Bahasa Indonesia; Plus visual styles, which free accounts can preview; kept per user. A new account gets 3 days of Plus and, after encryption, chooses a theme and a style.
- **Finances:** books (for a month, a trip, a project) of income and expense entries with categories, quantity and date; totals, today's spending and balance in the book's currency; amounts can be hidden in this browser; entries in other currencies keep the exchange rate used, so totals never shift; pin and share like notes. A repeating salary, rent or bill waits in the book when it is due, shows in the bell and on the Finances menu, and a push notification is sent at 09:00 that day.
- **AI helpers** (Firebase AI Logic, opt-in after a one-time notice that can be taken back in Settings → Account; something is sent only when the person uses a feature, and the result is checked before anything changes):
  - **Receipt scanning:** in a finance book, a photo of a receipt is read by AI (Firebase AI Logic) into one entry for its total or one per item (choosing which items to add), checked before adding (discounts per item, the date checked; clearer product names in the person's language when the printed wording is cryptic or in another language); categories still come from the on-device suggestions.
  - **Quick add:** typed text such as "makan siang 45rb, gaji 8jt kemarin" read into entries to check and choose from. An account named in the text is linked to that entry.
  - **From a link:** in a note or task list, AI opens a public web page or PDF (Gemini's URL context: Google fetches it) and writes it as a tidy note with its source, or as list items, previewed before it is added.
  - **Note helpers** (the Sparkles icon in a note's icon bar): analyse (solve unfinished calculations, totals, main points, what is missing; sums are calculated by running code in Google's sandbox), summarise, tidy up, translate English ↔ Indonesian (previewed, undoable), or turn a note into a new task list.
- **Finance analysis:** per book, insight tiles, cash flow and balance charts and spending by colour-coded category, with a table view; comparison with the period before or a year earlier; accounts to check the balance against, each with a menu to move money to another account, arrange their order, or remove one (moving money changes both balances, neither income nor expense); calculations in amount fields. With Plus (the person's own or the book owner's): the book's own groups of categories (such as Needs), budgets on all spending or per expense category, monthly, from payday to payday with what is left a day, or for the whole book, with what is left, savings goals with what to put aside each payday (expenses can be linked to a goal and count as realized), and totals by keyword (words found in entries' descriptions), all of which can be copied from another book; the plan in the account menu and each line saying what needs Plus open a short explainer of Plus.
- **Date entry:** type dates with automatic separators, including English or Indonesian month names or choose from a calendar; the format defaults to DD-MM-YYYY and can be changed in Settings → General.
- **Health:** a log per person (yourself, a child, a parent), shared like notes: weight, height and BMI (Kemenkes, WHO or WHO Asia-Pacific categories), child growth from birth to 19 years against the WHO Child Growth Standards (to 5 years) and the WHO Growth Reference for school-age children and adolescents (5 to 19 years; weight for age to 10), with percentiles and Kemenkes PMK 2/2020 status, blood sugar, uric acid and cholesterol with adult reference ranges (mg/dL or SI units), calories against a daily target, and period cycle estimates; reminders to measure every few days, before an expected period or before the fertile window (the owner's alone unless shared), shown when due (on the log, its card and the Health menu) and sent as push notifications.
- **Notifications:** a bell lists invitations, due health reminders and medicine doses, due task items, due recurring entries, encrypted items others can't read, and a newer version of the app. Push notifications per device (offered once on each device after the encryption step, and in Settings → General) for invitations, health reminders, every medicine dose, task due dates and recurring entries, sent by Cloud Functions; their text is sealed on the sender's device for each receiving device, so the server sees only times and recipients, and each device can hide titles on its lock screen.
- **Currencies:** manage your own currencies (symbol, code, decimals, rate, a default one) and how amounts are written (separators, decimals, symbol or code, before or after), with a live preview.
- **Landing page:** what the app does, with previews of a note, a checklist, a finance book and a health log, four people's stories, a tour video (YouTube, loaded only on play), AI, the 3-day Plus trial, and the invite-friends campaign, in both languages and themes; an invite link opens this page; signed-in visitors go straight to their notes.
- **App:** installable as a standalone app ("Install app" on the landing page and in the account menu: the browser's install prompt, or the right steps for Safari, Firefox on Android and Chrome before it offers the prompt), opens offline, a how-to-use guide, a changelog, about, privacy policy and terms pages, a 404 page, and a loading screen while signing in.

## Roadmap

**Upcoming (dated)**

- [ ] Check push notifications on a real phone (the emulators have no push service): invitations work (checked 2026-10-26); left are turning them on from the one-time step and from Settings, a health reminder and a medicine dose, on Android and on an iPhone with the installed app.

**Planned**

- [ ] Finances (Plus), savings goals later: yearly extra income (THR, 13th-month salary, bonus) taken off the shortfall, and savings counted across several books the person can read.
- [ ] Finances analysis: compare books, a screen to pick several books and see income, expense and net per month for each. Books in other currencies are converted with the person's currency settings, so unlike a book's own totals these can change when a rate does.
- [x] Tasks: due dates with reminders, sent as push notifications like health reminders.
- [x] Finances: reminders when a repeating salary, rent or bill is due, sent as push notifications.
- [x] Export all your data as a file, decrypted on the device: a backup in case the passphrase is lost. Free, apart from Plus's finance exports and reports.
- [x] Trash: deleted items kept for 30 days, beyond the Undo toast.
- [ ] Labels shared across notes, tasks and books (such as "Holiday 2026").

**Revenue**

Optional prepaid Catat Saja Plus pays for what costs money to run; the core stays free (`docs/decisions.md`). In order:

- [ ] Measure: a tracked link per promo video (`utm_campaign` per story: `rina`, `couple`, `adit`, `maya`, `nadia`, `wulan`, `hendra`) and sign-ups by source in Analytics.
- [ ] Find who pays: post the per-person stories videos, then a small paid test per person for a week; the cheapest active sign-ups pick which Plus features come first.
- [ ] A donation link (Trakteer or Saweria) and a Plus waitlist with an early-bird price, to check that people will pay.
- [x] AI limits per account: 30 uses a month, 300 with Plus.
- [ ] Plus: health reports as PDF for the doctor or posyandu, exports and yearly finance reports, and a family plan. Already built: a book's own groups of categories, its budgets (a limit on all spending or per expense category, monthly, from payday to payday, or for the whole book, with what is left), its savings goals (what to put aside each payday so each goal is ready by its month), its keywords (what the entries whose description has them add up to), and copying them from another book, open to accounts given Plus by hand (`plan` and `planEndsAt` on the profile, set in the Firebase console) until payments start.
- [x] Payments through [Dahlunas](https://github.com/ardeman/project-dahlunas-go): prepaid Plus (1 / 3 / 12 months) is wired — signed checkout token, Midtrans Snap, HMAC delivery into `plan` / `planEndsAt` via Cloud Functions (`deliverPlus`, `mintPlusCheckout`). Buy shows only when `VITE_PLUS_CHECKOUT_URL` is set. Later: Midtrans recurring (saved card / GoPay) and Lemon Squeezy for other countries.

**Technical**

- [ ] Drop the `@eslint/compat` wrapper once `eslint-plugin-react`, `-import` and `-jsx-a11y` support ESLint 10.
- [ ] TypeScript 7, once typescript-eslint supports it.

## Tech stack

The app is a single-page app (`ssr: false`) on Firebase Auth and Cloud Firestore, hosted on Firebase Hosting. The public pages (landing, about, help, privacy, terms, changelog) are also rendered to HTML at build time (`prerender` in `react-router.config.ts`) so search engines and link previews can read them.

| Item             | Value                                                                 |
| ---------------- | --------------------------------------------------------------------- |
| Node.js          | 24 LTS (`.nvmrc`)                                                     |
| Package manager  | pnpm 12 through Corepack (`packageManager` in `package.json`)         |
| Framework        | React 19, React Router 8, Vite 8, TypeScript 6                        |
| UI               | Tailwind CSS 4, shadcn/ui (`new-york`, Radix), lucide icons, Milkdown |
| Forms            | react-hook-form + Zod 4                                               |
| i18n             | i18next / react-i18next, languages `en` and `id`                      |
| Firebase project | `catat-saja`                                                          |

## Getting started

Prerequisites: Node.js 24 with Corepack enabled (`corepack enable`, which provides the pinned pnpm), and [firebase-tools](https://firebase.google.com/docs/cli).

```sh
git clone https://github.com/ardeman/project-catatsaja-reactrouter.git
cd project-catatsaja-reactrouter
pnpm install           # also installs the Husky Git hooks
cp .env.example .env   # then fill in the values below
pnpm dlx firebase-tools@15.33.0 login
pnpm dlx firebase-tools@15.33.0 deploy --only firestore   # rules and indexes
pnpm dlx firebase-tools@15.33.0 deploy --only functions   # push notifications (Blaze plan)
pnpm dev               # http://localhost:5173
```

Separate projects (the promo video project) are found through `external-projects.json`: copy `external-projects.example.json` to it and point each section's `folder`, `readme` and `rules` at your checkouts. Like `.env`, the copy is not committed. The promo and stories videos are made in the video project (`video_marketing`); no media or promo scripts go in this repository.

pnpm refuses package versions published less than a day ago (its `minimumReleaseAge` default), so a brand-new release can only be installed the next day. Dependency install scripts run only when allowed in `pnpm-workspace.yaml` (`allowBuilds`).

### Environment variables

`.env` is git-ignored. In CI the same names come from repository secrets.

| Variable                     | Used for                                                                                                                                                                                                |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `VITE_FIREBASE_*`            | Firebase web app config (Project settings → Your apps)                                                                                                                                                  |
| `VITE_GRAVATAR_API_KEY`      | Profile avatars from Gravatar                                                                                                                                                                           |
| `VITE_FCM_VAPID_KEY`         | Optional. Public key of the web push key pair (Project settings → Cloud Messaging → Web Push certificates); push notifications are off without it                                                       |
| `VITE_APP_CHECK_SITE_KEY`    | Optional. reCAPTCHA Enterprise site key for Firebase App Check; App Check is off without it                                                                                                             |
| `VITE_APP_CHECK_DEBUG_TOKEN` | Development only. A registered App Check debug token, kept in the ignored `.env`; ignored in production                                                                                                 |
| `VITE_USE_EMULATORS`         | Development only (not set in the workflow): `true` runs `pnpm dev` against the local Auth, Firestore and Functions emulators (`pnpm emulators`, needs Java 21)                                          |
| `VITE_PLUS_CHECKOUT_URL`     | Optional. Dahlunas project page for prepaid Plus (for example `https://dahlunas.ardeman.com/projects/catat-saja`); Buy stays hidden without it. Before delivery works, set matching secrets (see below) |

Variables are read in one place, `app/lib/utils/environment.ts`.

When developing against Firebase with App Check enabled, create a debug token in Firebase console → App Check → Apps → the web app's menu → Manage debug tokens, and save it as `VITE_APP_CHECK_DEBUG_TOKEN` in `.env`. Restart `pnpm dev` after changing it. This lets local browsers use the same registered token instead of generating unregistered ones that receive HTTP 403. Without that variable, register each browser's token printed in its console. Keep debug tokens private and revoke them in Firebase if exposed. The emulator mode needs no token. See [Firebase's debug provider guide](https://firebase.google.com/docs/app-check/web/debug-provider).

## Commands

| Task                                                                                                                          | Command                                                   |
| ----------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| Install dependencies                                                                                                          | `pnpm install`                                            |
| Dev server                                                                                                                    | `pnpm dev`                                                |
| Lint                                                                                                                          | `pnpm lint`                                               |
| Typecheck the app and the Cloud Functions (generates route types first)                                                       | `pnpm typecheck`                                          |
| Unused files, exports and dependencies                                                                                        | `pnpm knip`                                               |
| Format                                                                                                                        | `pnpm format`                                             |
| Regenerate `public/site.webmanifest` from `scripts/generate-manifest.mjs` and `app/lib/constants/metadata.ts`                 | `pnpm generate:manifest`                                  |
| Redraw every icon in `public/` (PNGs, `favicon.ico`, `logo.svg`) from `scripts/icon/logo.svg`, with Chrome through Playwright | `pnpm generate:icons`                                     |
| Recapture `public/og.png`, the 1200×630 picture chat apps show for a pasted link (`pnpm preview` must be running)             | `pnpm generate:og`                                        |
| Production build (includes the manifest)                                                                                      | `pnpm build`                                              |
| Preview the production build                                                                                                  | `pnpm preview`                                            |
| Build the Cloud Functions (`functions/src` to `functions/lib`)                                                                | `pnpm build:functions`                                    |
| Rewrite `functions/package-lock.json` after changing `functions/package.json` (npm, releases at least a day old)              | `pnpm lock:functions`                                     |
| Run the Auth, Firestore and Functions emulators (with `VITE_USE_EMULATORS=true`; Java 21; builds the functions first)         | `pnpm emulators`                                          |
| Cloud Functions tests: Plus delivery and deleting an account (Auth, Firestore and Functions emulators; Java 21)               | `pnpm test:functions`                                     |
| Deploy Firestore rules and indexes (when pnpm asks which packages may build, choose none: firebase-tools doesn't need them)   | `pnpm dlx firebase-tools@15.33.0 deploy --only firestore` |
| Deploy the Cloud Functions (checks the lockfile and builds them first)                                                        | `pnpm dlx firebase-tools@15.33.0 deploy --only functions` |
| Maintenance mode and the oldest app allowed, with your gcloud sign-in (README → Maintenance mode)                             | `pnpm maintenance status\|on\|off`                        |
| Mark an account as the site owner, with your gcloud sign-in (README → Maintenance mode)                                       | `pnpm staff:owner --email you@example.com`                |
| Reinstall Git hooks                                                                                                           | `pnpm prepare`                                            |

**Checks** — run before every commit and pull request. It must pass with no errors:

```sh
pnpm validate   # lint + typecheck + knip + unit tests
```

**Rules tests** — `pnpm test:rules` runs `tests/firestore-rules.test.mjs` against the Firestore emulator (it needs Java 21). The deploy workflow runs them before every deploy, so they don't have to pass locally.

**Functions tests** — `pnpm test:functions` builds the Functions, writes `functions/.secret.local` (git-ignored), and runs against the Auth, Firestore and Functions emulators (Java 21). The workflow doesn't run it: run it when you change `functions/`. `tests/delete-account.emulator.test.mjs` checks that deleting an account removes everything of that person and nothing of anyone else. `tests/plus-delivery.emulator.test.mjs` posts a signed `deliverPlus` body and checks that `plan` / `planEndsAt` are set, bad signatures are refused, and a repeated order is a no-op. `tests/plus-account.emulator.test.mjs` checks the monthly AI limit, refunds of Plus orders and who gets the email before Plus ends.

**Opening prepaid Plus sales** — keep `VITE_PLUS_CHECKOUT_URL` unset until a production payment has been checked. Then, with the same random values in both places: create Secret Manager secrets `DAHLUNAS_DELIVERY_SECRET` and `PLUS_CHECKOUT_SECRET` for the Firebase project; set Dahlunas `CATATSAJA_DELIVER_URL` (the `deliverPlus` HTTPS URL), `DAHLUNAS_DELIVERY_SECRET` and `PLUS_CHECKOUT_SECRET`; deploy Firestore rules (for `plusDeliveries`) and `deploy --only functions`; set the workflow / hosting `VITE_PLUS_CHECKOUT_URL` to the Dahlunas Catat Saja project page. Emulator runs can use `functions/.secret.local` instead of Secret Manager.

**Refunding Plus** — return the money first (Midtrans dashboard for a card; a bank transfer by hand for a VA payment). Then on Find account, look up the buyer and choose **Record refund** on the order: it takes back the time that order added and cancels the inviter's unpaid share. Owner only.

**Invitation emails** (and the email before Plus ends, which uses the same setup) — before the first deploy that includes `sendInviteEmail`, set up sending in Cloudflare (account `ardeman.com`): onboard `catatsaja.ardeman.com` under Email Service → Email Sending (it adds the SPF and DKIM records), and create an API token that can send email. Then create the Secret Manager secrets `CLOUDFLARE_EMAIL_TOKEN` (the token) and `CLOUDFLARE_ACCOUNT_ID` for the Firebase project, for example with `pnpm dlx firebase-tools@15.33.0 functions:secrets:set CLOUDFLARE_EMAIL_TOKEN`. Without them, deploying the functions fails. Emulator runs read them from `functions/.secret.local`, and a dummy token just records the email as not sent.

**Account email links** — the emails Firebase Auth sends (reset password, verify email, change or restore it) link to Firebase's `https://catatsaja.ardeman.com/__/auth/action`, and Cloudflare redirects that path to the app's own `/auth/action` with the same query. Firebase refuses to change the templates' action URL (`EMAIL_TEMPLATE_UPDATE_NOT_ALLOWED`), and Hosting serves `/__/` before any redirect in `firebase.json`, so the redirect lives in Cloudflare: the `catatsaja` CNAME in the `ardeman.com` zone is proxied, with rules scoped to that host: a configuration rule (SSL Full (strict), since the zone's Flexible would loop on Firebase's HTTPS redirect; Email Obfuscation, Rocket Loader and Browser Integrity Check off, so the HTML stays as built), a cache rule (no Cloudflare cache, origin `Cache-Control` kept, since the zone's 31-day browser TTL would pin old pages), and redirect rules (HTTP to HTTPS, and `/__/auth/action` to `/auth/action`). Only that path is redirected: `/__/auth/handler` and the rest of `/__/` reach Firebase. If Hosting's certificate for the domain stops renewing behind the proxy, the site shows Cloudflare error 526: set the record back to DNS only, which also turns the links back to Firebase's page.

**End-to-end tests** — `pnpm test:e2e` runs four suites sequentially against the Auth and Firestore emulators, using Playwright and the installed Google Chrome (needs Java 21 and port 5199 free):

- `tests/e2e/encryption.test.mjs`: the dependent encryption lifecycle with Ana, Budi and Cici.
- `tests/e2e/sharing.test.mjs`: independent accounts, sharing suggestions and invitations (with the title sealed for the invited person's push devices), inviting by email someone without an account (sent, encrypted, once they sign up and verify the address), read-only note editing, archiving, blocking, trash and restore, a backup download, a task due date kept after a reload, what is written offline (an item, an entry, a new list) surviving a reload and uploading once, encrypted finance month storage, entries copied to another book, a book's groups of categories, budgets, savings goals and keywords (Plus, encrypted, seen by a reader), recurring entries (made from an entry, added and skipped when due, shown in the bell, encrypted), and a free writer using a Plus owner's book to set goals and link an expense to one.
- `tests/e2e/ai.test.mjs`: receipt scanning, quick add, note and task list helpers, dictation (with Chrome’s fake microphone), text from a photo, content from a link and taking back consent, with Gemini replaced by fixed answers, plus health reminders and medicines.
- `tests/e2e/ui.test.mjs`: interface behaviour only: the error page after a crash, adding, editing and reordering tasks and keeping unfinished task input, subtasks (indenting, checking with their item, kept after a reload), touch cursor placement on mobile, note keyboard saving with and without encryption, button and right-click formatting (touch and hold left to the phone), undo and redo in task lists, books and health logs, no typing lost while a new item is being saved (nor an unfinished entry in a new book), the history of an entry's amounts and calculations, account balances following their entries and the history of those balances, card colours and animated emojis kept for Plus, split view (its layout by screen shape, swapping the panes without losing what is typed, and both panes saved on closing), a long encrypted list (opened in the background, newest first, drawn as it is scrolled, searched in full), the one-time notifications step after encryption (as an iPhone outside the installed app, since the emulators have no push service), and the links in account emails (verifying the email while signed in, a used link, and resetting the password) on the app's own page.

The deploy workflow runs the four files in parallel on separate runners, each with its own app and emulators, and runs a failed file once more before it counts as failed. Every suite must pass before a deploy. The system packages Chrome needs are cached per runner image, since Ubuntu's mirror is sometimes slow. A push or pull request that changes only Markdown or `docs/` skips them. Scenarios within each file run in order; the local command stays sequential to avoid port and database conflicts. For adding or splitting suites, follow [AGENTS.md](AGENTS.md).

Locally, run `pnpm validate` and only the E2E file or scenario affected by a change. The full E2E suite is not required locally before each push; CI runs it before deployment. For example, with Java 21 on your path, check task editing with:

```sh
pnpm dlx firebase-tools@15.33.0 emulators:exec --only auth,firestore --project demo-catatsaja 'node --test --test-concurrency=1 --test-name-pattern="task input" tests/e2e/ui.test.mjs'
```

For documentation and static crawler files, no local E2E run is needed. Reuse passing checks when the relevant code is unchanged. Run the full local suite when requested or when investigating a failure that targeted tests cannot resolve.

### Git hooks and commit messages

Husky installs two hooks:

- `pre-commit` runs lint-staged (`.lintstagedrc.cjs`): `eslint --fix` and `prettier --write` on staged code, `prettier --write` on CSS, JSON and Markdown.
- `commit-msg` runs commitlint with `@commitlint/config-conventional`.

Commit subjects use `type(scope)!: description`, with optional scope and `!` for breaking changes, for example `feat(finances): add currency preview`. Common types are `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci` and `chore`.

## Deployment

`.github/workflows/firebase-remix.yml` runs checks on every push to `main`, pull request, every Monday (to catch a runner, Chrome or emulator change before it blocks a deploy) and by hand. **validation** installs dependencies, runs `pnpm validate` and the Firestore rules tests (`pnpm test:rules`, with Java). **changes** looks at what a push or pull request changed; when it is only Markdown or `docs/`, the end-to-end tests are skipped. Otherwise, in parallel, the **e2e** matrix runs each end-to-end test file on its own runner, with its own app, Auth and Firestore emulators, and Chrome installed by Playwright, retrying a failed file once. All four suites finish even if one fails. This shortens the wait at the cost of more runner minutes. **checks** keeps the existing status name for branch protection and fails unless validation and every E2E suite succeed. On a push to `main` or a run by hand on `main`, **build** installs dependencies and builds with the secrets above while the tests run, and keeps `build/client` as an artifact for a day; **deploy** runs after **checks** and **build**, and only uploads that artifact to the live channel of Firebase Hosting, one deploy at a time. A newer push or hand-started run on `main` stops the older run, and a push whose commit is no longer the tip of `main` does not upload, so an older run that finishes later cannot replace a newer release. Nothing comes from the runner image (Node from `.nvmrc`, pnpm from `packageManager`, Java, Chrome and the Firebase CLI pinned or installed), so moving `ubuntu-latest` to a new Ubuntu doesn't change the build; Dependabot (`.github/dependabot.yml`) proposes action updates monthly. Firestore rules, indexes, and Cloud Functions are deployed automatically by the workflow (`deploy-backend` job) on a push or hand-started run on `main` whenever `firestore.rules`, `firestore.indexes.json`, or `functions/` changed since the last run on `main` that succeeded (not just since the previous push, so what a failed run left undeployed goes out with the next one; if that run can't be found, all three are deployed) — in order (rules/indexes first, then functions, then hosting). On `main`, the docs-only test skip compares with that run too. The `FIREBASE_SERVICE_ACCOUNT_CATAT_SAJA` service account needs the corresponding IAM roles (Firestore Rules Admin / Cloud Datastore Index Admin / Cloud Functions Admin / Service Account User) in addition to Firebase Hosting. You can still deploy them manually with `deploy --only firestore` or `deploy --only functions`. Cloud Build installs them with npm, outside the pnpm workspace, from `functions/package-lock.json`: run `pnpm lock:functions` after changing `functions/package.json` (it resolves only releases at least a day old, like pnpm), and `pnpm validate` and the deploy refuse a lockfile that no longer matches. Each deploy leaves a container image in Artifact Registry; the first functions deploy asks how many days to keep them (1 is set), and `pnpm dlx firebase-tools@15.33.0 functions:artifacts:setpolicy --location asia-southeast2 --days 1` changes it later (it fails before that first deploy, which creates the repository). On a project's first 2nd-gen deploy, Firebase may ask for IAM roles for Google's service agents (run the `gcloud` commands it prints, as an owner), and the Firestore trigger can fail while Eventarc's permissions spread: retry it after a few minutes. The functions run on the Blaze plan; a budget alert in Google Cloud Billing warns before costs grow.

The Gemini helpers call the **Agent Platform Gemini API** (formerly Vertex AI) through Firebase AI Logic, billed to the project's Cloud Billing account; the Gemini Developer API is no longer used (its prepaid credit in AI Studio is separate from Cloud Billing). In Firebase console → AI Logic → Settings, the Agent Platform Gemini API is enabled, **Enforce authenticated-users mode** is on (only signed-in people can call Gemini) and AI monitoring is on (token use and errors per feature). Firebase console → Usage and billing → Service-level spend caps holds a monthly cap on the Agent Platform API that pauses Gemini until the next month when reached (change it there as use grows); Google's per-user limit of 100 requests a minute can't be changed.

Hosting (`firebase.json`) serves the prerendered pages as files and every other path `__spa-fallback.html`, without trailing slashes. Pages are sent with `Cache-Control: no-cache` and the hashed files in `/assets/` are cached for a year, so a deploy never leaves browsers with pages that point at deleted files.

The service worker (`public/sw.js`, registered in production builds only) caches the app shell, the public pages and every file of the build (listed into the built `sw.js` by `vite.config.ts`), so the installed app starts offline and every page opens offline; each deploy changes `sw.js`, so browsers install it again and fetch only the new files. Pages are fetched from the network first, so an online visit always gets the latest deploy; Firebase and Firestore requests are not touched. To try the production build with these rules locally: `pnpm build && npx firebase-tools emulators:start --only hosting` (port 5000 is often taken on macOS; it moves to the next free one).

The workflow's service account needs **Secret Manager Viewer** on every secret the functions use (it sees that the secret exists, not its value); without it, deploying the functions fails with a 403. It also needs the project's own role **Function schedule deployer** (`functionScheduleDeployer`: get, create and update Cloud Scheduler jobs) for the scheduled functions. It can't open a new function to the public, so deploy a new callable or HTTPS function once from your own machine with `--only functions:<name>` before pushing it.

### Maintenance mode

For a deploy that could break the app while it runs (a data change, or rules that refuse what the running app writes), close the app first. In the [Firebase console](https://console.firebase.google.com/project/catat-saja/firestore), open the `config` collection and the `app` document (create them the first time) and set the fields below, or use `pnpm maintenance` (`scripts/maintenance.mjs`), which writes only the fields you name through Firestore's REST API with your `gcloud auth login`:

| Field           | Type      | What it does                                                                                                                                    |
| --------------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `maintenance`   | boolean   | `true` shows the maintenance screen instead of the signed-in app and sign-in pages.                                                             |
| `message`       | string    | Optional: shown on that screen, under the standard text (in the language you write).                                                            |
| `until`         | timestamp | Optional: when it is expected to end, shown in each person's time.                                                                              |
| `minAppVersion` | number    | Optional: apps older than this (`appVersion` in `app/lib/constants/app-version.ts`) show "A new version is ready" with a Reload button instead. |

```sh
pnpm maintenance status
pnpm maintenance on --min-app-version 2 --message "Back in a few minutes" --until 2026-10-14T21:00+07:00
pnpm maintenance off
```

For a change to how data is stored, raise `appVersion` in the release. Once Hosting serves it, the workflow raises `minAppVersion` to it (`scripts/require-app-version.mjs`; it never lowers it, so to go back to an older `appVersion`, lower `minAppVersion` by hand first). The workflow's service account needs the role **Cloud Datastore User** (`roles/datastore.user`) for this. Maintenance alone is not enough: it lets a tab left open on the old app resume and write the old format.

Open apps switch at once, without a reload; the public pages (landing, About, How to use and the rest) stay up. Deploy, check the app, then set `maintenance` to `false`. The owner can also do this from Manage site, which calls a Cloud Function; the app still cannot write `config` (`firestore.rules`). Mark that account as owner once with `pnpm staff:owner --email you@example.com` after the rules and Functions that know `staff` are deployed.

### Backups

Firestore backs up the production database every day (kept 7 days) and every Sunday (kept 8 weeks), and delete protection is on. These are settings of the database, not of the repository. The privacy policy names the 8 weeks: change both together. Backups hold Firestore only, not the sign-in accounts (Firebase Authentication) or the rules.

```sh
gcloud firestore backups schedules list --project catat-saja --database='(default)'
gcloud firestore backups list --project catat-saja
```

A backup is restored into a new database, so the running one isn't touched:

```sh
gcloud firestore databases restore --project catat-saja --destination-database=restored \
  --source-backup=projects/catat-saja/locations/asia-southeast2/backups/BACKUP_ID
```

- **Some data is lost or damaged:** compare `restored` with the running database and copy back only the documents that need it, then delete `restored` (it is billed like any database).
- **The whole database is lost:** the app and the Functions only use `(default)`. Turn on maintenance mode first if the database still answers. Check the backup in `restored`, delete what is left of `(default)` (this needs `gcloud firestore databases update --no-delete-protection`), restore the same backup with `--destination-database='(default)'`, deploy the rules and indexes, and turn delete protection and both backup schedules on again.

The command returns before the restore is done: wait for `SUCCESSFUL` in `gcloud firestore operations list --project catat-saja --database=restored`, and a minute or two more if other commands still say it is in the middle of a restore. The restored database has the documents and indexes, but no backup schedules and no released rules, and it starts with delete protection on, so deleting it takes two steps:

```sh
gcloud firestore databases update --project catat-saja --database=restored --no-delete-protection
gcloud firestore databases delete --project catat-saja --database=restored
```

Last tried on 2026-12-25, with that day's backup into `restored`: it took 10 minutes for 177 documents, and every document not changed since the backup was identical to the running one. Replacing `(default)` hasn't been tried.

### Error reports

When a page crashes or an error goes uncaught in the production app, it calls the `reportClientError` Cloud Function, which logs it for [Error Reporting](https://console.cloud.google.com/errors?project=catat-saja) under the service `catatsaja-web`, with the build's commit as its version. Turn on notifications there to get an email about a new error. What a report holds, and why it has no message, is in `docs/decisions.md` (2026-12-25).

Its lines name built files (`assets/…js:1:2345`). To find the source, check out that commit, build it with the production settings and `pnpm exec react-router build --sourcemapClient`, and look the position up in the file's `.map`. Development builds send nothing.

### Push notification log

Each notification sent logs `Push sent` with its kind, how many devices it was for, how many Cloud Messaging accepted (which doesn't prove the phone showed it), and the error codes of the rest: no person, item, token or text. To read the last day:

```sh
gcloud logging read 'jsonPayload.message="Push sent"' --project catat-saja --freshness=1d --format='value(timestamp,jsonPayload.kind,jsonPayload.devices,jsonPayload.sent,jsonPayload.errors)'
```

### Google Search Console

The production build groups shared icons, UI libraries and the small components used by public pages in `vite.config.ts` to reduce script requests. Feature modules keep their separate dynamic imports; avoid merging all shared code into one bundle, which pulls unused app features onto public pages.

`public/sitemap.xml` lists the six prerendered public pages. Keep it in step with `prerender` in `react-router.config.ts` when adding or removing a public page. `public/robots.txt` points crawlers to the sitemap and excludes sign-in and app paths from crawling.

In [Google Search Console](https://search.google.com/search-console), the `ardeman.com` Domain property covers this app's subdomain; verify it with Google's DNS TXT record. A URL-prefix property for `https://catatsaja.ardeman.com/` is also an option. After deploying these files, submit `https://catatsaja.ardeman.com/sitemap.xml` in **Sitemaps**. Use **URL Inspection** to check the homepage and request indexing. See [Google's setup guide](https://support.google.com/webmasters/answer/10267942).

## Project layout

```text
app/
  root.tsx            App shell: Firebase and theme providers, root layout, hydrate fallback
  routes.ts           Flat file routes plus a catch-all (catch-all.tsx)
  routes/             Route modules (thin: each renders one page component)
                        _layout._home.*   public pages (about, help, privacy, terms, changelog)
                        _layout.auth.*    sign in, sign up, forgot password
                        _layout._main.*   signed-in app (notes, tasks, finances, health, split, settings, find-account, manage-site)
  assets/             Animated emojis for cards (see its README)
  apis/firestore/     Firestore reads and writes per collection (note, task, finance, health-log, user, currency)
  apis/ai/            Gemini calls through Firebase AI Logic (receipt, typed entries, note and task list helpers, dictation, text from a photo or a link)
  apis/push.ts        This device's push subscription (Firebase Cloud Messaging)
  components/
    ui/               shadcn/ui primitives (generated)
    base/             Shared app components built on ui/
    layouts/          Navbar, sidebar, footer, root layout
    pages/            One folder per page: index.tsx, context, parts, type.ts
  lib/
    configs/          Firebase and page config
    constants/        Metadata (also the source of the web manifest), Firebase constants
    contexts/         Firebase and theme React contexts
    hooks/            One hook per action (use-get-*, use-create-*, use-update-*, ...)
    types/            Request/response types per domain
    validations/      zod schemas per domain
    utils/            Environment, parsers, auth helpers, cn()
  content/            changelog.ts: release notes for /changelog, in both languages
  localization/       i18next setup; locales/<en|id>/common.json and zod.json
  styles/             tailwind.css (Tailwind 4 config: theme, plugins, colours), Milkdown editor theme
public/               Icons (generated), site.webmanifest (generated), sw.js (offline start, push notifications), robots.txt, sitemap.xml
functions/            Cloud Functions (own pnpm workspace package, Node 24, asia-southeast2 beside Firestore) that send push notifications and invitation emails, deliver Plus and email before it ends, count and limit AI uses, grant a new account's 3-day Plus trial, settle invite rewards and shares, store reports, log the app's errors, delete accounts, and serve Find account and Manage site
scripts/              generate-manifest.mjs, generate-icons.mjs and the logo's vector master (icon/logo.svg)
firestore.rules       Security rules (owner and read/write permission lists)
firestore.indexes.json
```

## Documentation map

Each topic has one home. Update that file instead of copying its content somewhere else.

| File                                                                                                    | Audience                                         | Owns                                                                               |
| ------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | ---------------------------------------------------------------------------------- |
| `README.md`                                                                                             | Everyone                                         | Objective, features, roadmap, setup, commands, deployment, layout                  |
| `AGENTS.md`                                                                                             | AI coding agents (and humans who want the rules) | Definition of done, general conventions, guardrails                                |
| `docs/sharing-and-encryption.md`, `docs/ui-patterns.md`, `docs/installed-app.md`, `docs/ai-features.md` | AI coding agents (and humans who want the rules) | Conventions for one area each, linked from `AGENTS.md`                             |
| `docs/decisions.md`                                                                                     | Everyone                                         | Architectural decisions, one line each with its reason                             |
| `docs/marketing-videos.md`                                                                              | Whoever makes the promo videos                   | Rules for working with the video project from this repo                            |
| `CLAUDE.md`, `GEMINI.md`                                                                                | Claude Code, Gemini CLI                          | Only an import of `AGENTS.md`                                                      |
| `.github/copilot-instructions.md`                                                                       | GitHub Copilot (chat, code review)               | Only a pointer to `AGENTS.md`; `copilot-setup-steps.yml` prepares its coding agent |
| `LICENSE`                                                                                               | Everyone                                         | Terms for using the code (MIT)                                                     |
| `video_marketing.readme` in `external-projects.json` (separate repo)                                    | Whoever makes the promo videos                   | Promo and stories videos, their scripts and uploads                                |

Codex, Cursor, GitHub Copilot and other agents that follow the [AGENTS.md](https://agents.md) convention read `AGENTS.md` directly.

## Forking

Feel free to fork this repository. If you do, please give credit by linking back to [ardeman.com](https://ardeman.com/). Thank you!

## License

[MIT](LICENSE). Third-party packages keep their own licenses, and so do the [animated emojis](app/assets/animated-emojis/README.md) (CC BY 4.0).
