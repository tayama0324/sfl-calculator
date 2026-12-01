import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {migrateData} from '../docs/js/model.js';import {renderPointModeWarning} from '../docs/js/point-mode-warning.js';import {divisionAutoPlan} from '../docs/js/summary-policy.js';
const data=migrateData(JSON.parse(await readFile(new URL('../docs/data/default.json',import.meta.url))));
test('point warning is limited to the final three matches and uses the mode actually calculated',()=>{
 const d=structuredClone(data.divisions[0]);d.baseline.includedMatchIds=d.fixtures.filter(f=>f.round<=9).map(f=>f.id);
 assert.match(renderPointModeWarning(d,'points'),/進出できないチームにも/);
 for(const mode of ['battles','rounds'])assert.equal(renderPointModeWarning(d,mode),'');
 assert.deepEqual(divisionAutoPlan(d),{explorationMode:'points',calculationMethod:'exact',trials:100000});
 d.baseline.includedMatchIds=d.fixtures.filter(f=>f.round<=8).map(f=>f.id);assert.equal(renderPointModeWarning(d,'points'),'');
});
