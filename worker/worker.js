// 智慧機甲研究所：後端 API（Cloudflare Worker + D1）
// 網頁本身放在 Vercel，/api/* 轉到這裡。檢定在這裡評分，檢定牌不會送到學生的瀏覽器。
import { compileProject, mission, cleanExamples, cleanPhotos, visGuess, rng, TASKS, RULES, passOf } from '../public/js/engine.js';
import { roomOf } from '../public/js/scenes.js';
import * as T1 from './data-t1.js';
import { EXAM3D } from './data-t1-3d.js';
import { EXAM_T2 } from './data-t2-3d.js';
import { EXAM_T3 } from './data-t3-3d.js';
import { EXAM_T4 } from './data-t4-3d.js';
import { EXAM_T5 } from './data-t5-3d.js';
const DATA = { t1: T1 };
const now = () => Date.now();
const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const fail = (msg, s = 400) => json({ error: msg }, s);
const int = v => (v == null || v === '' || !Number.isFinite(+v)) ? null : Math.floor(+v);
const tok = (n = 24) => { const a = new Uint8Array(n); crypto.getRandomValues(a); return [...a].map(x => x.toString(16).padStart(2, '0')).join(''); };
async function hash(pw, salt) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
  const b = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 10000 }, k, 256);
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
const pub = u => ({ id: u.id, role: u.role, name: u.name, cls: u.cls, seat: u.seat, login: u.login });
const day = () => new Date(now() + 8 * 3600e3).toISOString().slice(0, 10);
const MAXPROJ = 400000;
// 學生密碼：全形轉半形、去掉前後空白、不分大小寫（避免中文輸入法、大寫鎖定造成打不進去）
const stuPw = pw => String(pw ?? '').normalize('NFKC').trim().toLowerCase();
const PW_OK = /^[\x21-\x7e]{4,30}$/;

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return fail('not found', 404);
    try { return await api(req, env, url, url.pathname.slice(5)); }
    catch (e) { console.error(e); return fail('伺服器出錯：' + (e && e.message || e), 500); }
  },
};

async function api(req, env, url, p) {
  const db = env.DB, q = k => url.searchParams.get(k);
  const body = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
  const first = (sql, ...a) => db.prepare(sql).bind(...a).first();
  const all = async (sql, ...a) => (await db.prepare(sql).bind(...a).all()).results;
  const run = (sql, ...a) => db.prepare(sql).bind(...a).run();

  /* ---------- 不用登入 ---------- */
  // 第一次使用：還沒有管理員時，教師頁會請人自己設定管理員密碼（設好後這兩個入口就失效）
  const noAdmin = async () => !(await first("SELECT id FROM users WHERE role='admin' LIMIT 1"));
  if (p === 'setup-status') return json({ need: await noAdmin() });
  if (p === 'setup') {
    if (req.method !== 'POST') return fail('not found', 404);
    if (!(await noAdmin())) return fail('管理員帳號已經建立過了，請直接登入', 403);
    const pw = String(body.pw || '');
    if (pw.length < 6) return fail('密碼至少 6 個字');
    const salt = tok(8);
    try { await run("INSERT INTO users (role, login, name, pw_hash, salt, created_at) VALUES ('admin','admin','系統管理員',?,?,?)", await hash(pw, salt), salt, now()); }
    catch (e) { return fail('管理員帳號已經建立過了，請直接登入', 403); }
    const u = await first("SELECT * FROM users WHERE login='admin'"), t = tok();
    await run('INSERT INTO sessions (token, user_id, created_at, last_at) VALUES (?,?,?,?)', t, u.id, now(), now());
    return json({ token: t, user: pub(u), now: now() });
  }
  if (p === 'login') {
    // 學生、老師、管理員都用 帳號＋密碼 登入；學生帳號由老師開
    const login = String(body.login || '').normalize('NFKC').trim().toLowerCase();
    let u = await first('SELECT * FROM users WHERE login=?', login);
    if (!u && login === 'admin' && env.ADMIN_PASSWORD && body.pw === env.ADMIN_PASSWORD) {
      const salt = tok(8);
      await run("INSERT INTO users (role, login, name, pw_hash, salt, created_at) VALUES ('admin','admin','系統管理員',?,?,?)", await hash(body.pw, salt), salt, now());
      u = await first("SELECT * FROM users WHERE login='admin'");
    }
    const raw = String(body.pw || '');
    const tries = u && u.role === 'student' ? [stuPw(raw), raw, raw.normalize('NFKC').trim()] : [raw];
    let ok = false; if (u && u.active && u.pw_hash) for (const t of tries) if (u.pw_hash === await hash(t, u.salt)) { ok = true; break; }
    if (!ok) return fail(u && !u.active ? '這個帳號已經停用，請找老師' : '帳號或密碼不對', 401);
    const t = tok();
    await run('INSERT INTO sessions (token, user_id, created_at, last_at) VALUES (?,?,?,?)', t, u.id, now(), now());
    return json({ token: t, user: pub(u), now: now() });
  }

  /* ---------- 登入後 ---------- */
  const auth = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const ses = auth && await first('SELECT * FROM sessions WHERE token=?', auth);
  if (!ses) return fail('請重新登入', 401);
  const me = await first('SELECT * FROM users WHERE id=? AND active=1', ses.user_id);
  if (!me) return fail('請重新登入', 401);
  if (now() - ses.last_at > 600e3) await run('UPDATE sessions SET last_at=? WHERE token=?', now(), auth);
  const staff = me.role === 'teacher' || me.role === 'admin';

  if (p === 'me') return json({ user: pub(me), now: now() });
  if (p === 'logout') { await run('DELETE FROM sessions WHERE token=?', auth); return json({ ok: true }); }
  if (p === 'pw') {
    if (me.role === 'student') return fail('學生的密碼請找老師更改');
    if (me.pw_hash !== await hash(String(body.old || ''), me.salt)) return fail('舊密碼不對');
    if (String(body.pw || '').length < 6) return fail('新密碼至少 6 個字');
    const salt = tok(8); await run('UPDATE users SET pw_hash=?, salt=? WHERE id=?', await hash(String(body.pw), salt), salt, me.id);
    return json({ ok: true });
  }

  if (p === 'save') {
    if (req.method === 'POST') {
      const data = JSON.stringify(body.data || {}); if (data.length > 100000) return fail('存檔太大');
      const proj = body.project == null ? null : String(body.project);
      if (proj && proj.length > MAXPROJ) return fail('作品太大了，請刪掉用不到的積木');
      if (proj) await run('INSERT INTO saves (user_id, data, project, updated_at) VALUES (?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET data=excluded.data, project=excluded.project, updated_at=excluded.updated_at', me.id, data, proj, now());
      else await run('INSERT INTO saves (user_id, data, updated_at) VALUES (?,?,?) ON CONFLICT(user_id) DO UPDATE SET data=excluded.data, updated_at=excluded.updated_at', me.id, data, now());
      return json({ ok: true, now: now() });
    }
    const s = await first('SELECT data, project FROM saves WHERE user_id=?', me.id);
    const best = await all('SELECT task, MAX(score) best, COUNT(*) n FROM exams WHERE user_id=? GROUP BY task', me.id);
    return json({ data: s && s.data ? JSON.parse(s.data) : null, project: s ? s.project : null, best, now: now() });
  }
  if (p === 'version') { // 每次試跑、上傳都留一版
    const proj = String(body.project || ''); if (proj.length > MAXPROJ) return fail('作品太大了');
    const kind = ['test', 'paint'].includes(body.kind) ? body.kind : 'test';
    await run('INSERT INTO versions (user_id, kind, project, stats, result, created_at) VALUES (?,?,?,?,?,?)', me.id, kind, proj, JSON.stringify(body.stats || null), JSON.stringify(body.result || null), now());
    await run('INSERT INTO telemetry (user_id, day, tests) VALUES (?,?,1) ON CONFLICT(user_id, day) DO UPDATE SET tests=tests+1', me.id, day());
    return json({ ok: true });
  }
  if (p === 'telemetry') {
    const ms = Math.max(0, Math.min(3600e3, int(body.active_ms) || 0)), ed = Math.max(0, Math.min(5000, int(body.edits) || 0));
    if (ms || ed) await run('INSERT INTO telemetry (user_id, day, active_ms, edits) VALUES (?,?,?,?) ON CONFLICT(user_id, day) DO UPDATE SET active_ms=active_ms+excluded.active_ms, edits=edits+excluded.edits', me.id, day(), ms, ed);
    return json({ ok: true });
  }
  if (p === 'exam') { // 檢定：伺服器自己編譯、自己抽題、自己評分（3D 畫面的特徵只放在伺服器）
    const task = TASKS[body.task]; if (!task) return fail('沒有這一題');
    const proj = String(body.project || ''); if (!proj || proj.length > MAXPROJ) return fail('作品太大了，請刪掉用不到的積木');
    const last = await first('SELECT created_at FROM exams WHERE user_id=? ORDER BY id DESC LIMIT 1', me.id);
    if (last && now() - last.created_at < 8000) return fail('機甲整備中，幾秒後再檢定');
    let ir; try { ir = compileProject(proj); } catch (e) { return fail('程式讀不出來，請重新整理網頁再試一次'); }
    const photos = cleanPhotos(task, body.photos);
    if (new Set(photos.map(p => p.cls)).size < 2) return fail('至少要拍兩類東西給機甲看');
    // 題目 1：每個時段從那間房間的檢定畫面裡抽一個；題目 2、3：從全部的畫面裡抽（不重複）
    const seed = 1 + Math.floor(Math.random() * 999999), R = rng(seed), used = new Set(), pool = [];
    const ALL = { t2: EXAM_T2, t3: EXAM_T3, t4: EXAM_T4, t5: EXAM_T5 }[task.id];
    if (ALL) while (pool.length < RULES.EVENTS) {
      const k = Math.floor(R() * ALL.length); if (used.has(k)) continue; used.add(k);
      const x = ALL[k]; pool.push({ id: 'g' + k, truth: x.truth, vec: x.vec, room: x.room, scene: x.scene, temp: x.scene.temp });
    }
    else for (let i = 0; i < RULES.EVENTS; i++) {
      const room = roomOf(task.id, 7 + i), list = EXAM3D[room] || []; let k, tries = 0;
      do { k = Math.floor(R() * list.length); } while (used.has(room + k) && ++tries < 50);
      used.add(room + k); pool.push({ id: room + k, truth: list[k].truth, vec: list[k].vec, item: list[k].item, room });
    }
    const r = mission(task, ir, {}, pool, {}, seed, RULES.EVENTS, card => {
      const g = visGuess(card.vec, photos, task.sim); return { label: g.label, conf: g.conf, near: [] };
    }, true), c = r.count;
    const per = Object.fromEntries(Object.keys(task.classes).map(k => [k, photos.filter(p => p.cls === k).length]));
    await db.batch([
      db.prepare('INSERT INTO exams (user_id, task, score, n_right, n_ask, n_fuss, n_miss, n_harm, used, ex, stats, seed, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(me.id, task.id, r.score, c.right || 0, (c.ask || 0) + (c.askOver || 0), c.fuss || 0, c.miss || 0, c.harm || 0, photos.length, JSON.stringify(per), JSON.stringify(ir.stats), seed, now()),
      db.prepare('INSERT INTO versions (user_id, kind, project, stats, result, created_at) VALUES (?,?,?,?,?,?)').bind(me.id, 'exam', proj, JSON.stringify(ir.stats), JSON.stringify({ task: task.id, score: r.score, count: c, photos: per }), now()),
      db.prepare('INSERT INTO telemetry (user_id, day, uploads) VALUES (?,?,1) ON CONFLICT(user_id, day) DO UPDATE SET uploads=uploads+1').bind(me.id, day()),
    ]);
    // 回傳每個狀況機甲看到什麼、做了什麼、結果如何，以及東西擺在哪裡（播放用）；不回傳特徵
    return json({ score: r.score, pass: r.score >= passOf(task), count: c, err: r.err, warn: r.warn, events: r.events.map((e, i) => ({ label: e.label, conf: e.conf, act: e.act, out: e.out, pts: e.pts, hour: e.hour, say: e.say, room: e.room, temp: e.temp, item: pool[i].item, scene: pool[i].scene })), now: now() });
  }

  /* ---------- 老師 ---------- */
  if (!staff) return fail('沒有權限', 403);
  const myClasses = async () => me.role === 'admin' ? (await all('SELECT cls FROM classes')).map(r => r.cls) : (await all('SELECT cls FROM classes WHERE owner_id=?', me.id)).map(r => r.cls);
  const canSee = async uid => { const u = await first("SELECT * FROM users WHERE id=? AND role='student'", uid); if (!u) return null; if (me.role === 'admin') return u; const c = await first('SELECT owner_id FROM classes WHERE cls=?', u.cls); return c && c.owner_id === me.id ? u : null; };
  const inList = a => a.map(() => '?').join(',') || "''";

  if (p === 't/settings') {
    if (req.method === 'POST') {
      const v = JSON.stringify(body.value ?? null); if (v.length > 200000) return fail('資料太大');
      await run('INSERT INTO settings (owner_id, key, value) VALUES (?,?,?) ON CONFLICT(owner_id, key) DO UPDATE SET value=excluded.value', me.id, String(body.key).slice(0, 40), v);
      return json({ ok: true });
    }
    const rows = await all('SELECT key, value FROM settings WHERE owner_id=?', me.id);
    return json(Object.fromEntries(rows.map(r => [r.key, JSON.parse(r.value)])));
  }
  if (p === 't/overview') {
    const cl = await myClasses(); if (!cl.length) return json({ classes: [], students: [] });
    const st = await all(`SELECT u.id, u.login, u.name, u.cls, u.seat, s.data, s.updated_at FROM users u LEFT JOIN saves s ON s.user_id=u.id WHERE u.role='student' AND u.active=1 AND u.cls IN (${inList(cl)}) ORDER BY u.cls, u.seat`, ...cl);
    const tel = await all(`SELECT t.user_id, SUM(t.active_ms) ms, SUM(t.edits) edits, SUM(t.tests) tests, SUM(t.uploads) uploads FROM telemetry t JOIN users u ON u.id=t.user_id WHERE u.cls IN (${inList(cl)}) GROUP BY t.user_id`, ...cl);
    const exs = await all(`SELECT e.user_id, e.task, MAX(e.score) best, COUNT(*) n, SUM(e.n_fuss) fuss, SUM(e.n_miss) miss, SUM(e.n_harm) harm, SUM(e.n_ask) ask FROM exams e JOIN users u ON u.id=e.user_id WHERE u.cls IN (${inList(cl)}) GROUP BY e.user_id, e.task`, ...cl);
    const lastEx = await all(`SELECT e.user_id, e.task, e.stats, e.used FROM exams e JOIN (SELECT user_id, task, MAX(id) id FROM exams GROUP BY user_id, task) m ON m.id=e.id JOIN users u ON u.id=e.user_id WHERE u.cls IN (${inList(cl)})`, ...cl);
    const tb = Object.fromEntries(tel.map(t => [t.user_id, t])), eb = {}, lb = {};
    exs.forEach(e => { (eb[e.user_id] = eb[e.user_id] || {})[e.task] = e; });
    lastEx.forEach(e => { (lb[e.user_id] = lb[e.user_id] || {})[e.task] = { stats: JSON.parse(e.stats || 'null'), used: e.used }; });
    return json({ classes: cl, pass: RULES.PASS, tasks: Object.values(TASKS).map(t => ({ id: t.id, name: t.name, pass: passOf(t) })), students: st.map(s => { const d = s.data ? JSON.parse(s.data) : {}; return { id: s.id, login: s.login, name: s.name, cls: s.cls, seat: s.seat, ex: d.ex || {}, updated_at: s.updated_at, exams: eb[s.id] || {}, last: lb[s.id] || {}, tel: tb[s.id] || null }; }) });
  }
  if (p === 't/student') {
    const u = await canSee(int(q('id'))); if (!u) return fail('找不到學生');
    const vers = await all('SELECT id, kind, stats, result, created_at FROM versions WHERE user_id=? ORDER BY id DESC LIMIT 300', u.id);
    const tel = await all('SELECT * FROM telemetry WHERE user_id=? ORDER BY day', u.id);
    const s = await first('SELECT data, project FROM saves WHERE user_id=?', u.id);
    return json({ user: pub(u), versions: vers.map(v => ({ ...v, stats: JSON.parse(v.stats || 'null'), result: JSON.parse(v.result || 'null') })), tel, data: s && s.data ? JSON.parse(s.data) : {}, project: s ? s.project : null, pass: RULES.PASS });
  }
  if (p === 't/version') {
    const v = await first('SELECT * FROM versions WHERE id=?', int(q('id'))); if (!v || !await canSee(v.user_id)) return fail('找不到');
    return json({ version: v });
  }
  if (p === 't/accounts') { // 我負責的組別裡的學生帳號
    const cl = await myClasses(); if (!cl.length) return json({ groups: [], rows: [] });
    const rows = await all(`SELECT id, login, name, cls, seat, active, created_at FROM users WHERE role='student' AND cls IN (${inList(cl)}) ORDER BY cls, seat, id`, ...cl);
    return json({ groups: cl.sort(), rows });
  }
  if (p === 't/accounts/create') {
    const cls = String(body.cls || '').trim().slice(0, 20); if (!cls) return fail('請填組別名稱');
    const owner = await first('SELECT owner_id FROM classes WHERE cls=?', cls);
    if (owner && me.role !== 'admin' && owner.owner_id !== me.id) return fail('這個組別屬於別的老師，請換一個名稱');
    const list = (body.rows || []).slice(0, 200), bad = [], seen = new Set();
    for (const r of list) {
      r.login = String(r.login || '').normalize('NFKC').trim().toLowerCase(); r.name = String(r.name || r.login).trim().slice(0, 20); r.pw = stuPw(r.pw);
      if (!/^[a-z0-9_.-]{2,30}$/.test(r.login)) bad.push(`${r.login || '（空白）'}：帳號請用 2～30 個英文小寫或數字`);
      else if (!PW_OK.test(r.pw)) bad.push(`${r.login}：密碼請用 4～30 個英文字母或數字（不能有中文、注音或空白）`);
      else if (seen.has(r.login)) bad.push(`${r.login}：重複了`);
      seen.add(r.login);
    }
    if (!list.length) return fail('沒有要建立的帳號');
    const taken = await all(`SELECT login FROM users WHERE login IN (${inList(list)})`, ...list.map(r => r.login));
    taken.forEach(t => bad.push(`${t.login}：這個帳號已經有人用了`));
    if (bad.length) return fail(bad.slice(0, 8).join('\n'));
    const base = (await first('SELECT MAX(seat) m FROM users WHERE cls=?', cls) || {}).m || 0;
    const ops = [db.prepare('INSERT INTO classes (cls, owner_id, created_at) VALUES (?,?,?) ON CONFLICT(cls) DO NOTHING').bind(cls, me.id, now())];
    for (let i = 0; i < list.length; i++) { const r = list[i], salt = tok(8); ops.push(db.prepare("INSERT INTO users (role, login, name, cls, seat, pw_hash, salt, active, created_at) VALUES ('student',?,?,?,?,?,?,1,?)").bind(r.login, r.name, cls, base + i + 1, await hash(r.pw, salt), salt, now())); }
    await db.batch(ops);
    return json({ ok: true, n: list.length });
  }
  if (p === 't/accounts/op') {
    const u = await canSee(int(body.id)); if (!u) return fail('找不到這個學生帳號');
    if (body.op === 'reset') { const pw = stuPw(body.pw); if (!PW_OK.test(pw)) return fail('密碼請用 4～30 個英文字母或數字（不能有中文、注音或空白）'); const salt = tok(8); await run('UPDATE users SET pw_hash=?, salt=? WHERE id=?', await hash(pw, salt), salt, u.id); await run('DELETE FROM sessions WHERE user_id=?', u.id); return json({ ok: true }); }
    if (body.op === 'active') { await run('UPDATE users SET active=? WHERE id=?', body.active ? 1 : 0, u.id); if (!body.active) await run('DELETE FROM sessions WHERE user_id=?', u.id); return json({ ok: true }); }
    if (body.op === 'rename') { await run('UPDATE users SET name=? WHERE id=?', String(body.name || u.name).trim().slice(0, 20), u.id); return json({ ok: true }); }
    return fail('沒有這個功能');
  }
  if (p === 't/group/remove') { // 停用整個組別（資料保留）
    const cls = String(body.cls || ''); const owner = await first('SELECT owner_id FROM classes WHERE cls=?', cls);
    if (!owner || (me.role !== 'admin' && owner.owner_id !== me.id)) return fail('找不到這個組別');
    await db.batch([db.prepare("UPDATE users SET active=0 WHERE role='student' AND cls=?").bind(cls), db.prepare('DELETE FROM classes WHERE cls=?').bind(cls)]);
    return json({ ok: true });
  }

  /* ---------- 管理員 ---------- */
  if (me.role !== 'admin') return fail('只有系統管理員可以做這件事', 403);
  if (p === 'a/teachers') {
    const ts = await all("SELECT id, login, name, active FROM users WHERE role='teacher' ORDER BY id");
    return json({ teachers: ts, classes: await all('SELECT cls, owner_id FROM classes ORDER BY cls') });
  }
  if (p === 'a/teacher') {
    if (body.op === 'add') {
      const login = String(body.login || '').trim().toLowerCase();
      if (!/^[a-z0-9_.-]{3,30}$/.test(login)) return fail('帳號請用 3～30 個英文小寫、數字');
      if (String(body.pw || '').length < 6) return fail('初始密碼至少 6 個字');
      if (await first('SELECT id FROM users WHERE login=?', login)) return fail('這個帳號已經有人用了');
      const salt = tok(8); await run("INSERT INTO users (role, login, name, pw_hash, salt, created_at) VALUES ('teacher',?,?,?,?,?)", login, String(body.name || login).slice(0, 20), await hash(String(body.pw), salt), salt, now());
      return json({ ok: true });
    }
    const t = await first("SELECT * FROM users WHERE id=? AND role='teacher'", int(body.id));
    if (body.op === 'assign') { if (t || body.id === null || body.id === '') { await run('UPDATE classes SET owner_id=? WHERE cls=?', t ? t.id : me.id, String(body.cls)); return json({ ok: true }); } return fail('找不到老師'); }
    if (!t) return fail('找不到老師');
    if (body.op === 'reset') { if (String(body.pw || '').length < 6) return fail('密碼至少 6 個字'); const salt = tok(8); await run('UPDATE users SET pw_hash=?, salt=? WHERE id=?', await hash(String(body.pw), salt), salt, t.id); await run('DELETE FROM sessions WHERE user_id=?', t.id); return json({ ok: true }); }
    if (body.op === 'active') { await run('UPDATE users SET active=? WHERE id=?', body.active ? 1 : 0, t.id); if (!body.active) await run('DELETE FROM sessions WHERE user_id=?', t.id); return json({ ok: true }); }
  }
  return fail('沒有這個功能', 404);
}
