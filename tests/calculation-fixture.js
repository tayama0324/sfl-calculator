import {readFile} from 'node:fs/promises';
// Calculation tests need unplayed matches even after the published season ends.
export async function readCalculationFixture(){
 const raw=JSON.parse(await readFile(new URL('../docs/data/default.json',import.meta.url)));
 raw.divisions[0]=JSON.parse(await readFile(new URL('./fixtures/division-s-round9.json',import.meta.url)));
 raw.divisions[1]=JSON.parse(await readFile(new URL('./fixtures/division-f-round9.json',import.meta.url)));
 return raw;
}
