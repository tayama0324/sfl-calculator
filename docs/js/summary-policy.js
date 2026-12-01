import {remaining} from './model.js';
import {exhaustiveCost} from './exhaustive-cost.js';
export const roundsLocked=d=>remaining(d).length<=3;
export const effectiveRankingMode=(d,requested)=>roundsLocked(d)?'rounds':requested;
export const AUTO_LIMIT=100000n;
export const withinAutoLimit=total=>BigInt(total)<=AUTO_LIMIT;
export const MC_PRESETS=[[100000,'高速（10万回）'],[1000000,'標準（100万回）'],[3000000,'高精度（300万回）']];
export const normalizedTrials=n=>MC_PRESETS.some(([count])=>count===n)?n:100000;
export function divisionAutoPlan(d){
  const explorationMode=effectiveRankingMode(d,'points');
  return {explorationMode,calculationMethod:withinAutoLimit(exhaustiveCost(d,explorationMode,1).total)?'exact':'monteCarlo',trials:100000};
}
export function shouldAutoSearch(d,config,saved,fingerprint){
  return !(saved?.status==='done'&&saved.fingerprint===fingerprint)&&withinAutoLimit(exhaustiveCost(d,effectiveRankingMode(d,config.mode),1).total);
}
export function parseSummaryRoute(hash,data){
  const parts=hash.replace(/^#/,'').split('/');
  const d=data.divisions.find(d=>d.id===parts[1]);
  if(parts[0]!=='division'||!d)return {page:'home'};
  if(parts.length===2)return {page:'division',divisionId:d.id};
  if(parts.length===4&&parts[2]==='team'&&d.teams.some(t=>t.id===parts[3]))return {page:'team',divisionId:d.id,teamId:parts[3]};
  return {page:'home'};
}

// The two search passes each occupy half of the displayed progress bar.
export function searchProgressPercent(progress){
  if(!progress)return 0;
  const base=progress.phase==='team-summary'?50:0,total=BigInt(progress.total);
  if(total<=0n)return base;
  const processed=BigInt(progress.processed),bounded=processed<0n?0n:processed>total?total:processed;
  return base+Number(bounded*50000n/total)/1000;
}
