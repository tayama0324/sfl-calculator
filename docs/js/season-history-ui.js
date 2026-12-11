import {escape} from './comparison-ui.js';
import {MC_PRESETS} from './summary-policy.js';
import {validateHistory} from './season-history.js';
const colors=['#8bc8ff','#ffbe73','#9de3ad','#dfafff','#ff93aa','#d6df87'];
const cache=new Map();let worker=null,generation=0,cleanup=()=>{};
export function stopSeasonHistory(){cleanup();cleanup=()=>{};generation++;worker?.terminate();worker=null;}
const pct=n=>`${(n*100).toFixed(2)}%`;
export function sortedHistoryTeams(d,entry,order='final'){
 const standings=order==='current'?entry.standings:d.baseline.standings;
 const byId=new Map(standings.map(s=>[s.teamId,s]));
 return [...d.teams].sort((a,b)=>{const x=byId.get(a.id),y=byId.get(b.id);return y.points-x.points||y.battleDiff-x.battleDiff||y.roundDiff-x.roundDiff;});
}
export function renderHistoryChart(d,rows,metric,visible=new Set(d.teams.map(t=>t.id)),customTitle=null){
 const isPoints=metric==='points',format=isPoints?v=>`${v}点`:pct;
 const title=customTitle??(isPoints?'暫定スコアの推移':metric==='po'?'PO進出確率の推移':'1位通過確率の推移'),lastRound=Math.max(...d.fixtures.map(f=>f.round));
 const ceiling=isPoints?Math.max(50,Math.ceil(Math.max(0,...rows.flatMap(r=>r.standings.map(s=>s.points)))/50)*50):1;
 const ticks=isPoints?Array.from({length:ceiling/50+1},(_,i)=>i*50):[0,.25,.5,.75,1];
 const value=(r,id)=>isPoints?r.standings.find(s=>s.teamId===id).points:r[metric][r.teamIds.indexOf(id)];
 const x=r=>55+(r-1)*650/Math.max(1,lastRound-1),y=v=>270-v/ceiling*240;
 return `<section class="history-chart"><h2>${title}</h2><p class="history-scroll-hint">グラフは横にスクロールできます。</p><div class="scroll-table"><svg viewBox="0 0 760 320" role="img" aria-label="${title}。横軸は各節終了時点、縦軸は0〜${isPoints?ceiling+'点':'100%'}。数値は下の表でも確認できます。">${ticks.map(v=>`<line x1="55" x2="705" y1="${y(v)}" y2="${y(v)}" class="history-grid"/><text x="45" y="${y(v)+5}" text-anchor="end">${isPoints?v+'点':v*100+'%'}</text>`).join('')}${Array.from({length:lastRound},(_,i)=>`<text x="${x(i+1)}" y="300" text-anchor="middle">第${i+1}節</text>`).join('')}${d.teams.map((t,i)=>{
 const points=rows.map(r=>({round:r.round,value:value(r,t.id)}));
 return `<g ${visible.has(t.id)?'':'hidden'}><polyline fill="none" stroke="${colors[i]}" stroke-width="3" points="${points.map(p=>`${x(p.round)},${y(p.value)}`).join(' ')}"/>${points.map(p=>`<circle cx="${x(p.round)}" cy="${y(p.value)}" r="5" fill="${colors[i]}" tabindex="0" role="button" data-history-round="${p.round}" data-history-tooltip="${escape(t.name)}｜第${p.round}節終了時点｜${title.replace('の推移','')} ${format(p.value)}" aria-describedby="history-tooltip" aria-label="${escape(t.shortName)} 第${p.round}節 ${format(p.value)}"></circle>`).join('')}</g>`;
 }).join('')}</svg></div><details><summary>${title}を数値で見る</summary><div class="scroll-table"><table><thead><tr><th>終了時点</th>${d.teams.map(t=>`<th>${escape(t.shortName)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr><th>第${r.round}節${r.exact?'（確定）':''}</th>${d.teams.map(t=>`<td>${format(value(r,t.id))}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details></section>`;
}
export function renderTeamHistoryChart(d,rows,teamId,visible){
 const team=d.teams.find(t=>t.id===teamId),series=Array.from({length:6},(_,i)=>({id:String(i+1),shortName:`${i+1}位`,name:`${team.name}・${i+1}位`}));
 const chartRows=rows.map(r=>({...r,teamIds:series.map(t=>t.id),first:r.ranks[r.teamIds.indexOf(teamId)]}));
 return renderHistoryChart({...d,teams:series},chartRows,'first',visible,'最終順位確率の推移');
}
export function renderTeamScoreHistory(history,teamId){
 const signed=n=>n>0?`+${n}`:String(n);
 let previousPoints=0;
 return `<section class="history-team-scores"><h2>各節の成績</h2><div class="scroll-table"><table><thead><tr><th scope="col">節</th><th scope="col">獲得ポイント</th><th scope="col">累計ポイント</th><th scope="col">節終了時の順位</th><th scope="col">バトル得失（累計）</th><th scope="col">ラウンド得失（累計）</th></tr></thead><tbody>${history.rounds.map(e=>{
  const s=e.standings.find(s=>s.teamId===teamId),gain=s.points-previousPoints;previousPoints=s.points;
  const compare=t=>t.points-s.points||t.battleDiff-s.battleDiff||t.roundDiff-s.roundDiff;
  const rank=1+e.standings.filter(t=>compare(t)>0).length,tied=e.standings.filter(t=>compare(t)===0).length>1;
  return `<tr><th scope="row">第${e.round}節</th><td>${gain}</td><td>${s.points}</td><td>${rank}位${tied?'タイ':''}</td><td>${signed(s.battleDiff)}</td><td>${signed(s.roundDiff)}</td></tr>`;
 }).join('')}</tbody></table></div></section>`;
}
export function mountSeasonHistory(root,d,teamId=null){
 stopSeasonHistory();const team=d.teams.find(t=>t.id===teamId),legend=team?Array.from({length:6},(_,i)=>({id:String(i+1),shortName:`${i+1}位`})):d.teams;
 const token=generation,visible=new Set(legend.map(t=>t.id));let rows=[],history=null,trials=100000,selectedRound=10,sortOrder='final';
 const seed=`sfl-2026-${d.id}-history-v1`;
 root.innerHTML=`<header class="summary-heading"><nav aria-label="パンくず"><a href="#">Division選択</a>${team?`<span aria-hidden="true">&gt;</span><a href="#division/${escape(d.id)}">Division ${escape(d.id)}</a>`: ''}</nav><h1>${team?escape(team.name):`Division ${escape(d.id)}`}</h1><p>全節終了 · ${team?'最終順位確率の推移':'スコアと進出確率の推移'}</p></header>${team?'':`<nav class="history-team-nav" aria-label="チーム別の順位確率"><h2>チーム別の順位確率を見る</h2><div>${sortedHistoryTeams(d,d.baseline).map(t=>`<a class="team-summary-link" href="#division/${escape(d.id)}/team/${escape(t.id)}" aria-label="${escape(t.name)}の順位確率を見る">${escape(t.shortName)} <span aria-hidden="true">→</span></a>`).join('')}</div></nav>`}<section class="panel history-panel"><div class="history-intro"><p>スコアは各節終了時点の実績、進出確率はその時点から残り試合をシミュレーションした推定です。</p><div class="history-legend">${legend.map((t,i)=>`<label><input type="checkbox" data-history-team="${escape(t.id)}" checked><span style="color:${colors[i]}">━ ${escape(t.shortName)}</span></label>`).join('')}</div><p id="history-status" role="status">過去の成績を読み込み中…</p><progress id="history-progress" max="100" value="0" aria-label="全節の推定進捗"></progress></div><div id="history-charts"></div>${team?'<div id="history-team-scores"></div>':''}<section class="history-round-detail"><label>確認する時点<select id="history-round">${Array.from({length:10},(_,i)=>`<option value="${i+1}" ${i===9?'selected':''}>第${i+1}節終了時点</option>`).join('')}</select></label><div class="${team?'':'history-sort'}" ${team?'hidden':''} role="group" aria-label="得点表の並び順"><button type="button" data-history-sort="final" aria-pressed="true">最終順位順</button><button type="button" data-history-sort="current" aria-pressed="false">暫定順位順</button></div><div id="history-detail"></div></section></section><section class="panel history-settings"><h2>確率の見積もり</h2><p>モンテカルロ · バトル・ラウンド得失まで考慮</p><label>各節の試行回数<select id="history-trials">${MC_PRESETS.map(([n,label])=>`<option value="${n}">${label}</option>`).join('')}</select></label><div class="calc-actions"><button id="history-recalculate" class="primary-button" disabled>再計算</button><button id="history-cancel" disabled>中止</button></div><details><summary>計算方法・過去の成績と出典</summary><p>各時点より後の実際の結果や、現在の将来の仮定は使いません。各バトル・ラウンドの勝率を50%・独立とするモデルです。実力差を予測する確率ではありません。ポイント・バトル・ラウンドがすべて同じ場合、順位を均等配分します。</p><p>第10節は確定結果です。それ以前は推定のため、0%・100%と表示されても進出不可・確定の証明ではありません。線の点を選ぶと、その時点の成績と確率を確認できます。</p><p id="history-precision"></p><p>同じデータ・試行回数では同じ結果になります。</p><div id="history-sources"></div></details></section><details class="panel"><summary>最終順位</summary><div class="scroll-table"><table><thead><tr><th>順位</th><th>チーム</th><th>ポイント</th><th>バトル得失</th><th>ラウンド得失</th></tr></thead><tbody>${[...d.baseline.standings].sort((a,b)=>b.points-a.points||b.battleDiff-a.battleDiff||b.roundDiff-a.roundDiff).map((s,i)=>`<tr><td>${i+1}</td><td><a href="#division/${d.id}/team/${s.teamId}">${escape(d.teams.find(t=>t.id===s.teamId).name)}</a></td><td>${s.points}</td><td>${s.battleDiff}</td><td>${s.roundDiff}</td></tr>`).join('')}</tbody></table></div></details>`;
 const $=s=>root.querySelector(s);
 const tooltip=document.createElement('div');tooltip.id='history-tooltip';tooltip.className='history-tooltip';tooltip.setAttribute('role','tooltip');tooltip.hidden=true;root.append(tooltip);
 let tooltipPoint=null;
 const hideTooltip=()=>{tooltip.hidden=true;tooltipPoint=null;};
 const showTooltip=el=>{
  tooltipPoint=el;tooltip.textContent=el.dataset.historyTooltip;tooltip.hidden=false;
  const point=el.getBoundingClientRect(),box=tooltip.getBoundingClientRect();
  tooltip.style.left=`${Math.max(8,Math.min(innerWidth-box.width-8,point.left+point.width/2-box.width/2))}px`;
  tooltip.style.top=`${Math.max(8,Math.min(innerHeight-box.height-8,point.top>=box.height+16?point.top-box.height-10:point.bottom+10))}px`;
 };
 const repositionTooltip=()=>{if(tooltipPoint&&(document.activeElement===tooltipPoint||tooltipPoint.matches(':hover'))&&tooltipPoint.isConnected)showTooltip(tooltipPoint);else hideTooltip();};
 window.addEventListener('scroll',repositionTooltip,true);window.addEventListener('resize',repositionTooltip);
 cleanup=()=>{window.removeEventListener('scroll',repositionTooltip,true);window.removeEventListener('resize',repositionTooltip);tooltip.remove();};
 function detail(){const r=rows.find(r=>r.round===selectedRound),e=history?.rounds.find(r=>r.round===selectedRound);
  if(team&&r){const i=r.teamIds.indexOf(team.id),s=e.standings.find(s=>s.teamId===team.id);
   $('#history-detail').innerHTML=`<p>${s.points}点 · バトル得失 ${s.battleDiff} · ラウンド得失 ${s.roundDiff}</p><div class="scroll-table"><table><thead><tr>${Array.from({length:6},(_,rank)=>`<th>${rank+1}位</th>`).join('')}</tr></thead><tbody><tr>${r.ranks[i].map(p=>`<td>${pct(p)}</td>`).join('')}</tr></tbody></table></div><p>${r.exact?'確定結果':`各時点 ${r.trials.toLocaleString()}回のモンテカルロ推定`} · ${escape(r.asOf)}</p>`;return;
  }
  $('#history-detail').innerHTML=!r?'<p>この時点の計算はまだ完了していません。</p>':`<div class="scroll-table"><table><thead><tr><th>チーム</th><th>ポイント</th><th>バトル得失</th><th>ラウンド得失</th><th>PO進出</th><th>1位通過</th></tr></thead><tbody>${sortedHistoryTeams(d,e,sortOrder).map(t=>{const i=r.teamIds.indexOf(t.id),s=e.standings.find(s=>s.teamId===t.id);return `<tr><th>${escape(t.shortName)}</th><td>${s.points}</td><td>${s.battleDiff}</td><td>${s.roundDiff}</td><td>${pct(r.po[i])}</td><td>${pct(r.first[i])}</td></tr>`;}).join('')}</tbody></table></div><p>${r.exact?'確定結果':`各時点 ${r.trials.toLocaleString()}回のモンテカルロ推定`} · ${escape(r.asOf)}</p>`;
 }
 function draw(){
  hideTooltip();
  $('#history-charts').innerHTML=team?renderTeamHistoryChart(d,rows,team.id,visible):renderHistoryChart(d,history?.rounds??[],'points',visible)+renderHistoryChart(d,rows,'po',visible)+renderHistoryChart(d,rows,'first',visible);
  root.querySelectorAll('[data-history-round]').forEach(el=>{const select=()=>{selectedRound=Number(el.dataset.historyRound);$('#history-round').value=String(selectedRound);detail();};el.onpointerenter=()=>showTooltip(el);el.onpointerleave=hideTooltip;el.onfocus=()=>showTooltip(el);el.onblur=hideTooltip;el.onclick=()=>{select();showTooltip(el);};el.onkeydown=e=>{if(e.key==='Escape')hideTooltip();if(e.key==='Enter'||e.key===' '){e.preventDefault();select();showTooltip(el);}};});detail();
 }
 function running(on){$('#history-recalculate').disabled=on;$('#history-trials').disabled=on;$('#history-cancel').disabled=!on;}
 function fail(message){worker?.terminate();worker=null;running(false);$('#history-status').textContent=message;}
 async function start(){
  if(!history){await load();return;}worker?.terminate();rows=[];draw();trials=Number($('#history-trials').value);running(true);
  $('#history-progress').value=0;$('#history-status').textContent='第1節終了時点を計算中…';
  $('#history-precision').textContent=`各点の個別95%誤差幅の保守的な目安：±${(Math.sqrt(Math.log(40)/(2*trials))*100).toFixed(2)}ポイント（固定試行回数）。`;
  const key=JSON.stringify([d.id,d.fixtures,history,trials,seed]);
  if(cache.has(key)){rows=cache.get(key);draw();$('#history-progress').value=100;$('#history-status').textContent='全節の計算完了（同じ条件の結果を再表示）';running(false);return;}
  try{worker=new Worker(new URL('./history-worker.js',import.meta.url),{type:'module'});}catch(e){fail(`計算を開始できませんでした：${e.message}`);return;}
  const job=worker;
  worker.onerror=e=>{if(token===generation&&worker===job)fail(`計算に失敗しました：${e.message}`);};
  worker.onmessage=({data:m})=>{if(token!==generation||worker!==job)return;
   if(m.type==='error'){fail(m.message);return;}
   if(m.type==='progress'||m.type==='round')$('#history-progress').value=100*m.processed/m.total;
   if(m.type==='progress')$('#history-status').textContent=`第${m.round}節終了時点を計算中 · ${(100*m.processed/m.total).toFixed(1)}%`;
   if(m.type==='round'){rows.push(m.result);draw();}
   if(m.type==='done'){cache.set(key,rows);worker.terminate();worker=null;running(false);$('#history-progress').value=100;$('#history-status').textContent='全10節の計算が完了しました';}
  };worker.postMessage({division:d,history,trials,seed});
 }
 async function load(){try{
  const response=await fetch(new URL(`../data/history-${d.id}.json`,import.meta.url),{cache:'no-store'});if(!response.ok)throw Error('過去の各節の成績がまだ登録されていません。');
  const loaded=await response.json();if(token!==generation)return;validateHistory(d,loaded);history=loaded;
  if(team)$('#history-team-scores').innerHTML=renderTeamScoreHistory(history,team.id);
  $('#history-sources').innerHTML=`<ul>${history.rounds.map(e=>`<li>第${e.round}節：${e.source.url?`<a href="${escape(e.source.url)}" target="_blank" rel="noopener noreferrer">${escape(e.source.label)}</a>`:escape(e.source.label)}${e.source.note?` — ${escape(e.source.note)}`:''}</li>`).join('')}</ul>`;
  await start();
 }catch(e){if(token===generation)fail(e.message);}}
 $('#history-trials').onchange=()=>{$('#history-status').textContent='試行回数を変更しました。「再計算」で反映します。';};
 $('#history-recalculate').onclick=start;$('#history-cancel').onclick=()=>{worker?.terminate();worker=null;running(false);$('#history-status').textContent=`計算を中止しました（${rows.length}節完了）。再計算すると最初から計算します。`;};
 root.querySelectorAll('[data-history-sort]').forEach(el=>el.onclick=()=>{sortOrder=el.dataset.historySort;root.querySelectorAll('[data-history-sort]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.historySort===sortOrder)));detail();});
 $('#history-round').onchange=()=>{selectedRound=Number($('#history-round').value);detail();};
 root.querySelectorAll('[data-history-team]').forEach(el=>el.onchange=()=>{if(el.checked)visible.add(el.dataset.historyTeam);else visible.delete(el.dataset.historyTeam);draw();});
 draw();load();
}
