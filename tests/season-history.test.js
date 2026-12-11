import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {migrateData,prepare,BASE_CASE} from '../docs/js/model.js';
import {validateHistory,historySnapshot,allocatedGoals,createHistoryRound} from '../docs/js/season-history.js';
import {calculateTeamSummary} from '../docs/js/team-summary.js';
import {renderHistoryChart,renderTeamHistoryChart,renderTeamScoreHistory,sortedHistoryTeams} from '../docs/js/season-history-ui.js';
const data=migrateData(JSON.parse(await readFile(new URL('../docs/data/default.json',import.meta.url))));
const d=data.divisions[0],history=JSON.parse(await readFile(new URL('../docs/data/history-S.json',import.meta.url)));
test('historical standings cover every round, reconcile each fixture and match the final publication',()=>{
 assert(validateHistory(d,history));
 for(const edit of [h=>h.rounds.pop(),h=>h.rounds[2].standings[0].points+=10,h=>h.rounds[6].standings.find(t=>t.teamId==='fav').roundDiff=16,h=>h.rounds[9].standings[0].roundDiff++,h=>h.rounds[3].round=3]){const copy=structuredClone(history);edit(copy);assert.throws(()=>validateHistory(d,copy));}
});
test('each snapshot excludes future real results and current hypothetical conditions',()=>{
 const changed=structuredClone(d);changed.results[changed.fixtures.at(-1).id]={homePoints:40,awayPoints:0};changed.matchAssumptions={bad:[{metric:'homePoints',value:40}]};changed.fixedScores={bad:'40-0'};changed.cases=[{id:'bad'}];changed.baseline.standings[0].points=999;
 assert.deepEqual(prepare(historySnapshot(changed,history.rounds[0]),BASE_CASE),prepare(historySnapshot(d,history.rounds[0]),BASE_CASE));
 for(const e of history.rounds){const input=prepare(historySnapshot(d,e),BASE_CASE);assert.equal(input.matches.length,(10-e.round)*3);assert(input.matches.every(m=>d.fixtures.find(f=>f.id===m.id).round>e.round));}
});
test('history tie allocation conserves first and playoff probabilities, using battle then round order',()=>{
 const tied=allocatedGoals({points:[0,0,0,0,0,0],battles:[0,0,0,0,0,0],rounds:[0,0,0,0,0,0]});assert.deepEqual(tied.first,Array(6).fill(10));assert.deepEqual(tied.po,Array(6).fill(30));
 const ranks=allocatedGoals({points:[1,1,1,1,1,1],battles:[1,1,0,0,0,0],rounds:[1,0,4,3,2,1]});assert.deepEqual(ranks.first,[60,0,0,0,0,0]);assert.deepEqual(ranks.po,[60,60,60,0,0,0]);
});
test('historical Monte Carlo is reproducible across batches and agrees with exact weighted sampling',async()=>{
 const small=structuredClone(d);small.fixtures=d.fixtures.filter(f=>f.round===10).slice(0,1);
 const a=await createHistoryRound(small,history.rounds[8],'test'),b=await createHistoryRound(small,history.rounds[8],'test');a.step(100000);b.step(75000);b.step(25000);assert.deepEqual(a.result(),b.result());
 const input=prepare(historySnapshot(small,history.rounds[8]),BASE_CASE),r=a.result();
 for(const [i,id] of r.teamIds.entries()){const exact=calculateTeamSummary(input,id);for(const [metric,cut]of [['first',0],['po',2]])assert(Math.abs(r[metric][i]-Number(BigInt(exact.total.goalProbability[cut])*1000000n/BigInt(exact.denominator))/1000000)<.01);}
 assert(Math.abs(r.first.reduce((a,b)=>a+b)-1)<1e-12);assert(Math.abs(r.po.reduce((a,b)=>a+b)-3)<1e-12);
});
test('final round is exact; chart includes accessible points and all ten round labels',async()=>{
 const s=await createHistoryRound(d,history.rounds[9],'final');assert(s.exact);s.step(1);const r=s.result();assert.deepEqual(r.first,[1,0,0,0,0,0]);assert.deepEqual(r.po,[1,1,1,0,0,0]);
 const html=renderHistoryChart(d,[r],'po',new Set(['zet']));assert.match(html,/第10節/);assert.match(html,/100.00%/);assert.match(html,/tabindex="0"/);assert.match(html,/<g hidden>/);
});

test('history score table switches between final and the selected round ranking without mutating team order',()=>{
 const before=JSON.stringify(d),entry=history.rounds[3];
 assert.deepEqual(sortedHistoryTeams(d,entry,'final').map(t=>t.id),['zet','fav','sol','ibs','cr','ixa']);
 assert.deepEqual(sortedHistoryTeams(d,entry,'current').map(t=>t.id),['zet','ibs','fav','sol','cr','ixa']);
 assert.deepEqual(sortedHistoryTeams(d,history.rounds[9],'current').map(t=>t.id),['zet','fav','sol','ibs','cr','ixa']);
 assert.equal(JSON.stringify(d),before);
});

test('historical rank probabilities conserve every team and rank including full ties',async()=>{
 const tied=allocatedGoals({points:Array(6).fill(0),battles:Array(6).fill(0),rounds:Array(6).fill(0)});
 assert.deepEqual(tied.ranks,Array.from({length:6},()=>Array(6).fill(10)));
 const sample=await createHistoryRound(d,history.rounds[8],'ranks');sample.step(1000);const r=sample.result();
 for(let i=0;i<6;i++){
  assert(Math.abs(r.ranks[i].reduce((a,b)=>a+b,0)-1)<1e-12);
  assert(Math.abs(r.ranks.reduce((a,row)=>a+row[i],0)-1)<1e-12);
  assert.equal(r.ranks[i][0],r.first[i]);
  assert(Math.abs(r.ranks[i].slice(0,3).reduce((a,b)=>a+b,0)-r.po[i])<1e-12);
 }
 const final=await createHistoryRound(d,history.rounds[9],'ranks');final.step(1);
 assert.deepEqual(final.result().ranks,Array.from({length:6},(_,i)=>Array.from({length:6},(_,j)=>Number(i===j))));
 const html=renderTeamHistoryChart(d,[r,final.result()],'zet',new Set(['1']));
 assert.match(html,/最終順位確率の推移/);assert.match(html,/ZETA DIVISION Geekly・6位/);
 assert.equal((html.match(/<circle /g)||[]).length,12);assert.equal((html.match(/<g hidden>/g)||[]).length,5);
});

test('Division F final publication has complete valid history and exact final ranks',async()=>{
 const f=data.divisions.find(d=>d.id==='F'),h=JSON.parse(await readFile(new URL('../docs/data/history-F.json',import.meta.url)));
 assert(validateHistory(f,h));assert.equal(prepare(f,BASE_CASE).matches.length,0);
 assert.deepEqual(f.baseline.standings.map(s=>[s.teamId,s.points,s.battleDiff,s.roundDiff]),[
 ['g8s',280,17,23],['rej',260,17,36],['rid',220,0,2],['vl',200,-9,-16],['dfm',190,-5,-11],['oja',110,-20,-34]]);
 const sample=await createHistoryRound(f,h.rounds[9],'final');assert(sample.exact);sample.step(1);
 assert.deepEqual(sample.result().ranks,Array.from({length:6},(_,i)=>Array.from({length:6},(_,j)=>Number(i===j))));
});

test('team score history shows per-round gains and cumulative standings with shared ranks for ties',()=>{
 const html=renderTeamScoreHistory(history,'zet');
 assert.equal((html.match(/<th scope="row">/g)||[]).length,10);
 assert.match(html,/<th scope="row">第10節<\/th><td>30<\/td><td>270<\/td><td>1位<\/td><td>\+14<\/td><td>\+21<\/td>/);
 const tied={rounds:[{round:1,standings:[
  {teamId:'a',points:30,battleDiff:1,roundDiff:2},
  {teamId:'b',points:30,battleDiff:1,roundDiff:2},
  {teamId:'c',points:40,battleDiff:2,roundDiff:3}]}]};
 assert.match(renderTeamScoreHistory(tied,'a'),/<td>30<\/td><td>30<\/td><td>2位タイ<\/td>/);
});
