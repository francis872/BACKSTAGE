import assert from 'node:assert/strict';import fs from 'node:fs/promises';
import { browserEvidenceUrl } from './browser-evidence.mjs';
export async function runComparisonRegression({call,evaluate,until,pause,origin,errors,click,assets,snapshots}){
 const checks=[];await call('Page.navigate',{url:origin+'/dashboard?page=portfolio-comparator'});await until("document.body.innerText.includes('3. Resultados')");
 for(const mode of ['Análisis territorial','Criterios configurables']){
  await click(mode);await until("!![...document.querySelectorAll('button')].find(b=>b.textContent==='+ Añadir candidato')");
  await click('+ Añadir candidato');await until("!!document.querySelector('dialog[open]:modal')");assert(await evaluate("document.querySelector('dialog').contains(document.activeElement)"));await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',windowsVirtualKeyCode:27});await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',windowsVirtualKeyCode:27});await until("!document.querySelector('dialog[open]')");
  checks.push('existing_candidate_dialog_accessible_'+mode);
 }
 for(const asset of assets){
  await click('+ Añadir candidato');await until("document.querySelector('#comparison-existing-location')?.options.length===2");
  await evaluate(`(()=>{const e=document.getElementById('comparison-existing-location');e.value=${JSON.stringify(asset.asset_id)};e.dispatchEvent(new Event('change',{bubbles:true}));})()`);await click('Añadir ubicación');
 }
 await evaluate(`(()=>{
  for(const[field,value]of [['name','Cost'],['definition','Synthetic quoted cost'],['unit','test-unit'],['source','Explicit isolated fixture']]){const e=document.querySelector('input[id^="criterion:"][id$="-'+field+'"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,value);e.dispatchEvent(new Event('input',{bubbles:true}));}
  const d=document.querySelector('select[id$="-direction"]');d.value='cost';d.dispatchEvent(new Event('change',{bubbles:true}));
  for(const e of document.querySelectorAll('input[id$="-value"]')){Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,e.id.startsWith('platform:1-')?'1':'2');e.dispatchEvent(new Event('input',{bubbles:true}));}
 })()`);await pause(200);await click('Guardar resultado en BACKSTAGE');await until("document.body.innerText.includes('Comparación guardada en la organización activa.')");
 assert.equal(snapshots.length,1);assert.equal(snapshots[0].result.ranking[0].id,'platform:1');checks.push('legacy_configurable_ranks_both_asset_origins_and_saves');
 await evaluate("[...document.querySelectorAll('details')].find(d=>d.textContent.includes('Cargar comparación #1')).open=true;true");await click('Cargar comparación #1');await until("document.body.innerText.includes('Comparación #1 recuperada.')");checks.push('legacy_saved_comparison_reopens');
 await click('Comparar en mapa');await until("!!document.querySelector('.territorial-comparator')");await click('Análisis territorial');await until("document.body.innerText.includes('3. Resultados')");await click('Criterios configurables');await until("document.body.innerText.includes('Criterios y evidencia')");checks.push('three_modes_share_explorer_and_preserve_legacy_access');
 assert.deepEqual(errors,[]);const report={checked_at:new Date().toISOString(),mode:'built_UI_isolated_API_fixtures_no_live_data',checks,runtime_errors:errors,production_modified:false,deployed:false};const reportUrl=browserEvidenceUrl('comparison-regression.json',new URL('../../docs/stabilization/2026-10-27/evidence/comparison-regression.json',import.meta.url));await fs.mkdir(new URL('.',reportUrl),{recursive:true});await fs.writeFile(reportUrl,JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}
