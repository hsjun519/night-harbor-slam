// The developer's test page (2026-12-06): '?dev' (or '#dev') in the address opens this instead of the title. Any LEVIATHAN
// gate match plays straight away, as its gate plays it (WorldScene.matchConfig), with a career made on the spot: the
// style, the level, the ten stat levels (0..20), the moves in every slot (grabs, catch, counter, finisher, the corner),
// the I slots (보조 기술), the 시너지, the season, the AI, the energy at the bell. That career is never saved
// (Career.create's scratch), so the save slots are not touched. The panel is HTML over the canvas; the end of the match
// (or 기권 in the pause menu) comes back to it with the result.
import { Career, STYLE_BASE, STAT_GROWTH, SHOP_ITEMS, SLOT_KEY, SLOT_UNLOCK, slotOpen } from '../world/CareerManager.js';
import { MOVES, FINISHERS } from '../data/moves.js';
import { ATTACKS } from '../data/balance.js';
import { AUX, AUX_DEFAULT, AUX_SLOT3_LV, auxSlotOpen } from '../data/auxMoves.js';
import { SYNERGY, SYN_KIND, synName } from '../data/synergy.js';
import { EVOLVED_FROM } from '../data/mastery.js';
import { WorldScene } from '../world/WorldScene.js';
import { SHIP_MATCH, FLOORS } from '../world/leviathan.js';
import { CHARACTERS } from '../data/characters.js';
import { LOOKS } from '../data/looks.js';
import { Save } from '../core/SaveManager.js';
import { clamp, VIEW_W, VIEW_H } from '../core/util.js';
import { rect } from '../render/painter.js';
import { matchHow } from './MatchScene.js';

export function devRequested() {
  try { return /[?&]dev(=|&|$)/.test(location.search) || /^#dev\b/.test(location.hash); } catch (e) { return false; }
}
// every gate match, the two-match ones as two entries, in floor order (심연's exhibition after 묵해 on the 8th)
export function devMatches() {
  const out = [];
  for (const [key, M] of Object.entries(SHIP_MATCH)) {
    const n = M.steps ? M.steps.length : 1;
    for (let s = 0; s < n; s++) out.push({ id: M.steps ? key + ':' + s : key, key, step: s, floor: M.floor, ex: key === 'simyeonEx', opp: M.opp, title: M.steps ? M.steps[s].title : M.title });
  }
  return out.sort((a, b) => a.floor - b.floor);
}
export const DEV_AI = { auto: '원래대로', normal: '보통', hard: '어려움', expert: '전문가' };
// where a player stands on reaching a floor (the floor proxies' guess: level 10 / 13 / 16 by wave, two points a level
// spread over 기본 공격력, 체력, 스킬 공격력, 기절 저항, 테크닉, 맷집)
const ARRIVE_LV = { 1: 10, 2: 13, 3: 16 };
const ARRIVE_ORDER = ['atk', 'hp', 'grp', 'stun', 'rec', 'tough'];
export function devArrival(floor) {
  const level = ARRIVE_LV[floor <= 3 ? 1 : floor <= 7 ? 2 : 3], lv = devZero();
  for (let i = 0; i < (level - 1) * 2; i++) lv[ARRIVE_ORDER[i % ARRIVE_ORDER.length]]++;
  return { level, lv };
}
export function devZero(v = 0) { const lv = {}; for (const k in STAT_GROWTH) lv[k] = v; return lv; }
export function devDefaults() { const A = devArrival(10); return { match: 'godong', ai: 'auto', season: 1, style: 'all', level: A.level, lv: A.lv, fin: 10, entrance: 0, talk: 0, slotF: 1, kit: null }; }
// ---- the moves: what each slot can hold (as if every one were learned) and a style's own kit ----------------------
export const DEV_FRONT = ['n', 'f', 'b', 'u', 'd', 'q', 'e', 'r', 'fk'];
const uniq = a => a.filter((x, i) => x && a.indexOf(x) === i);
let pools = null;
export function devPools() {
  if (pools) return pools;
  const ids = pos => Object.keys(MOVES).filter(id => pos.includes(MOVES[id].pos));
  const bossFin = new Set(Object.values(FLOORS).flatMap(F => F.boss || []).map(id => CHARACTERS[id] && CHARACTERS[id].finisher));
  pools = {
    front: ids(['front', 'any', 'rear']), catch: ids(['catch']), counter: ids(['counter']),   // the 기술 page's lists (Tab), the evolved ones too
    fin: Object.keys(FINISHERS).filter(id => !bossFin.has(id)),   // the ship's officers keep theirs
    topStand: uniq(['missileDropkick', ...SHOP_ITEMS.filter(i => i.top === 'stand').map(i => i.move)]).filter(id => ATTACKS[id]),
    topDown: uniq([...Object.values(STYLE_BASE).map(x => x.dive), ...SHOP_ITEMS.filter(i => i.top === 'down').map(i => i.move)]).filter(id => ATTACKS[id]),
    aux: Object.keys(AUX), syn: Object.keys(SYNERGY),
  };
  return pools;
}
// a style's own: its grabs, the old rear ones on Q/E/R as frontOnly puts them (and the last on F+K), its finisher and
// dive, its two 보조 기술 (AUX_DEFAULT), every 시너지 (as the computer and quick matches have)
export function devKit(style) {
  const S = STYLE_BASE[style] || STYLE_BASE.all, M = S.moves, R = M.rear || {}, front = Object.assign({ q: null, e: null, r: null, fk: null }, M.front);
  for (const [k, r] of [['q', 'n'], ['e', 'b'], ['r', 'u'], ['fk', 'd']]) if (R[r] && !Object.values(front).includes(R[r])) front[k] = R[r];
  return { front, catch: M.catch, counter: M.counter, fin: S.finisher, topStand: 'missileDropkick', topDown: S.dive, aux: (AUX_DEFAULT[style] || AUX_DEFAULT.all).concat([null]), syn: Object.keys(SYNERGY) };
}
function tidyKit(k, style) {
  const P = devPools(), D = devKit(style); k = k || {};
  const pick = (L, v, d, empty) => (empty && v === null ? null : L.includes(v) ? v : d);   // a grab or I slot may be left empty
  const front = {}; for (const x of DEV_FRONT) front[x] = pick(P.front, (k.front || {})[x], D.front[x], true);
  const aux = [0, 1, 2].map(i => pick(P.aux, (k.aux || [])[i], D.aux[i], true));
  for (let i = 0; i < 3; i++) if (aux[i] && aux.indexOf(aux[i]) < i) aux[i] = null;   // one move, one slot
  return { front, catch: pick(P.catch, k.catch, D.catch), counter: pick(P.counter, k.counter, D.counter), fin: pick(P.fin, k.fin, D.fin), topStand: pick(P.topStand, k.topStand, D.topStand), topDown: pick(P.topDown, k.topDown, D.topDown), aux, syn: Array.isArray(k.syn) ? k.syn.filter(id => P.syn.includes(id)) : D.syn };
}
function tidy(S) {
  const D = devDefaults(), o = Object.assign({}, D, S || {});
  if (!devMatches().some(m => m.id === o.match)) o.match = D.match;
  if (!DEV_AI[o.ai]) o.ai = 'auto';
  if (!STYLE_BASE[o.style]) o.style = 'all';
  o.season = o.season >= 2 ? 2 : 1;
  o.level = clamp(Math.round(+o.level || 1), 1, 30);
  o.fin = clamp(Math.round(+o.fin || 0), 0, 100);
  const lv = devZero(); for (const k in lv) lv[k] = clamp(Math.round(+((o.lv || {})[k]) || 0), 0, 20); o.lv = lv;
  o.kit = tidyKit(o.kit, o.style);
  return o;
}
// the career for a test: never saved
export function devCareer(S) {
  S = tidy(S);
  const bd = STYLE_BASE[S.style].build, look = Object.assign({}, LOOKS.rookie, { build: bd, scale: bd === 'heavy' ? 1.05 : 1 });   // the style's build, as the creation screen's '스타일에 맞춤'
  const c = Career.create(0, { name: '테스트', style: S.style, look }, { scratch: true }), d = c.d;
  Object.assign(d, { level: S.level, season: S.season, points: 0, fatigue: 0, injury: 0 });
  d.flags.tutored = 1;
  if (S.slotF) d.flags.slotF = 1;
  Object.assign(d.lv, S.lv);
  // the moves as the 기술 page would hold them: Q/E/R + K closed below their level, F+K without the slot
  const K = S.kit, mv = d.moves;
  mv.front = Object.assign({}, K.front);
  for (const x of ['q', 'e', 'r', 'fk']) if (!slotOpen(d, x)) mv.front[x] = null;
  Object.assign(mv, { catch: K.catch, counter: K.counter, topStand: K.topStand, topDown: K.topDown });
  d.finisher = K.fin; d.finKnown = [K.fin];
  d.known = uniq([...d.known, ...Object.values(mv.front), K.catch, K.counter]);
  d.aux = { known: devPools().aux.slice(), slots: K.aux.slice() };   // the third I slot opens at level 10 (auxEquipped)
  d.syn = K.syn.slice();
  return c;
}
// the match as its gate plays it, with the test's options on top
export function devConfig(S, game) {
  S = tidy(S);
  const c = devCareer(S), m = devMatches().find(x => x.id === S.match), M = SHIP_MATCH[m.key];
  const W = Object.assign(Object.create(WorldScene.prototype), { c, game, player: { x: 600 }, npcs: [] });
  const kind = m.ex ? 'shipEx' : 'ship', o = { kind, key: m.key, step: m.step, opp: M.opp, oppName: CHARACTERS[M.opp].name };
  const cfg = W.matchConfig(kind, o);
  if (S.ai !== 'auto') cfg.entrants[1].difficulty = S.ai;
  cfg.entrants[0].fin = S.fin;
  if (!cfg.exhibition) cfg.entrances = S.entrance ? c.entranceOpt(kind, o, { entrance: 1 }) : null;
  if (!S.talk) { cfg.preTalk = null; cfg.talk = null; }
  cfg.dev = 1;
  return cfg;
}
// what the stats come to (the panel shows it beside each slider)
export function devStatText(st) {
  const x = v => '×' + v.toFixed(2);
  return { hp: String(Math.round(st.hp)), stun: String(Math.round(st.stun)), atk: x(st.atk), grp: x(st.grp), agi: `속도 ${x(st.spd)} · 점프 ${x(st.jump)}`, crit: (st.crit * 100).toFixed(1) + '%', rec: x(st.rec), tough: `일어나기 ${x(st.down)}`, fin: x(st.fin), brk: x(st.brk) };
}
export function devResultText(res) {
  if (!res) return '';
  const r = res.result || {}, how = r.forfeit || r.how === 'forfeit' ? '기권' : matchHow[r.how] || r.how || '', t = Math.max(0, res.time || 0);
  const head = res.won ? '승리' : res.draw ? '무승부' : '패배';
  return `직전 경기: ${head}${how ? ' · ' + how : ''} · ${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
}

// ---- the page ---------------------------------------------------------------------------------------------------
class DevLabScene {
  constructor(game) { this.game = game; this.t = 0; }
  update(dt) { this.t += dt; }
  draw(w, u) {
    rect(w, '#05060f', 0, 0, VIEW_W, VIEW_H);
    for (let i = 0; i < 6; i++) rect(w, i % 2 ? '#0a1024' : '#0c1430', 0, 250 + i * 18, VIEW_W, 18);
    u.clearRect(0, 0, VIEW_W, VIEW_H);
  }
}
let el = null, state = null, lastText = '';
const CSS = `
#devlab{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(1180px,97vw);max-height:94vh;overflow:auto;box-sizing:border-box;padding:16px 20px;background:rgba(8,11,26,.96);border:1px solid #3a4a8c;border-radius:6px;color:#c9d4ff;font:13px/1.45 system-ui,'Malgun Gothic',sans-serif;z-index:10}
#devlab h1{margin:0 0 2px;font-size:18px;color:#3fe0d0}
#devlab .sub{margin:0 0 12px;color:#7d89b8;font-size:12px}
#devlab .row{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center;margin:8px 0}
#devlab label{display:flex;align-items:center;gap:6px}
#devlab select,#devlab button,#devlab input[type=number]{background:#111936;color:#e8ecff;border:1px solid #3a4a8c;border-radius:4px;padding:4px 6px;font:inherit}
#devlab select#dlMatch{min-width:360px;max-width:100%}
#devlab button{cursor:pointer}
#devlab button:hover{border-color:#3fe0d0}
#devlab .go{background:#0f5a52;border-color:#3fe0d0;color:#fff;font-weight:700;padding:8px 18px;font-size:15px}
#devlab fieldset{border:1px solid #26305e;border-radius:5px;margin:10px 0;padding:8px 12px}
#devlab legend{color:#ffb347;padding:0 4px}
#devlab .stats{display:grid;grid-template-columns:110px 1fr 34px 150px;gap:4px 10px;align-items:center}
#devlab .stats input[type=range]{width:100%}
#devlab .val{color:#fff;text-align:right;font-variant-numeric:tabular-nums}
#devlab .eff{color:#8fe8c8;font-variant-numeric:tabular-nums}
#devlab .res{margin:8px 0 0;color:#ffd27a;min-height:1.2em}
#devlab .info{color:#7d89b8;font-size:12px}
#devlab a{color:#7da8ff}
#devlab .cols{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:0 18px}
@media (max-width:960px){#devlab .cols{grid-template-columns:minmax(0,1fr)}}
#devlab .kit{display:grid;grid-template-columns:150px minmax(0,1fr) 92px;gap:4px 8px;align-items:center}
#devlab .kit select{width:100%}
#devlab .kit .grp{grid-column:1/-1;color:#7d89b8;font-size:12px;margin-top:4px;border-bottom:1px solid #1c2448}
#devlab .kit .key{color:#ffd65a;font-variant-numeric:tabular-nums}
#devlab .lock{color:#ff8a8a;font-size:11px}
#devlab select:disabled{opacity:.45}
#devlab .syn{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:1px 10px;font-size:12px}
#devlab .syn .grp{grid-column:1/-1;color:#7d89b8;margin-top:4px}
#devlab .how{color:#9aa6d6;font-size:12px;margin:4px 0 0;line-height:1.5}
`;
function build(game) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  el = document.createElement('div'); el.id = 'devlab';
  const floors = {}; for (const m of devMatches()) (floors[m.floor] = floors[m.floor] || []).push(m);
  const matchOpts = Object.keys(floors).sort((a, b) => a - b).map(n => `<optgroup label="${(FLOORS[n] && FLOORS[n].name) || n + '층'}">${floors[n].map(m => `<option value="${m.id}">${m.title} (${CHARACTERS[m.opp].name})</option>`).join('')}</optgroup>`).join('');
  const sel = (id, obj) => `<select id="${id}">${Object.entries(obj).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>`;
  const styles = {}; for (const k in STYLE_BASE) styles[k] = STYLE_BASE[k].label;
  el.innerHTML = `<h1>개발자 테스트 — 리바이어던</h1>
<p class="sub">층 경기를 바로 시작합니다. 여기서 만든 선수는 저장되지 않습니다(저장 슬롯은 그대로). 경기 중 Esc → 기권하면 이 화면으로 돌아옵니다.</p>
<div class="cols"><div>
<div class="row"><label>경기 <select id="dlMatch">${matchOpts}</select></label></div>
<div class="row"><label>상대 AI ${sel('dlAi', DEV_AI)}</label><label>시즌 ${sel('dlSeason', { 1: '1시즌', 2: '2시즌 이상' })}</label><span class="info" id="dlAiInfo"></span></div>
<fieldset><legend>선수</legend>
<div class="row"><label>스타일 ${sel('dlStyle', styles)}</label><label>레벨 <input type="range" id="dlLevel" min="1" max="30"><span class="val" id="dlLevelV"></span></label><span class="info">레벨: 잡기 칸 Q·E·R(4·8·12)과 부상 저항</span></div>
<div class="stats" id="dlStats"></div>
<div class="row"><button id="dlArrive">이 층 도착 무렵 (추정)</button><button data-all="0">모두 0</button><button data-all="10">모두 10</button><button data-all="20">모두 최대 (20)</button><span class="info" id="dlSum"></span></div>
</fieldset>
<fieldset><legend>보조 기술 (I · 상황 기술)</legend><div class="kit" id="dlAux"></div><div class="how" id="dlAuxHow"></div></fieldset>
<div class="row"><label>시작 에너지 <input type="range" id="dlFin" min="0" max="100" step="5"><span class="val" id="dlFinV"></span></label><label><input type="checkbox" id="dlSlotF"> F+K 잡기 칸</label><label><input type="checkbox" id="dlEnt"> 입장 연출</label><label><input type="checkbox" id="dlTalk"> 경기 전 대화</label></div>
</div><div>
<fieldset><legend>기술 (Tab → 기술의 칸)</legend><div class="kit" id="dlKit"></div>
<div class="row"><button id="dlKitReset">스타일 기본 기술로</button><span class="info">스타일을 바꾸면 그 스타일의 기본 기술로 돌아갑니다 · 모든 기술을 배운 것으로 칩니다</span></div></fieldset>
<fieldset><legend>시너지 · 연계</legend><div class="row"><button data-syn="all">모두</button><button data-syn="none">없음</button><span class="info" id="dlSynN"></span></div><div class="syn" id="dlSyn"></div></fieldset>
</div></div>
<div class="row"><button class="go" id="dlGo">경기 시작 (Enter)</button><a href="./">일반 게임으로</a></div>
<div class="res" id="dlRes"></div>`;
  document.body.appendChild(el);
  const $ = id => el.querySelector('#' + id);
  // the page's keys stay on the page (the game reads keys on the window); Enter starts the match wherever the focus is
  // (but on a button, a link or a list, which take it themselves), and the game never sees that Enter
  for (const t of ['keydown', 'keyup']) el.addEventListener(t, e => e.stopPropagation());
  window.addEventListener('keydown', e => {
    if (el.style.display === 'none' || e.key !== 'Enter' || e.repeat || /^(BUTTON|A|SELECT)$/.test((e.target && e.target.tagName) || '')) return;
    e.preventDefault(); e.stopPropagation(); start(game);
  }, true);
  const set = (f) => { f(state); state = tidy(state); Save.set('devlab', state); paint(); };
  const P = devPools(), esc = t => String(t).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  const opts = (L, name, empty) => (empty ? '<option value="">— 비움</option>' : '') + L.map(id => `<option value="${id}">${esc(name(id))}</option>`).join('');
  const mvName = id => MOVES[id].name + (EVOLVED_FROM[id] ? ' (진화)' : '');
  const kitRow = (k, label, key, L, name, empty) => `<span>${label}</span><select data-kit="${k}">${opts(L, name, empty)}</select><span><span class="key">${key}</span> <span class="lock" data-lock="${k}"></span></span>`;
  $('dlKit').innerHTML = '<div class="grp">기본 잡기 (정면으로 잡은 뒤)</div>' + ['n', 'f', 'b', 'u', 'd'].map(x => kitRow(x, '잡기 ' + SLOT_KEY[x], '', P.front, mvName, true)).join('')
    + '<div class="grp">추가 칸</div>' + ['q', 'e', 'r', 'fk'].map(x => kitRow(x, '잡기 ' + SLOT_KEY[x], '', P.front, mvName, true)).join('')
    + '<div class="grp">특수</div>' + kitRow('catch', '받아치기 (반동 상대)', 'K', P.catch, mvName) + kitRow('counter', '반격', 'L', P.counter, mvName)
    + kitRow('fin', '피니셔', 'Space', P.fin, id => FINISHERS[id].name)
    + '<div class="grp">코너 위에서 J</div>' + kitRow('topStand', '서 있는 상대에게', '', P.topStand, id => ATTACKS[id].name) + kitRow('topDown', '누운 상대에게', '', P.topDown, id => ATTACKS[id].name);
  $('dlAux').innerHTML = [0, 1, 2].map(i => `<span>I 칸 ${i + 1}</span><select data-aux="${i}">${opts(P.aux, id => AUX[id].name, true)}</select><span class="lock" data-auxlock="${i}"></span>`).join('');
  const kinds = {}; for (const id of P.syn) (kinds[SYNERGY[id].kind] = kinds[SYNERGY[id].kind] || []).push(id);
  $('dlSyn').innerHTML = Object.keys(kinds).map(kd => `<div class="grp">${SYN_KIND[kd] || kd}</div>` + kinds[kd].map(id => { const X = SYNERGY[id], chain = (X.seq || [X.a, X.b]).map(synName).join(' → '); return `<label title="${esc(chain)}"><input type="checkbox" data-syn-id="${id}"> ${esc(X.name)}</label>`; }).join('')).join('');
  el.querySelectorAll('select[data-kit]').forEach(i => { i.onchange = e => set(S => { const k = e.target.dataset.kit, v = e.target.value || null; if (DEV_FRONT.includes(k)) S.kit.front[k] = v; else S.kit[k] = v; }); });
  el.querySelectorAll('select[data-aux]').forEach(i => { i.onchange = e => set(S => { const i2 = +e.target.dataset.aux, v = e.target.value || null; S.kit.aux = S.kit.aux.map((x, j) => (j === i2 ? v : x === v ? null : x)); }); });
  el.querySelectorAll('input[data-syn-id]').forEach(i => { i.onchange = e => set(S => { const id = e.target.dataset.synId; S.kit.syn = e.target.checked ? uniq(S.kit.syn.concat(id)) : S.kit.syn.filter(x => x !== id); }); });
  el.querySelectorAll('button[data-syn]').forEach(b => { b.onclick = () => set(S => { S.kit.syn = b.dataset.syn === 'all' ? P.syn.slice() : []; }); });
  $('dlKitReset').onclick = () => set(S => { S.kit = null; });
  const rows = Object.keys(STAT_GROWTH).map(k => `<span>${STAT_GROWTH[k][1]}</span><input type="range" min="0" max="20" data-k="${k}"><span class="val" data-v="${k}"></span><span class="eff" data-e="${k}"></span>`).join('');
  $('dlStats').innerHTML = rows;
  $('dlMatch').onchange = e => set(S => { S.match = e.target.value; });
  $('dlAi').onchange = e => set(S => { S.ai = e.target.value; });
  $('dlSeason').onchange = e => set(S => { S.season = +e.target.value; });
  $('dlStyle').onchange = e => set(S => { S.style = e.target.value; S.kit = null; });   // the style's own moves
  $('dlLevel').oninput = e => set(S => { S.level = +e.target.value; });
  $('dlFin').oninput = e => set(S => { S.fin = +e.target.value; });
  $('dlSlotF').onchange = e => set(S => { S.slotF = e.target.checked ? 1 : 0; });
  $('dlEnt').onchange = e => set(S => { S.entrance = e.target.checked ? 1 : 0; });
  $('dlTalk').onchange = e => set(S => { S.talk = e.target.checked ? 1 : 0; });
  el.querySelectorAll('#dlStats input').forEach(i => { i.oninput = e => set(S => { S.lv[e.target.dataset.k] = +e.target.value; }); });
  el.querySelectorAll('button[data-all]').forEach(b => { b.onclick = () => set(S => { S.lv = devZero(+b.dataset.all); }); });
  $('dlArrive').onclick = () => set(S => { const m = devMatches().find(x => x.id === S.match), A = devArrival(m.floor); S.level = A.level; S.lv = A.lv; });
  $('dlGo').onclick = () => start(game);
}
function paint() {
  const S = state, $ = id => el.querySelector('#' + id);
  $('dlMatch').value = S.match; $('dlAi').value = S.ai; $('dlSeason').value = String(S.season); $('dlStyle').value = S.style;
  $('dlLevel').value = S.level; $('dlLevelV').textContent = S.level;
  $('dlFin').value = S.fin; $('dlFinV').textContent = S.fin;
  $('dlSlotF').checked = !!S.slotF; $('dlEnt').checked = !!S.entrance; $('dlTalk').checked = !!S.talk;
  const eff = devStatText(devCareer(S).stats);
  for (const k in S.lv) { el.querySelector(`input[data-k="${k}"]`).value = S.lv[k]; el.querySelector(`[data-v="${k}"]`).textContent = S.lv[k]; el.querySelector(`[data-e="${k}"]`).textContent = eff[k]; }
  const sum = Object.values(S.lv).reduce((a, b) => a + b, 0);
  $('dlSum').textContent = `능력치 합계 ${sum} (레벨 ${S.level}까지 오르며 받는 포인트 ${(S.level - 1) * 2})`;
  const m = devMatches().find(x => x.id === S.match), L = SHIP_MATCH[m.key].lv || [];
  $('dlAiInfo').textContent = `이 경기의 원래 AI: ${DEV_AI[L[S.season >= 2 ? 1 : 0]] || '보통'}`;
  const K = S.kit, d = devCareer(S).d;
  el.querySelectorAll('select[data-kit]').forEach(i => { const k = i.dataset.kit, v = DEV_FRONT.includes(k) ? K.front[k] : K[k]; i.value = v || ''; });
  for (const x of ['q', 'e', 'r', 'fk']) { const open = slotOpen(d, x); el.querySelector(`select[data-kit="${x}"]`).disabled = !open; el.querySelector(`[data-lock="${x}"]`).textContent = open ? '' : x === 'fk' ? 'F+K 칸 체크' : `레벨 ${SLOT_UNLOCK[x]}`; }
  el.querySelectorAll('select[data-aux]').forEach(i => { const j = +i.dataset.aux, open = auxSlotOpen(d, j); i.value = K.aux[j] || ''; i.disabled = !open; el.querySelector(`[data-auxlock="${j}"]`).textContent = open ? '' : `레벨 ${AUX_SLOT3_LV}`; });
  const on = K.aux.filter((id, j) => id && auxSlotOpen(d, j));
  $('dlAuxHow').innerHTML = on.length ? on.map(id => `<b>${AUX[id].name}</b>: ${AUX[id].how}`).join('<br>') : '보조 기술 없음 (I 키를 눌러도 아무 일도 없다)';
  el.querySelectorAll('input[data-syn-id]').forEach(i => { i.checked = K.syn.includes(i.dataset.synId); });
  $('dlSynN').textContent = `${K.syn.length} / ${devPools().syn.length}개 사용`;
  $('dlRes').textContent = lastText;
}
function start(game) {
  const cfg = devConfig(state, game);
  el.style.display = 'none';
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  const cv = document.getElementById('game'); if (cv) cv.focus();
  game.playMatch(cfg, res => { lastText = devResultText(res); openDevLab(game); });
}
export function openDevLab(game) {
  if (!state) state = tidy(Save.get('devlab', null));
  if (!el) build(game);
  paint();
  el.style.display = '';
  if (game.audio && game.audio.music) game.audio.music(null);
  game.go(() => new DevLabScene(game));
}
