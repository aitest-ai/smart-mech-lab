// 產生學生的起始作品 public/projects/starter.json（Scratch 3 作品格式）
import { writeFileSync, mkdirSync } from 'node:fs';

let n = 0; const id = p => `${p}_${(++n).toString(36)}`;
let blocks = {};
function B(opcode, o = {}) {
  const k = id(opcode.split('_')[1] || 'b');
  blocks[k] = { opcode, next: null, parent: null, inputs: o.inputs || {}, fields: o.fields || {}, shadow: !!o.shadow, topLevel: !!o.top, ...(o.top ? { x: o.x || 0, y: o.y || 0 } : {}) };
  return k;
}
const menu = (name, value) => B(`mech_menu_${name}`, { shadow: true, fields: { [name]: [value, null] } });
const color = v => B('colour_picker', { shadow: true, fields: { COLOUR: [v, null] } });
function chain(parent, ids) { // 把一串積木接起來，掛在 parent 下面（next）
  let prev = parent;
  ids.forEach((k, i) => { blocks[k].parent = prev; if (i === 0 && parent) blocks[parent].next = k; else if (i > 0) blocks[ids[i - 1]].next = k; prev = k; });
  return ids;
}
function sub(parent, input, ids) { // 放進 C 形積木的嘴巴
  if (!ids.length) return;
  blocks[parent].inputs[input] = [2, ids[0]];
  blocks[ids[0]].parent = parent;
  for (let i = 1; i < ids.length; i++) { blocks[ids[i]].parent = ids[i - 1]; blocks[ids[i - 1]].next = ids[i]; }
}
function setInput(k, name, child, shadowFirst = true) { blocks[k].inputs[name] = [1, child]; blocks[child].parent = k; }
function boolIn(k, name, child) { blocks[k].inputs[name] = [2, child]; blocks[child].parent = k; }

const BLANK = { name: '空白', bitmapResolution: 1, dataFormat: 'svg', assetId: 'cd21514d0531fdffb22204e0ec5ed84a', md5ext: 'cd21514d0531fdffb22204e0ec5ed84a.svg', rotationCenterX: 240, rotationCenterY: 180 };
const project = () => ({
  targets: [
    { isStage: true, name: 'Stage', variables: {}, lists: {}, broadcasts: {}, blocks: {}, comments: {}, currentCostume: 0, costumes: [BLANK], sounds: [], volume: 100, layerOrder: 0, tempo: 60, videoTransparency: 50, videoState: 'off', textToSpeechLanguage: null },
    { isStage: false, name: '機甲', variables: {}, lists: {}, broadcasts: {}, blocks, comments: {}, currentCostume: 0, costumes: [{ ...BLANK, rotationCenterX: 0, rotationCenterY: 0 }], sounds: [], volume: 100, layerOrder: 1, visible: true, x: 0, y: 0, size: 100, direction: 90, draggable: false, rotationStyle: 'all around' },
  ],
  monitors: [], extensions: ['mech'], meta: { semver: '3.0.0', vm: '0.2.0', agent: 'smart-mech-lab' },
});
// 每一題的起始作品：看到 X 就做 Y，不然繼續巡邏；加上換裝
const STARTERS = { t1: ['阿嬤的藥', 'mech_remind', 'starter.json'], t2: ['跌倒', 'mech_call', 'starter_t2.json'], t3: ['家人', 'mech_open', 'starter_t3.json'], t5: ['真的貓', 'mech_feed', 'starter_t5.json'] };
mkdirSync(new URL('../public/projects/', import.meta.url), { recursive: true });
for (const [task, [cls, act, file]] of Object.entries(STARTERS)) {
  blocks = {}; n = 0;
  const hEvent = B('mech_whenEvent', { top: true, x: 40, y: 40 });
  const iff = B('control_if_else');
  const cond = B('mech_sees'); blocks[cond].fields.CLS = [cls, null];
  boolIn(iff, 'CONDITION', cond);
  sub(iff, 'SUBSTACK', [B(act)]);
  sub(iff, 'SUBSTACK2', [B('mech_patrol')]);
  chain(hEvent, [iff]);
  const hPaint = B('mech_whenPaint', { top: true, x: 420, y: 40 });
  const c1 = B('mech_setColor'), c2 = B('mech_setColor');
  [[c1, '機身', '#f4f1ea'], [c2, '眼睛', '#7ff3e6']].forEach(([k, p, c]) => { blocks[k].fields.PART = [p, null]; blocks[k].inputs.COLOR = [1, [9, c]]; });
  chain(hPaint, [c1, c2]);
  writeFileSync(new URL('../public/projects/' + file, import.meta.url), JSON.stringify(project()));
  console.log(task, file, Object.keys(blocks).length, 'blocks');
}
