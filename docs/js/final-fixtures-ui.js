import {renderFinalConditions} from './final-conditions-ui.js';
import {escape} from './comparison-ui.js';
const score=s=>`${s.homePoints} – ${s.awayPoints}`;
export const orderedScores=(m,away=false)=>m.scores.map((s,i)=>({s,i})).sort((a,b)=>away?b.s.awayPoints-a.s.awayPoints||a.s.homePoints-b.s.homePoints:b.s.homePoints-a.s.homePoints||a.s.awayPoints-b.s.awayPoints);
const rankText=r=>r.length===1?`${r[0]}位`:r.every((v,i)=>i===0||v===r[i-1]+1)?`${r[0]}〜${r.at(-1)}位`:`${r.join('・')}位`;
const ranks=cells=>[...new Set(cells.flatMap(c=>c.ranks))].sort((a,b)=>a-b);
const outcome=r=>{const lo=r[0],hi=r.at(-1);return hi===1?'1位通過確定':hi===2?'2位以内確定'+(lo===1?'・1位は他試合／得失次第':''):hi===3?'PO進出確定'+(lo<3?'・上位は他試合／得失次第':''):lo>3?'PO進出不可':'PO進出は他試合／得失次第';};
export function renderFinalFixtures(s,d,options={}){
 const data=s?.finalFixtures;if(!data)return '';
 const target=d.teams.findIndex(t=>t.id===s.targetTeamId),matches=data.matches;
 const primary=Math.max(0,matches.findIndex(m=>m.home===target||m.away===target));
 const name=m=>{const f=d.fixtures.find(f=>f.id===m.matchId);return `${f?`第${f.round}節 `:''}${d.teams[m.home].shortName} vs. ${d.teams[m.away].shortName}`;};
 const goal=Number(options.goal)||0,allRanks=ranks(data.cells);
 if(!matches.length)return `<section id="final-fixtures"><h3>最終順位</h3><strong>${rankText(allRanks)}</strong><p>${outcome(allRanks)}</p></section>`;
 const own=matches[primary],order=orderedScores(own,own.away===target);
 const selected=order.some(o=>o.i===options.score)?options.score:order[0].i;
 const subset=data.cells.filter(c=>c.scores[primary]===selected),others=matches.map((_,i)=>i).filter(i=>i!==primary);
 function cell(c){
  if(!c)return '<td>—</td>';
  const r=c.ranks,lo=r[0],hi=r.at(-1),state=goal?(hi<=goal?'certain':lo<=goal?'possible':'outside'):'';
  const text=rankText(r),details=s.mode==='points'?'':`<details><summary>${text}</summary><p>各順位が可能な場合の、自チームの最終バトル得失の最小〜最大です。この得失だけで順位が確定する条件ではありません。</p>${r.map(rank=>{const [a,b]=c.battleRanges[rank-1];return `<p>${rank}位：${a===b?a:`${a}〜${b}`}</p>`;}).join('')}</details>`;
  return `<td class="fixture-rank rank-${lo===hi?Math.min(lo,4):'mixed'} ${state}">${details||text}</td>`;
 }
 let matrix='';
 if(others.length){const [row,col]=others,rm=matches[row],cm=matches[col];matrix=`<div class="scroll-table"><table class="fixture-matrix"><caption>${escape(name(rm))}${cm?`（縦） × ${escape(name(cm))}（横）`:''}</caption><thead><tr><th scope="col">${cm?'縦 ＼ 横':'スコア'}</th>${cm?orderedScores(cm).map(({s})=>`<th scope="col">${score(s)}</th>`).join(''):'<th scope="col">最終順位</th>'}</tr></thead><tbody>${orderedScores(rm).map(({s,i})=>`<tr><th scope="row">${score(s)}</th>${(cm?orderedScores(cm):[{i:0}]).map(({i:j})=>cell(subset.find(c=>c.scores[row]===i&&(!cm||c.scores[col]===j)))).join('')}</tr>`).join('')}</tbody></table></div>`;}
 else if(s.mode!=='points')matrix=`<table><tbody><tr>${cell(subset[0])}</tr></tbody></table>`;
 return `<section id="final-fixtures" class="final-fixtures">${options.mapOnly?'':renderFinalConditions(s,d,primary,order)}<details id="final-fixture-map"><summary>試合結果ごとの順位表を見る</summary><h3>試合結果から最終順位を確認</h3><p>${own.home===target||own.away===target?'自チームのスコアを選ぶと、他試合の結果ごとの順位を表示します。':'自チームの残り試合はありません。試合のスコアを選んで順位を確認できます。'}</p><div class="scroll-table"><table class="fixture-overview"><caption>${escape(name(own))}（スコアは左のチーム − 右のチーム）</caption><thead><tr><th>スコア</th><th>到達する順位</th><th>進出の見通し</th></tr></thead><tbody>${order.map(({s,i})=>{const r=ranks(data.cells.filter(c=>c.scores[primary]===i));return `<tr class="${i===selected?'selected':''}"><th><button type="button" data-fixture-score="${i}" aria-pressed="${i===selected}">${score(s)}</button></th><td>${rankText(r)}</td><td>${outcome(r)}</td></tr>`;}).join('')}</tbody></table></div>${matrix?`<h4>${escape(name(own))}：${score(own.scores[selected])} の場合</h4><label>目標を強調 <select id="fixture-goal">${[[0,'すべての順位'],[1,'1位通過'],[2,'2位以内'],[3,'PO進出']].map(([v,t])=>`<option value="${v}" ${goal===v?'selected':''}>${t}</option>`).join('')}</select></label>${goal?'<p>太枠：達成確定 ／ 破線：達成の可能性あり ／ 薄色：達成不可</p>':''}${matrix}`:''}<details><summary>順位表の読み方</summary><p>入力した仮定を適用した全探索結果です。順位の幅には、他試合の結果による違いと同点で未確定の順位を含みます。確率の均等配分ではありません。1位・2位・3位・4位以下を色分けしています。${s.mode!=='points'?'順位のセルを開くとバトル得失の範囲を確認できます。':''}</p></details></details></section>`;
}
export function bindFinalFixtures(root,s,d,options){
 const redraw=()=>{const open=root.querySelector('#final-fixture-map')?.open;root.querySelector('#final-fixtures').outerHTML=renderFinalFixtures(s,d,options);if(open)root.querySelector('#final-fixture-map').open=true;bindFinalFixtures(root,s,d,options);};
 root.querySelectorAll('[data-fixture-score]').forEach(b=>b.onclick=()=>{options.score=Number(b.dataset.fixtureScore);redraw();});
 const select=root.querySelector('#fixture-goal');if(select)select.onchange=()=>{options.goal=Number(select.value);redraw();};
}
