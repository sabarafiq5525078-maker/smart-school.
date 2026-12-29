// Local Supabase-compatible gateway for testing: /rest -> PostgREST, /auth (GoTrue subset), /storage (with real RLS policy checks)
import http from 'node:http'; import crypto from 'node:crypto'; import fs from 'node:fs'; import path from 'node:path';
import pg from 'pg';
const SECRET = 'super-secret-jwt-token-with-at-least-32-characters-long';
const b64 = (b) => Buffer.from(b).toString('base64url');
const sign = (p) => { const h = b64(JSON.stringify({ alg: 'HS256', typ: 'JWT' })), body = b64(JSON.stringify(p)); return `${h}.${body}.${crypto.createHmac('sha256', SECRET).update(`${h}.${body}`).digest('base64url')}`; };
const verify = (t) => { try { const [h, b, s] = t.split('.'); if (crypto.createHmac('sha256', SECRET).update(`${h}.${b}`).digest('base64url') !== s) return null; const p = JSON.parse(Buffer.from(b, 'base64url').toString()); if (p.exp && p.exp < Date.now() / 1000) return null; return p; } catch { return null; } };
if (process.argv[2] === 'keys') { const exp = 4102444800; console.log(JSON.stringify({ anon: sign({ role: 'anon', iss: 'supabase', exp }), service: sign({ role: 'service_role', iss: 'supabase', exp }) })); process.exit(0); }

const db = new pg.Pool({ connectionString: 'postgres://gw:gwpw@127.0.0.1:5432/smartschool' });
const STORE = '/tmp/ss-storage'; fs.mkdirSync(STORE, { recursive: true });
const refresh = new Map(); const mails = [];
const send = (res, code, obj, extra = {}) => { const body = obj === undefined ? '' : JSON.stringify(obj); res.writeHead(code, { 'content-type': 'application/json', ...extra }); res.end(body); };
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS', 'access-control-expose-headers': '*' };
const body = (req) => new Promise((r) => { const c = []; req.on('data', (d) => c.push(d)); req.on('end', () => r(Buffer.concat(c))); });
const userJson = (u) => ({ id: u.id, aud: 'authenticated', role: 'authenticated', email: u.email, email_confirmed_at: u.email_confirmed_at, app_metadata: { provider: 'email' }, user_metadata: u.raw_user_meta_data || {}, identities: [{ id: u.id }], factors: [], created_at: u.created_at, banned_until: u.banned_until });
const session = (u) => { const exp = Math.floor(Date.now() / 1000) + 3600; const rt = crypto.randomBytes(16).toString('hex'); refresh.set(rt, u.id);
  return { access_token: sign({ sub: u.id, role: 'authenticated', aud: 'authenticated', email: u.email, aal: 'aal1', amr: [{ method: 'password' }], session_id: crypto.randomUUID(), exp }), token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: rt, user: userJson(u) }; };
const isService = (req) => verify((req.headers.authorization || '').replace(/^Bearer\s+/i, ''))?.role === 'service_role';

function multipartFile(buf, ct) { const m = /boundary=(.+)$/.exec(ct || ''); if (!m) return buf; const bd = Buffer.from('--' + m[1]); let pos = buf.indexOf(bd); const parts = [];
  while (pos !== -1) { const next = buf.indexOf(bd, pos + bd.length); if (next === -1) break; const part = buf.subarray(pos + bd.length + 2, next - 2); const he = part.indexOf('\r\n\r\n'); const head = part.subarray(0, he).toString(); if (/filename=/.test(head) || /name="(?!cacheControl)/.test(head)) parts.push(part.subarray(he + 4)); pos = next; }
  return parts.length ? parts[parts.length - 1] : buf; }

async function storageAllowed(tok, op, bucket, name) { // evaluates the REAL storage.objects policies from migration 001 as that user
  const claims = verify(tok); if (!claims) return false; if (claims.role === 'service_role') return true;
  const c = await db.connect(); try { await c.query('begin'); await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(claims)]); await c.query('set local role authenticated');
    if (op === 'insert') await c.query('insert into storage.objects(bucket_id,name,owner) values ($1,$2,$3)', [bucket, name, claims.sub]);
    else { const r = await c.query('select 1 from storage.objects where bucket_id=$1 and name=$2', [bucket, name]); if (!r.rowCount) { await c.query('rollback'); return false; } }
    await c.query('rollback'); return true; } catch { await c.query('rollback').catch(() => {}); return false; } finally { c.release(); } }

http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x'); const p = u.pathname;
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end(); }
  for (const [k, v] of Object.entries(cors)) res.setHeader(k, v);
  try {
    if (p.startsWith('/rest/v1/')) { const pr = http.request({ host: '127.0.0.1', port: 3001, path: p.slice(8) + u.search, method: req.method, headers: req.headers }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); }); pr.on('error', (e) => send(res, 502, { message: String(e) })); req.pipe(pr); return; }
    if (p === '/_test/mails') return send(res, 200, mails);
    if (p === '/_test/confirm') { await db.query('update auth.users set email_confirmed_at=now() where lower(email)=lower($1)', [u.searchParams.get('email')]); return send(res, 200, { ok: true }); }
    if (p === '/auth/v1/token') { const b = JSON.parse((await body(req)).toString() || '{}'); const gt = u.searchParams.get('grant_type');
      if (gt === 'password') { const r = await db.query('select *, (encrypted_password = crypt($2, encrypted_password)) as ok from auth.users where lower(email)=lower($1)', [b.email, b.password || '']);
        const x = r.rows[0]; if (!x || !x.ok) return send(res, 400, { error: 'invalid_grant', error_description: 'Invalid login credentials', code: 400, msg: 'Invalid login credentials' });
        if (!x.email_confirmed_at) return send(res, 400, { error: 'invalid_grant', error_description: 'Email not confirmed', code: 400, msg: 'Email not confirmed' });
        if (x.banned_until && new Date(x.banned_until) > new Date()) return send(res, 400, { error: 'invalid_grant', error_description: 'User is banned', code: 400, msg: 'User is banned' });
        return send(res, 200, session(x)); }
      if (gt === 'refresh_token') { const id = refresh.get(b.refresh_token); const r = id && await db.query('select * from auth.users where id=$1', [id]); if (!r?.rows[0]) return send(res, 400, { error: 'invalid_grant', error_description: 'Invalid Refresh Token', code: 400, msg: 'Invalid Refresh Token' }); return send(res, 200, session(r.rows[0])); } }
    if (p === '/auth/v1/user' && req.method === 'GET') { const c = verify((req.headers.authorization || '').replace(/^Bearer\s+/i, '')); if (!c?.sub) return send(res, 401, { code: 401, msg: 'invalid JWT' }); const r = await db.query('select * from auth.users where id=$1', [c.sub]); return r.rows[0] ? send(res, 200, userJson(r.rows[0])) : send(res, 404, { msg: 'not found' }); }
    if (p === '/auth/v1/user' && req.method === 'PUT') { const c = verify((req.headers.authorization || '').replace(/^Bearer\s+/i, '')); const b = JSON.parse((await body(req)).toString() || '{}'); if (b.password) await db.query(`update auth.users set encrypted_password=crypt($1, gen_salt('bf')) where id=$2`, [b.password, c.sub]); const r = await db.query('select * from auth.users where id=$1', [c.sub]); return send(res, 200, userJson(r.rows[0])); }
    if (p === '/auth/v1/logout') return send(res, 204);
    if (p === '/auth/v1/signup') { const b = JSON.parse((await body(req)).toString() || '{}'); const ex = await db.query('select 1 from auth.users where lower(email)=lower($1)', [b.email]);
      if (ex.rowCount) return send(res, 200, { id: crypto.randomUUID(), aud: 'authenticated', email: b.email, identities: [], user_metadata: b.data || {} });   // obfuscated duplicate, like real Supabase with confirmation on
      try { const r = await db.query(`insert into auth.users(email, encrypted_password, raw_user_meta_data) values ($1, crypt($2, gen_salt('bf')), $3) returning *`, [b.email, b.password, b.data || {}]); mails.push({ to: b.email, type: 'confirm' }); return send(res, 200, userJson(r.rows[0])); }
      catch (e) { return send(res, 500, { code: 500, error_code: 'unexpected_failure', msg: 'Database error saving new user' }); } }
    if (p.startsWith('/auth/v1/admin/users')) { if (!isService(req)) return send(res, 401, { msg: 'not admin' }); const id = p.split('/')[5];
      if (req.method === 'POST' && !id) { const b = JSON.parse((await body(req)).toString() || '{}'); try { const r = await db.query(`insert into auth.users(email, encrypted_password, email_confirmed_at, raw_user_meta_data) values ($1, crypt($2, gen_salt('bf')), $3, $4) returning *`, [b.email, b.password, b.email_confirm ? new Date() : null, b.user_metadata || {}]); return send(res, 200, userJson(r.rows[0])); } catch (e) { return send(res, /duplicate|unique/i.test(String(e)) && /email/.test(String(e)) ? 422 : 500, { code: 422, msg: /users_email_key/.test(String(e)) ? 'A user with this email address has already been registered' : 'Database error creating new user' }); } }
      if (req.method === 'GET') { const r = await db.query('select * from auth.users where id=$1', [id]); return r.rows[0] ? send(res, 200, userJson(r.rows[0])) : send(res, 404, { msg: 'User not found' }); }
      if (req.method === 'PUT') { const b = JSON.parse((await body(req)).toString() || '{}'); if (b.password) await db.query(`update auth.users set encrypted_password=crypt($1, gen_salt('bf')) where id=$2`, [b.password, id]); if (b.ban_duration) await db.query(`update auth.users set banned_until = case when $1='none' then null else now() + interval '100 years' end where id=$2`, [b.ban_duration, id]); const r = await db.query('select * from auth.users where id=$1', [id]); return send(res, 200, userJson(r.rows[0])); }
      if (req.method === 'DELETE') { await db.query('delete from auth.users where id=$1', [id]); return send(res, 200, {}); } }
    if (p.startsWith('/storage/v1/object/public/') && req.method === 'GET') { const f = path.join(STORE, decodeURIComponent(p.slice('/storage/v1/object/public/'.length))); return fs.existsSync(f) ? (res.writeHead(200, { 'content-type': 'image/png' }), res.end(fs.readFileSync(f))) : send(res, 404, { message: 'not found' }); }
    if (p.startsWith('/storage/v1/object/sign/') && req.method === 'POST') { const [bucket, ...rest] = p.slice('/storage/v1/object/sign/'.length).split('/'); const name = decodeURIComponent(rest.join('/')); const tok = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
      if (!(await storageAllowed(tok, 'select', bucket, name))) return send(res, 400, { error: 'Object not found', message: 'Object not found', statusCode: '404' }); return send(res, 200, { signedURL: `/object/sign/${bucket}/${rest.join('/')}?token=${crypto.randomBytes(8).toString('hex')}` }); }
    if (p.startsWith('/storage/v1/object/sign/') && req.method === 'GET') { const f = path.join(STORE, decodeURIComponent(p.slice('/storage/v1/object/sign/'.length))); return fs.existsSync(f) ? (res.writeHead(200, { 'content-type': 'image/png' }), res.end(fs.readFileSync(f))) : send(res, 404, { message: 'not found' }); }
    if (p.startsWith('/storage/v1/object/') && (req.method === 'POST' || req.method === 'PUT')) { const [bucket, ...rest] = p.slice('/storage/v1/object/'.length).split('/'); const name = decodeURIComponent(rest.join('/')); const tok = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
      const raw = await body(req); if (!(await storageAllowed(tok, 'insert', bucket, name))) return send(res, 403, { statusCode: '403', error: 'Unauthorized', message: 'new row violates row-level security policy' });
      const data = /multipart/.test(req.headers['content-type'] || '') ? multipartFile(raw, req.headers['content-type']) : raw; const f = path.join(STORE, bucket, name); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, data);
      await db.query('insert into storage.objects(bucket_id,name) values ($1,$2)', [bucket, name]).catch(() => {}); return send(res, 200, { Key: `${bucket}/${name}`, Id: crypto.randomUUID() }); }
    send(res, 404, { message: 'no route ' + p });
  } catch (e) { console.error(e); send(res, 500, { message: String(e) }); }
}).listen(54321, () => console.log('gateway on 54321'));
