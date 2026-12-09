import {validateHistory,createHistoryRound} from './season-history.js';
self.onmessage=async({data})=>{
 try{
  const {division,history,trials,seed}=data;
  if(![100000,1000000,3000000].includes(trials))throw Error('試行回数が不正です。');
  validateHistory(division,history);
  const total=(history.rounds.length-1)*trials+1;let processed=0,last=performance.now();
  self.postMessage({type:'progress',processed,total,round:1});
  for(const entry of history.rounds){
   const session=await createHistoryRound(division,entry,seed),goal=session.exact?1:trials;
   while(session.completed<goal){const n=Math.min(512,goal-session.completed);session.step(n);processed+=n;
    if(performance.now()-last>200){self.postMessage({type:'progress',processed,total,round:entry.round});last=performance.now();}
   }
   self.postMessage({type:'round',result:session.result(),processed,total});
  }
  self.postMessage({type:'done'});
 }catch(error){self.postMessage({type:'error',message:error.message});}
};
