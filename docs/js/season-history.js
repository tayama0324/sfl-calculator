import {prepare,BASE_CASE,validate,remaining,validDifferences} from './model.js';
import {seedKey,trialRandom,makeSampler} from './random.js';
import {compareTeams} from './ranking.js';
export const HISTORY_VERSION=1;
export function historySnapshot(division,entry){
 const d=structuredClone(division);
 d.baseline={asOf:entry.asOf,sourceStatus:'historical',includedMatchIds:d.fixtures.filter(f=>f.round<=entry.round).map(f=>f.id),standings:structuredClone(entry.standings)};
 d.results={};d.fixedScores={};d.matchAssumptions={};delete d.fixedDetails;d.cases=[];
 d.explorationMode='rounds';d.calculationMethod='monteCarlo';d.simulation={trials:100000,seed:'history'};
 return d;
}
export function validateHistory(division,history){
 if(history.version!==1||history.divisionId!==division.id||history.season!==2026||remaining(division).length)throw Error('終了済みDivisionの履歴ではありません。');
 const rounds=[...new Set(division.fixtures.map(f=>f.round))].sort((a,b)=>a-b);
 if(history.rounds.length!==rounds.length)throw Error('各節の成績が揃っていません。');
 const ids=division.teams.map(t=>t.id);let previous=Object.fromEntries(ids.map(id=>[id,{points:0,battleDiff:0,roundDiff:0}]));
 history.rounds.forEach((e,i)=>{
  if(e.round!==rounds[i]||e.asOf!==division.fixtures.find(f=>f.round===e.round).scheduledAt)throw Error('履歴の節・日付が日程と一致しません。');
  const errors=validate({schemaVersion:4,title:'History',divisions:[historySnapshot(division,e)]},true);if(errors.length)throw Error(errors.join('\n'));
  const now=Object.fromEntries(e.standings.map(t=>[t.teamId,t]));
  for(const f of division.fixtures.filter(f=>f.round===e.round)){
   const delta=id=>['points','battleDiff','roundDiff'].map(k=>now[id][k]-previous[id][k]),h=delta(f.homeTeamId),a=delta(f.awayTeamId);
   if(h[1]!==-a[1]||h[2]!==-a[2]||!validDifferences(h[0],a[0],h[1],h[2]))throw Error(`第${e.round}節の成績差分が試合結果と整合しません。`);
  }
  previous=now;
 });
 for(const t of division.baseline.standings)for(const k of ['points','battleDiff','roundDiff','played'])if(t[k]!==previous[t.teamId][k])throw Error('最終節の履歴が配信成績と一致しません。');
 return true;
}
export function allocatedGoals(values,mode='rounds'){
 const order=[0,1,2,3,4,5].sort((a,b)=>-compareTeams(values,mode,a,b)),first=Array(6).fill(0),po=Array(6).fill(0),ranks=Array.from({length:6},()=>Array(6).fill(0));
 for(let start=0;start<6;){let end=start+1;while(end<6&&compareTeams(values,mode,order[start],order[end])===0)end++;
  const share=60/(end-start);for(let i=start;i<end;i++){for(let rank=start;rank<end;rank++)ranks[order[i]][rank]=share;first[order[i]]=start===0?share:0;po[order[i]]=share*Math.max(0,Math.min(3,end)-start);}start=end;
 }
 return {first,po,ranks};
}
export async function createHistoryRound(division,entry,seed){
 const snapshot=historySnapshot(division,entry),input=prepare(snapshot,BASE_CASE),key=await seedKey(seed+':'+entry.round,division.id);
 const slots=new Map(input.matches.map(m=>m.id).sort().map((id,i)=>[id,i]));
 const games=input.matches.map(m=>({...m,sample:makeSampler(m.outcomes),slot:slots.get(m.id)}));
 const first=Array(6).fill(0),po=Array(6).fill(0),ranks=Array.from({length:6},()=>Array(6).fill(0)),values={points:[],battles:[],rounds:[]};let completed=0;
 return {exact:games.length===0,step(count){
  for(let n=0;n<count;n++,completed++){
   values.points=[...input.points];values.battles=[...input.battleDiffs];values.rounds=[...input.roundDiffs];const random=trialRandom(key,completed);
   for(const m of games){const [h,a,,b,r]=m.sample(draw=>random(m.slot,draw));values.points[m.home]+=h;values.points[m.away]+=a;values.battles[m.home]+=b;values.battles[m.away]-=b;values.rounds[m.home]+=r;values.rounds[m.away]-=r;}
   const goals=allocatedGoals(values);for(let i=0;i<6;i++){first[i]+=goals.first[i];po[i]+=goals.po[i];for(let rank=0;rank<6;rank++)ranks[i][rank]+=goals.ranks[i][rank];}
  }
 },get completed(){return completed;},result(){return {round:entry.round,asOf:entry.asOf,teamIds:input.teamIds,exact:games.length===0,trials:completed,first:first.map(n=>n/(completed*60)),po:po.map(n=>n/(completed*60)),ranks:ranks.map(row=>row.map(n=>n/(completed*60)))};}};
}
