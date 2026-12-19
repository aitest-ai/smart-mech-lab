// 把 content/<題目>/cards.data.json 拆成兩份：
//   public/data/<題目>.json   學生端：練習牌（挑範例用）＋練習場的牌
//   worker/data-<題目>.js      伺服器：檢定牌與練習牌的向量（檢定牌不送到瀏覽器）
// 用法：node tools/build-data.mjs
import fs from 'node:fs';
const root = new URL('..', import.meta.url);
for (const t of fs.readdirSync(new URL('content', root))) {
  const f = new URL(`content/${t}/cards.data.json`, root); if (!fs.existsSync(f)) continue;
  const cards = JSON.parse(fs.readFileSync(f));
  const pub = cards.filter(c => c.pool !== 'exam').map(c => c.pool === 'deck' ? { id: c.id, pool: c.pool, img: c.img, vec: c.vec } : { id: c.id, pool: c.pool, truth: c.truth, img: c.img, vec: c.vec });
  fs.mkdirSync(new URL('public/data', root), { recursive: true });
  fs.writeFileSync(new URL(`public/data/${t}.json`, root), '[\n' + pub.map(c => JSON.stringify(c)).join(',\n') + '\n]\n');
  const r3 = v => v.map(x => Math.round(x * 1000) / 1000); // 伺服器端留三位小數就夠，部署的檔案比較小
  const deck = Object.fromEntries(cards.filter(c => c.pool === 'deck').map(c => [c.id, { vec: r3(c.vec) }]));
  const exam = cards.filter(c => c.pool === 'exam').map(c => ({ id: c.id, truth: c.truth, vec: r3(c.vec) }));
  fs.writeFileSync(new URL(`worker/data-${t}.js`, root), `// 由 tools/build-data.mjs 產生，請不要手動修改\nexport const deck = ${JSON.stringify(deck)};\nexport const exam = ${JSON.stringify(exam)};\n`);
  console.log(t, 'public', pub.length, 'exam', exam.length);
}
