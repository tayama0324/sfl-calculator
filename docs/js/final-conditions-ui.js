import {escape} from './comparison-ui.js';
import {cellGuarantee,conditionGroups} from './final-conditions.js';
const signed=n=>n>0?`＋${n}`:n<0?`−${-n}`:'0';
export function renderFinalConditions(s,d,primary,order,goal=null){
 const goals=goal?[goal]:[1,2,3];
 const data=s.finalFixtures,others=data.matches.map((_,i)=>i).filter(i=>i!==primary);
 const name=i=>escape(d.teams[i].shortName);
 const predicateText=c=>{
  if(c.kind==='certain')return '<strong>確定</strong>';
  if(c.kind==='impossible')return '進出不可';
  if(c.kind==='battle')return `自チームの最終バトル得失が<strong>${signed(c.threshold)}以上</strong>なら確定`;
  const rivals=c.rivals.map(name).join('・');
  return `${rivals}${c.required===c.rivals.length?(c.required===1?'を':'の全チームを'):`のうち${c.required}チーム以上を`}<strong>最終${s.mode==='battles'?'バトル得失':'得失'}で上回れば確定</strong>`;
 };
 const rectangleText=rect=>rect.flatMap((ids,k)=>{
  const m=data.matches[others[k]];if(ids.length===m.scores.length)return [];
  const f=d.fixtures.find(f=>f.id===m.matchId);
  const scores=ids.map(i=>m.scores[i]).sort((a,b)=>b.homePoints-a.homePoints||a.awayPoints-b.awayPoints).map(s=>`${s.homePoints}–${s.awayPoints}`).join(' または ');
  return [`${f?`第${f.round}節 `:''}${name(m.home)} vs. ${name(m.away)} が ${ids.length>1?`（${scores}）`:scores}`];
 }).join(' <b>かつ</b> ')||'他試合のスコアによらず';
 function list(groups){return `<ul class="final-condition-list">${groups.map(g=>`<li>${g.rectangles.length===1?rectangleText(g.rectangles[0]):g.rectangles.map(r=>`（${rectangleText(r)}）`).join(' <b>または</b> ')}<br>→ ${predicateText(g.condition)}</li>`).join('')}</ul>`;}
 function goalCell(cells,k){
  const groups=conditionGroups(cells,others,c=>cellGuarantee(c,k,s.mode));
  if(groups.every(g=>g.condition.kind==='certain'))return '<td class="final-certain">確定</td>';
  if(groups.every(g=>g.condition.kind==='impossible'))return '<td>進出不可</td>';
  const valid=groups.filter(g=>g.condition.kind!=='impossible');
  const numeric=s.mode==='points'?[]:conditionGroups(cells,others,c=>{
   const bad=c.maxUnsafeBattle[k-1];return bad!==null&&c.maxBattle>bad?{kind:'battle',threshold:bad+1}:null;
  });
  const unconditional=valid.length===1&&groups.length===1&&valid[0].rectangles.length===1&&valid[0].rectangles[0].every((ids,i)=>ids.length===data.matches[others[i]].scores.length);
  return `<td>${unconditional?predicateText(valid[0].condition):`<details><summary>他試合・得失の条件を見る（${valid.length}組）</summary>${list(valid)}<p>上記のいずれかで確定。記載のないスコアでは、この目標は達成できません。</p></details>`}${numeric.length?`<details><summary>自チームのバトル得失だけで保証する条件</summary>${list(numeric)}</details>`:''}</td>`;
 }
 const m=data.matches[primary];
 return `<section class="final-conditions"><h3>マッチ — スコア別の条件</h3><p>${name(m.home)} vs. ${name(m.away)}（スコアは左 − 右）</p><div class="scroll-table"><table><thead><tr><th>スコア</th>${goal?'<th>条件</th>':'<th>1位通過</th><th>2位以内</th><th>PO進出</th>'}</tr></thead><tbody>${order.map(({s:score,i})=>{const cells=data.cells.filter(c=>c.scores[primary]===i);return `<tr><th scope="row">${score.homePoints}–${score.awayPoints}</th>${goals.map(k=>goalCell(cells,k)).join('')}</tr>`;}).join('')}</tbody></table></div><details><summary>確定条件の読み方・同点の場合</summary><p>入力した仮定が成立する場合の条件です。「または」で結ばれた条件案のどれか1つを満たせば確定します。各案の中の「かつ」はすべて必要です。比較対象は最終ポイントが同じチームです。</p><p>${s.mode==='battles'?'バトル得失が同じ相手は「上回る」に数えません。バトル得失では条件を満たさなくても、同じ相手をラウンド得失で上回れば達成できる場合があります。':'「得失で上回る」は、バトル得失が大きい、またはバトル得失が同じでラウンド得失が大きいことです。両方同じ相手は「上回る」に数えず、追加の順位判定次第になります。'}${s.mode==='points'?'ポイント探索では得失を探索していないため、ここでは同ポイントの相手に必要な比較を示しています。入力した仮定のもとでその得失が実現できるかは、バトル・ラウンド探索で確認してください。':''}</p><p>自チームのバトル得失だけで保証する条件は、他チームの得失がどうなっても確定する十分条件です。その値に届かなくても、相手との得失比較によって確定する場合があります。</p></details></section>`;
}
