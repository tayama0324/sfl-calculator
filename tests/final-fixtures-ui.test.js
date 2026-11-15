import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateTeamSummary} from '../docs/js/team-summary.js';
import {renderFinalFixtures} from '../docs/js/final-fixtures-ui.js';
const input={teamIds:['a','b','c','d','e','f'],points:[100,100,90,80,70,60],battleDiffs:[0,0,0,0,0,0],roundDiffs:[0,0,0,0,0,0],mode:'battles',matches:[{id:'m',home:1,away:0,outcomes:[[30,10,1,2],[10,30,1,-2]]}]};
const division={teams:input.teamIds.map(id=>({id,shortName:id==='a'?'<A>':id})),fixtures:[{id:'m',round:10}]};
test('one remaining fixture uses a score overview and battle detail without a second-match matrix',()=>{
 const summary=calculateTeamSummary(input,'a'),html=renderFinalFixtures(summary,division);
 assert.match(html,/fixture-overview/);assert.doesNotMatch(html,/fixture-matrix/);
 assert.match(html,/最終バトル得失/);assert.match(html,/&lt;A&gt;/);assert.doesNotMatch(html,/<A>/);
 assert(html.indexOf('data-fixture-score="1"')<html.indexOf('data-fixture-score="0"'));
 assert.match(html,/1位通過確定/);assert.match(html,/2位以内確定/);
});
test('finished teams and teams without their own remaining fixture still have a rank view',()=>{
 const finished=calculateTeamSummary({...input,matches:[]},'a');
 const html=renderFinalFixtures(finished,division);assert.match(html,/1〜2位/);assert.doesNotMatch(html,/fixture-overview/);
 assert.match(renderFinalFixtures(calculateTeamSummary(input,'c'),division),/自チームの残り試合はありません/);
 assert.equal(renderFinalFixtures({...finished,finalFixtures:null},division),'');
});
