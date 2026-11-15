// For fixed point scores, a top-k finish is guaranteed exactly when the target
// strictly outranks at least H + E - k + 1 of its E same-point opponents.
export function pointComparison(points,target,cutoff){
 const higher=points.filter((p,i)=>i!==target&&p>points[target]).length;
 const rivals=points.flatMap((p,i)=>i!==target&&p===points[target]?[i]:[]);
 const required=higher+rivals.length-cutoff+1;
 return higher>=cutoff?{kind:'impossible'}:required<=0?{kind:'certain'}:{kind:'comparison',rivals,required};
}
export function cellGuarantee(cell,cutoff,mode){
 const comparison=cell.comparisons[cutoff-1];
 if(comparison.kind!=='comparison')return comparison;
 if(mode!=='points'){
  if(cell.ranks.at(-1)<=cutoff)return {kind:'certain'};
  if(cell.ranks[0]>cutoff)return {kind:'impossible'};
 }
 return comparison;
}
// Group equal predicates, then combine score rectangles only when their union
// adds no new score combinations. Disjunctions remain explicit.
export function conditionGroups(cells,others,predicate){
 const groups=new Map();
 for(const c of cells){const condition=predicate(c);if(!condition)continue;const key=JSON.stringify(condition);if(!groups.has(key))groups.set(key,{condition,rectangles:[]});groups.get(key).rectangles.push(others.map(i=>[c.scores[i]]));}
 for(const group of groups.values()){
  let changed=true;
  while(changed){changed=false;
   outer:for(let i=0;i<group.rectangles.length;i++)for(let j=i+1;j<group.rectangles.length;j++){
    const a=group.rectangles[i],b=group.rectangles[j],different=a.flatMap((v,k)=>JSON.stringify(v)!==JSON.stringify(b[k])?[k]:[]);
    if(different.length>1)continue;
    if(different.length){const k=different[0];a[k]=[...new Set([...a[k],...b[k]])].sort((x,y)=>x-y);}
    group.rectangles.splice(j,1);changed=true;break outer;
   }
  }
 }
 return [...groups.values()];
}
