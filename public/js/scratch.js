// 內嵌的 Scratch 編輯器：只建立一次；加上「智慧機甲」積木，只留下需要的積木分類
const ed = { vm: null, ready: null, host: null, store: null, onChange: null };
export const editor = ed;

const COLOR = { color1: '#2f8f8a', color2: '#267873', color3: '#1f6b67' };
let CLS = ['阿嬤的藥', '零食', '其他東西']; // 「看到的是」選單：跟著目前的題目換
let ACTS = ['remind', 'ask', 'patrol'], ROOMB = false, MORE = {}; // 只顯示這一題用得到的積木
const PARTS = ['機身', '底盤', '眼睛', '徽章'];

// 智慧機甲擴充積木。按綠旗時機甲不會真的出任務，所以這裡只回傳示範用的數值
class MechExtension {
  getInfo() {
    const cmd = (opcode, text) => ({ opcode, blockType: 'command', text, hideFromPalette: !ACTS.includes(opcode) });
    const rep = (opcode, text) => ({ opcode, blockType: 'reporter', text });
    return {
      id: 'mech', name: '智慧機甲', ...COLOR,
      blocks: [
        { opcode: 'whenEvent', blockType: 'hat', text: '當機甲發現狀況', isEdgeActivated: false },
        { opcode: 'whenStart', blockType: 'hat', text: '當一天開始', isEdgeActivated: false },
        '---',
        { opcode: 'go', blockType: 'command', text: '去 [PLACE] 看看', arguments: { PLACE: { type: 'string', menu: 'PLACE', defaultValue: '1' } }, hideFromPalette: !MORE.looks },
        cmd('remind', '提醒吃藥並遞上'), cmd('call', '呼叫家人'), cmd('open', '開門'), cmd('ask', '請阿嬤確認'), cmd('refuse', '不開門並通知家人'), cmd('feed', '倒飼料'), cmd('tidy', '收進玩具箱'), cmd('recycle', '丟進資源回收'), cmd('food', '丟進廚餘桶'), cmd('trash', '丟進一般垃圾'), cmd('stove', '關火並開窗'), cmd('phone', '拿電話給阿嬤'), cmd('give', '拿給阿嬤'), cmd('patrol', '繼續巡邏'),
        { opcode: 'say', blockType: 'command', text: '說 [TEXT]', arguments: { TEXT: { type: 'string', defaultValue: MORE.med ? '阿嬤，該吃藥囉！' : '阿嬤，我來幫忙！' } } },
        '---',
        { opcode: 'sees', blockType: 'Boolean', text: MORE.hear ? '聽到的是 [CLS] ？' : '看到的是 [CLS] ？', arguments: { CLS: { type: 'string', menu: 'CLS', defaultValue: CLS[0] } } },
        rep('label', MORE.hear ? '聽到的聲音' : '看到的東西'), rep('conf', '信心'), { ...rep('temp', '溫度'), hideFromPalette: !MORE.temp }, { ...rep('smoke', '煙霧'), hideFromPalette: !MORE.smoke }, { ...rep('left', '還能看幾個地方'), hideFromPalette: !MORE.looks },
        { opcode: 'iskind', blockType: 'Boolean', text: '現在要看的是 [KIND] ？', arguments: { KIND: { type: 'string', menu: 'KIND', defaultValue: '桌上的東西' } }, hideFromPalette: !MORE.kinds }, { ...rep('kind', '現在要看的是什麼'), hideFromPalette: !MORE.kinds }, rep('hour', '現在幾點'), { ...rep('room', '人在哪裡'), hideFromPalette: !ROOMB }, { ...rep('asked', '今天問過幾次'), hideFromPalette: !ACTS.includes('ask') }, rep('lastAct', '上一次做的動作'),
        '---',
        { opcode: 'whenPaint', blockType: 'hat', text: '當機甲換裝', isEdgeActivated: false },
        { opcode: 'setColor', blockType: 'command', text: '把 [PART] 設成 [COLOR]', arguments: { PART: { type: 'string', menu: 'PART', defaultValue: '機身' }, COLOR: { type: 'color', defaultValue: '#2f8f8a' } } },
        { opcode: 'setName', blockType: 'command', text: '機甲名字叫 [TEXT]', arguments: { TEXT: { type: 'string', defaultValue: '小幫手' } } },
      ],
      menus: { CLS: { acceptReporters: false, items: 'clsItems' }, PART: { acceptReporters: false, items: PARTS }, KIND: { acceptReporters: false, items: ['桌上的東西', '阿嬤', '門口', '貓'] }, PLACE: { acceptReporters: true, items: [['1', '客廳茶几'], ['2', '沙發'], ['3', '餐桌'], ['4', '流理台'], ['5', '床頭櫃'], ['6', '玄關櫃']].map(([value, n]) => ({ text: value + ' ' + n, value })) } },
    };
  }
  whenEvent() { return false; } whenStart() { return false; } whenPaint() { return false; }
  clsItems() { return CLS.slice(); }
  remind() {} call() {} open() {} refuse() {} feed() {} tidy() {} recycle() {} food() {} trash() {} stove() {} phone() {} give() {} go() {} ask() {} patrol() {} say() {}
  sees() { return true; } label() { return CLS[0]; } conf() { return 80; } temp() { return 38; } smoke() { return 30; } left() { return 4; } iskind() { return true; } kind() { return '阿嬤'; } hour() { return 8; } room() { return '客廳'; } asked() { return 0; } lastAct() { return '無'; }
  setColor() {} setName() {}
}

// 只留下在機甲裡有作用的積木；每一類只留能用的那幾塊
const ALLOW = {
  looks: ['looks_sayforsecs', 'looks_say', 'looks_thinkforsecs', 'looks_think'],
  events: ['event_whenbroadcastreceived', 'event_broadcast', 'event_broadcastandwait'],
};
const KEEP = new Set(['mech', 'looks', 'events', 'control', 'operators', 'variables', 'myBlocks']);
const DROP_BLOCKS = new Set(['control_wait', 'control_wait_until', 'control_start_as_clone', 'control_create_clone_of', 'control_delete_this_clone']);
function filterToolbox(xml) {
  if (!xml || xml.includes('data-mech-filtered')) return null;
  const doc = new DOMParser().parseFromString(xml, 'text/xml');
  const root = doc.documentElement; if (!root || root.nodeName === 'parsererror') return null;
  let mech = null;
  [...root.children].forEach(c => {
    if (c.nodeName !== 'category') return;
    const id = c.getAttribute('toolboxitemid') || c.getAttribute('id') || '';
    if (id === 'mech') mech = c;
    if (!KEEP.has(id)) { c.remove(); return; }
    const allow = ALLOW[id];
    [...c.children].forEach(b => {
      if (b.nodeName !== 'block') return;
      const t = b.getAttribute('type');
      if ((allow && !allow.includes(t)) || DROP_BLOCKS.has(t)) b.remove();
    });
    if (allow) { // 把剩下的積木之間多餘的分隔線清掉
      let prevSep = true; [...c.children].forEach(b => { const sep = b.nodeName === 'sep' || b.nodeName === 'label'; if (sep && prevSep) b.remove(); prevSep = sep; });
    }
  });
  if (mech) root.insertBefore(mech, root.firstChild);
  root.setAttribute('data-mech-filtered', '1');
  return new XMLSerializer().serializeToString(doc);
}

function loadScript(src) {
  const once = k => new Promise((res, rej) => {
    if (window.GUI) return res();
    const s = document.createElement('script'); s.src = src + (k ? '?r=' + k : ''); s.onload = res; s.onerror = () => { s.remove(); rej(new Error('編輯器下載失敗')); };
    document.head.append(s);
  });
  return (async () => { let e; for (let k = 0; k < 3; k++) { try { return await once(k); } catch (x) { e = x; await new Promise(r => setTimeout(r, 1500 * (k + 1))); } } throw new Error('Scratch 編輯器下載失敗（網路不穩），請重新整理網頁'); })();
}
export function preload() { loadScript('/editor/scratch-gui-standalone.js').catch(() => {}); }

export function mount(slot) {
  if (!ed.host) { ed.host = document.createElement('div'); ed.host.id = 'scratchHost'; }
  slot.append(ed.host);
  if (ed.ready) return ed.ready;
  ed.ready = loadScript('/editor/scratch-gui-standalone.js').then(() => new Promise(resolve => {
    GUI.setAppElement(ed.host);
    const state = new GUI.EditorState({ locale: 'zh-tw' });
    ed.store = state.store;
    const root = GUI.createStandaloneRoot(state, ed.host);
    root.render({ menuBarHidden: true, canSave: false, canEditTitle: false, backpackVisible: false, onVmInit: vm => {
      ed.vm = vm; window.__vm = vm;
      try { const em = vm.extensionManager, sn = em._registerInternalExtension(new MechExtension()); em._loadedExtensions.set('mech', sn); } catch (e) { console.error('mech extension', e); }
      vm.on('PROJECT_CHANGED', () => ed.onChange && ed.onChange());
    } });
    state.store.subscribe(() => {
      const st = state.store.getState(), xml = st.scratchGui && st.scratchGui.toolbox && st.scratchGui.toolbox.toolboxXML;
      const f = filterToolbox(xml); if (f) state.store.dispatch({ type: 'scratch-gui/toolbox/UPDATE_TOOLBOX', toolboxXML: f });
    });
    state.store.dispatch(GUI.setProjectId(String(GUI.defaultProjectId)));
    const t = setInterval(() => { if (ed.vm && ed.vm.editingTarget) { clearInterval(t); setTimeout(resolve, 300); } }, 200);
  })).catch(e => { ed.ready = null; throw e; });
  return ed.ready;
}

export async function loadProject(json) {
  ed.vm.stopAll();
  const pj = typeof json === 'string' ? JSON.parse(json) : json;
  pj.extensions = Array.from(new Set([...(pj.extensions || []), 'mech']));
  await ed.vm.loadProject(JSON.stringify(pj));
  const sp = ed.vm.runtime.targets.find(t => !t.isStage && t.isOriginal);
  if (sp) ed.vm.setEditingTarget(sp.id);
}
export const projectJSON = () => ed.vm.toJSON();
export const stopAll = () => ed.vm && ed.vm.stopAll();

// 換題目時更新「看到的是」選單
export function setClasses(names, acts, room, more) {
  CLS = names.slice(); ACTS = acts.slice(); ROOMB = !!room; MORE = more || {};
  try { ed.vm && ed.vm.extensionManager && ed.vm.extensionManager.refreshBlocks(); } catch (e) { console.warn(e); }
}
