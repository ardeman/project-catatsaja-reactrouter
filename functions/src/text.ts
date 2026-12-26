// What push notifications say, in the language each device was filed with,
// and the email to someone invited before they have an account.
// The same words as the invitations in the app
// (`app/localization/locales/*/common.json`, `invitations`).

export type TLang = 'en' | 'id'

export type TKind = 'notes' | 'tasks' | 'finances' | 'healthLogs'

const kinds: Record<
  TLang,
  Record<TKind, { titled: string; untitled: string }>
> = {
  en: {
    notes: { titled: 'the note “{title}”', untitled: 'a note' },
    tasks: { titled: 'the list “{title}”', untitled: 'a task list' },
    finances: { titled: 'the book “{title}”', untitled: 'a finance book' },
    healthLogs: {
      titled: 'the health log “{title}”',
      untitled: 'a health log',
    },
  },
  id: {
    notes: { titled: 'catatan “{title}”', untitled: 'sebuah catatan' },
    tasks: { titled: 'daftar “{title}”', untitled: 'sebuah daftar tugas' },
    finances: { titled: 'buku “{title}”', untitled: 'sebuah buku keuangan' },
    healthLogs: {
      titled: 'log kesehatan “{title}”',
      untitled: 'sebuah log kesehatan',
    },
  },
}

const invitation = {
  en: {
    title: 'Invitation',
    message: '{name} shared {item} with you.',
    someone: 'Someone',
  },
  id: {
    title: 'Undangan',
    message: '{name} membagikan {item} denganmu.',
    someone: 'Seseorang',
  },
}

// `body` names only the kind; `detailed` has a `{title}` the device fills
// in from the sealed title, unless it hides details.
export const invitationText = (lang: TLang, kind: TKind, name?: string) => {
  const words = invitation[lang]
  // Without braces, a name can't be taken for a placeholder.
  const sender = name?.replaceAll(/[{}]/g, '').trim() || words.someone
  const message = words.message.replace('{name}', () => sender)
  return {
    title: words.title,
    body: message.replace('{item}', () => kinds[lang][kind].untitled),
    detailed: message.replace('{item}', () => kinds[lang][kind].titled),
  }
}

const inviteEmail = {
  en: {
    subject: '{name} shared {item} with you on Catat Saja',
    intro: '{name} ({from}) shared {item} with you on Catat Saja.',
    how: 'Sign up with this address, {email}, and the invitation will be waiting for you.',
    button: 'Open Catat Saja',
    ignore:
      'You got this email because {name} typed your address. If you don’t know them, ignore it: nothing happens until you sign up.',
  },
  id: {
    subject: '{name} membagikan {item} denganmu di Catat Saja',
    intro: '{name} ({from}) membagikan {item} denganmu di Catat Saja.',
    how: 'Daftar dengan alamat ini, {email}, dan undangannya sudah menunggumu.',
    button: 'Buka Catat Saja',
    ignore:
      'Kamu menerima email ini karena {name} mengetik alamatmu. Kalau kamu tidak mengenalnya, abaikan saja: tidak terjadi apa-apa sampai kamu mendaftar.',
  },
}

const escapeHtml = (text: string) =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')

const emailBody = (
  intro: string,
  how: string,
  link: string,
  button: string,
  small: string,
) => ({
  text: [intro, how, link, small].join('\n\n'),
  html: [
    '<div style="font-family:system-ui,sans-serif;font-size:16px;line-height:1.5;color:#18181b;max-width:480px">',
    `<p>${escapeHtml(intro)}</p>`,
    `<p>${escapeHtml(how)}</p>`,
    `<p><a href="${escapeHtml(link)}" style="display:inline-block;padding:10px 18px;border-radius:8px;background:#18181b;color:#ffffff;text-decoration:none">${escapeHtml(button)}</a></p>`,
    `<p style="font-size:13px;color:#71717a">${escapeHtml(small)}</p>`,
    '</div>',
  ].join(''),
})

// The email to someone invited before they have an account. Names only the
// kind of item: the server never sees an item's title.
export const inviteEmailText = (
  lang: TLang,
  kind: TKind,
  sender: { name?: string; email?: string },
  email: string,
  link: string,
) => {
  const words = inviteEmail[lang]
  const name =
    sender.name?.replaceAll(/[{}\r\n]/g, ' ').trim() || invitation[lang].someone
  const fill = (template: string) =>
    template
      .replace('{name}', () => name)
      .replace('{from}', () => sender.email ?? '')
      .replace('{item}', () => kinds[lang][kind].untitled)
      .replace('{email}', () => email)
  const intro = fill(words.intro).replace(' ()', '')
  const how = fill(words.how)
  const ignore = fill(words.ignore)
  return {
    subject: fill(words.subject),
    ...emailBody(intro, how, link, words.button, ignore),
  }
}

const plusEnding = {
  en: {
    subject: 'Your Catat Saja Plus ends on {date}',
    intro:
      'Your Catat Saja Plus ends on {date}. It doesn’t renew by itself, so nothing will be charged.',
    how: 'To keep it, open Catat Saja, open the account menu and tap your plan. New time is added after the time you still have.',
    button: 'Open Catat Saja',
    ignore:
      'If you don’t extend it, everything you wrote stays and the core of the app stays free. This is the only reminder for this date.',
  },
  id: {
    subject: 'Catat Saja Plus-mu berakhir {date}',
    intro:
      'Catat Saja Plus-mu berakhir pada {date}. Plus tidak diperpanjang otomatis, jadi tidak ada yang ditagih.',
    how: 'Untuk melanjutkan, buka Catat Saja, buka menu akun, lalu ketuk paketmu. Waktu baru ditambahkan setelah waktu yang masih kamu punya.',
    button: 'Buka Catat Saja',
    ignore:
      'Kalau tidak diperpanjang, semua yang sudah kamu tulis tetap ada dan fitur inti tetap gratis. Ini satu-satunya pengingat untuk tanggal ini.',
  },
}

// The email in the last week of a Plus someone bought. The date is Jakarta's:
// the server doesn't know the person's time zone.
export const plusEndingText = (lang: TLang, endsAt: Date, link: string) => {
  const words = plusEnding[lang]
  const date = new Intl.DateTimeFormat(lang === 'id' ? 'id-ID' : 'en-GB', {
    dateStyle: 'long',
    timeZone: 'Asia/Jakarta',
  }).format(endsAt)
  const fill = (template: string) => template.replace('{date}', () => date)
  return {
    subject: fill(words.subject),
    ...emailBody(
      fill(words.intro),
      words.how,
      link,
      words.button,
      words.ignore,
    ),
  }
}

const reminder = {
  en: {
    medicine: { title: 'Medicine', body: 'It’s time for a medicine dose.' },
    reminder: { title: 'Health reminder', body: 'A health reminder is due.' },
    task: { title: 'Task due', body: 'A task is due.' },
    bill: { title: 'Bill due', body: 'A recurring entry is due.' },
  },
  id: {
    medicine: { title: 'Obat', body: 'Waktunya minum obat.' },
    reminder: {
      title: 'Pengingat kesehatan',
      body: 'Ada pengingat kesehatan.',
    },
    task: { title: 'Tugas jatuh tempo', body: 'Ada tugas yang jatuh tempo.' },
    bill: {
      title: 'Catatan rutin jatuh tempo',
      body: 'Ada catatan rutin yang jatuh tempo.',
    },
  },
}

export type TReminderKind = 'medicine' | 'reminder' | 'task' | 'bill'

// A reminder says only whether it is a medicine, a health reminder, a
// task or a recurring entry; the device fills in the whole sentence from
// the sealed text, unless it hides details.
export const reminderText = (lang: TLang, kind: TReminderKind) => ({
  ...reminder[lang][kind],
  detailed: '{title}',
})
