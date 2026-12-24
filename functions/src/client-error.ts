// Checks an error report from the app and writes it as a log entry Error
// Reporting understands. The app already leaves out messages and ids
// (`app/lib/utils/error-report.ts`); anything that doesn't have exactly the
// expected form is refused here too, so free text can't reach the log.
// No imports, so the tests run it in plain Node.

const matching = (value: unknown, pattern: RegExp) =>
  typeof value === 'string' && pattern.test(value) ? value : undefined

export const toLogEntry = (value: unknown) => {
  if (typeof value !== 'object' || value === null) return
  const body = value as Record<string, unknown>
  const source = matching(body.source, /^(?:page|background)$/)
  const name = matching(body.name, /^[A-Za-z]{1,40}$/)
  const page = matching(
    body.page,
    /^\/(?:(?:[a-z-]{1,20}|:id)(?:\/(?!$)|$)){0,4}$/,
  )
  const browser = matching(
    body.browser,
    /^[A-Za-z ]{1,20}(?: \d{1,4})?, [A-Za-z]{1,10}$/,
  )
  const build = matching(body.build, /^[\da-f]{1,40}$/)
  const code =
    body.code === undefined
      ? ''
      : matching(body.code, /^[a-z][A-Za-z\d/-]{0,59}$/)
  if (
    !source ||
    !name ||
    !page ||
    !browser ||
    !build ||
    code === undefined ||
    !Array.isArray(body.frames) ||
    body.frames.length > 12
  )
    return
  const frames = body.frames.map((frame) =>
    matching(frame, /^assets\/[\w.-]{1,100}\.js:\d{1,7}:\d{1,7}$/),
  )
  if (frames.includes(undefined)) return

  const title = `${name}: ${code || 'no code'} on ${page}`
  return {
    severity: 'ERROR' as const,
    // Makes Error Reporting take the entry even without a stack.
    '@type':
      'type.googleapis.com/google.devtools.clouderrorreporting.v1beta1.ReportedErrorEvent',
    message: [title, ...frames.map((frame) => `    at ${frame}`)].join('\n'),
    serviceContext: { service: 'catatsaja-web', version: build },
    source,
    page,
    browser,
  }
}
