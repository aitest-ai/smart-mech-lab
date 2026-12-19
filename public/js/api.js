// 和後端溝通：登入權杖存在這台瀏覽器
// 學生畫面和教師後台各存各的，同一台電腦可以同時登入老師和學生
export const TEACHER_KEY = 'smart.ttoken';
let TK = location.pathname.startsWith('/teacher') ? TEACHER_KEY : 'smart.token';
const ls = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch (e) {} } };
export const token = { get: () => ls.get(TK), set: t => ls.set(TK, t), use: k => { TK = k; }, peek: k => ls.get(k) };
let skew = 0; // 伺服器時間 - 本機時間
export const serverNow = () => Date.now() + skew;
export async function api(path, body, opt = {}) {
  const h = { 'content-type': 'application/json' }, t = token.get();
  if (t) h.authorization = 'Bearer ' + t;
  let r;
  try { r = await fetch('/api/' + path, { method: body === undefined ? 'GET' : 'POST', headers: h, body: body === undefined ? undefined : JSON.stringify(body), keepalive: !!opt.keepalive }); }
  catch (e) { throw new Error('連不上伺服器，請檢查網路'); }
  const d = await r.json().catch(() => ({ error: '伺服器回應格式錯誤' }));
  if (d && typeof d.now === 'number') skew = d.now - Date.now();
  if (!r.ok) { const e = new Error(d.error || ('錯誤 ' + r.status)); e.status = r.status; throw e; }
  return d;
}
