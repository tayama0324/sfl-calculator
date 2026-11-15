import {pointComparison} from './final-conditions.js';
// Project certified rank subtrees onto the joint score table (at most 6^3 cells).
export function finalFixtureCollector(input,target){
 if(input.matches.length>3)return null;
 const matches=input.matches.map(m=>{
  const scores=[];
  for(const [h,a,,b=0]of m.outcomes){let s=scores.find(s=>s.homePoints===h&&s.awayPoints===a);if(!s){s={homePoints:h,awayPoints:a,minBattle:Infinity,maxBattle:-Infinity};scores.push(s);}const delta=input.mode==='points'||!input.mode?0:m.home===target?b:m.away===target?-b:0;s.minBattle=Math.min(s.minBattle,delta);s.maxBattle=Math.max(s.maxBattle,delta);}
  return {matchId:m.id,home:m.home,away:m.away,scores};
 });
 const cells=new Map();
 return {add(depth,chosen,first,last,currentBattle){
  const ids=chosen.slice(0,depth);
  function visit(i,minBattle,maxBattle){
   if(i<matches.length){matches[i].scores.forEach((s,k)=>{ids[i]=k;visit(i+1,minBattle+s.minBattle,maxBattle+s.maxBattle);});return;}
   const key=ids.join('/');let cell=cells.get(key);if(!cell){cell={scores:[...ids],ranks:[],battleRanges:Array(6).fill(null),maxBattle:-Infinity,maxUnsafeBattle:Array(3).fill(null)};cells.set(key,cell);}
   cell.maxBattle=Math.max(cell.maxBattle,maxBattle);
   for(let k=0;k<3;k++)if(last>k)cell.maxUnsafeBattle[k]=Math.max(cell.maxUnsafeBattle[k]??-Infinity,maxBattle);
   for(let r=first;r<=last;r++){if(!cell.ranks.includes(r+1))cell.ranks.push(r+1);const old=cell.battleRanges[r];cell.battleRanges[r]=[Math.min(old?.[0]??Infinity,minBattle),Math.max(old?.[1]??-Infinity,maxBattle)];}
  }
  visit(depth,currentBattle,currentBattle);
 },result(){return {matches,cells:[...cells.values()].sort((a,b)=>a.scores.join('/').localeCompare(b.scores.join('/'))).map(c=>{const points=[...input.points];c.scores.forEach((id,i)=>{const m=matches[i],s=m.scores[id];points[m.home]+=s.homePoints;points[m.away]+=s.awayPoints;});return {...c,ranks:c.ranks.sort((a,b)=>a-b),comparisons:[1,2,3].map(k=>pointComparison(points,target,k))};})};}};
}
