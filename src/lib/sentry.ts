/**
 * Shared Sentry options. This SDK version collects cookies, headers, request and response bodies and
 * query strings by default. Here those carry session cookies, patient names typed into search boxes and
 * clinical records, so every one of them is switched off: only the error and its stack trace are sent.
 */
export const opcionesSentry = (dsn: string | undefined) => ({
  dsn,
  enabled: !!dsn,
  tracesSampleRate: 0,
  dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false },
});
