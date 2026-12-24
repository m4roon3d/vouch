/** Google Drive, straight from the browser. vouch asks only for `drive.file`, so it can see files it made and nothing else. */
export const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() ?? ''
const SCOPE = 'https://www.googleapis.com/auth/drive.file'
const TOKEN = 'vouch:token' // this tab only
export interface Token { value: string; until: number; email: string }
export interface DriveFile { id: string; name: string; md5Checksum?: string; modifiedTime?: string }
export class DriveError extends Error { constructor(public kind: 'signin' | 'gone' | 'net' | 'full' | 'off', m: string) { super(m) } }

interface TokenResponse { access_token?: string; expires_in?: string | number; error?: string }
interface Gis { accounts: { oauth2: { initTokenClient(o: object): { requestAccessToken(o?: object): void }; hasGrantedAllScopes(r: object, s: string): boolean } } }
const gis = () => (window as unknown as { google?: Gis }).google
let loading: Promise<void> | null = null
/** Loaded ahead of time so the sign-in window opens straight from the person's tap. */
export function prepare(): Promise<void> {
  if (!CLIENT_ID || gis()?.accounts?.oauth2) return Promise.resolve()
  return loading ??= new Promise<void>((ok, no) => {
    const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true
    s.onload = () => ok(); s.onerror = () => { loading = null; s.remove(); no(new DriveError('net', 'Google couldn\'t be reached. Check your connection, or whether something is blocking accounts.google.com.')) }
    document.head.append(s)
  })
}
let tok: Token | null = null
try { tok = JSON.parse(sessionStorage.getItem(TOKEN) ?? 'null') } catch { /* storage is off */ }
const keep = (t: Token | null) => { tok = t; try { if (t) sessionStorage.setItem(TOKEN, JSON.stringify(t)); else sessionStorage.removeItem(TOKEN) } catch { /* fine */ } }
export const tokenFor = (email: string) => tok && tok.until > Date.now() + 60000 && (!email || tok.email === email) ? tok : null

/** Must be called from a tap. Returns the account that was chosen. */
export async function connect(hint = ''): Promise<Token> {
  await prepare()
  const g = gis(); if (!g) throw new DriveError('net', 'Google sign-in didn\'t load. Try again.')
  const r = await new Promise<TokenResponse>((ok, no) => {
    g.accounts.oauth2.initTokenClient({ client_id: CLIENT_ID, scope: SCOPE, login_hint: hint || undefined, prompt: hint ? '' : 'select_account',
      callback: ok, error_callback: (e: { type?: string }) => no(new DriveError('signin', e?.type === 'popup_failed_to_open' ? 'Your browser blocked the Google window. Allow pop-ups for this site and try again.' : 'Google sign-in was closed before it finished.')) }).requestAccessToken()
  })
  if (!r.access_token) throw new DriveError('signin', 'Google didn\'t give access. Try again.')
  if (!g.accounts.oauth2.hasGrantedAllScopes(r, SCOPE)) throw new DriveError('signin', 'The Google Drive box was left unticked. Try again and tick it, or vouch can\'t save there.')
  keep({ value: r.access_token, until: Date.now() + Number(r.expires_in ?? 3600) * 1000, email: '' })
  const who = await call<{ user: { emailAddress: string } }>('/drive/v3/about?fields=user(emailAddress)')
  keep({ ...tok!, email: who.user.emailAddress }); return tok!
}
/** Drops this tab's access. It doesn't revoke the permission, because that could cut vouch off from files it made. */
export const forget = () => keep(null)

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!tok) throw new DriveError('signin', 'Sign in to Google again.')
  let r: Response
  try { r = await fetch('https://www.googleapis.com' + path, { ...init, headers: { ...init.headers, authorization: `Bearer ${tok.value}` } }) }
  catch { throw new DriveError('net', 'Google Drive couldn\'t be reached.') }
  if (r.ok) return (r.headers.get('content-type')?.includes('json') ? r.json() : r.text()) as Promise<T>
  const why = JSON.stringify(await r.json().catch(() => ({})))
  if (r.status === 401) { keep(null); throw new DriveError('signin', 'Sign in to Google again.') }
  if (r.status === 404) throw new DriveError('gone', 'The file is no longer in Google Drive.')
  if (/storageQuotaExceeded/.test(why)) throw new DriveError('full', 'Google Drive is full.')
  if (/accessNotConfigured|SERVICE_DISABLED/.test(why)) throw new DriveError('off', 'The Google Drive API isn\'t switched on for this app yet.')
  throw new DriveError('net', `Google Drive returned an error (${r.status}).`)
}
const F = 'id,name,md5Checksum,modifiedTime'
export const list = async () => (await call<{ files: DriveFile[] }>(`/drive/v3/files?${new URLSearchParams({ q: "trashed=false and appProperties has { key='app' and value='vouch' }", fields: `files(${F})`, orderBy: 'modifiedTime desc', pageSize: '50' })}`)).files
export async function info(id: string): Promise<DriveFile> {
  const f = await call<DriveFile & { trashed?: boolean }>(`/drive/v3/files/${encodeURIComponent(id)}?fields=${F},trashed`)
  if (f.trashed) throw new DriveError('gone', 'The file is in your Google Drive bin.')
  return f
}
export const download = (id: string) => call<unknown>(`/drive/v3/files/${encodeURIComponent(id)}?alt=media`)
export const overwrite = (id: string, body: string) => call<DriveFile>(`/upload/drive/v3/files/${encodeURIComponent(id)}?uploadType=media&fields=${F}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body })
export function create(name: string, body: string): Promise<DriveFile> {
  const b = 'vouch' + Math.random().toString(36).slice(2)
  const meta = { name, mimeType: 'application/json', description: 'Your vouch evidence and CVs. Open it from vouch. Deleting it stops syncing.', appProperties: { app: 'vouch' } }
  return call<DriveFile>(`/upload/drive/v3/files?uploadType=multipart&fields=${F}`, { method: 'POST', headers: { 'content-type': `multipart/related; boundary=${b}` },
    body: `--${b}\r\ncontent-type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\ncontent-type: application/json\r\n\r\n${body}\r\n--${b}--` })
}
