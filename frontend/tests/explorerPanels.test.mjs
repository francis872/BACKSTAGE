import test from 'node:test';import assert from 'node:assert/strict';
import{initialPanelState,panelReducer,EXPLORER_TOOLS}from'../src/lib/explorerPanels.mjs';
test('contextual tools are mutually exclusive and minimizing retains the mounted draft owner',()=>{
  let state=panelReducer(initialPanelState(),{type:'open',id:'portfolio-comparator'});
  state=panelReducer(state,{type:'changed',id:'portfolio-comparator'});
  state=panelReducer(state,{type:'open',id:'layers'});
  assert.equal(state.activeId,'layers');assert(state.retainedIds.includes('portfolio-comparator'));assert(state.changedIds.includes('portfolio-comparator'));assert.deepEqual(state.minimizedIds,['portfolio-comparator']);
  state=panelReducer(state,{type:'minimize',id:'layers'});assert.equal(state.activeId,null);assert(state.retainedIds.includes('layers'));
  state=panelReducer(state,{type:'open',id:'portfolio-comparator'});assert.equal(state.activeId,'portfolio-comparator');assert.deepEqual(state.minimizedIds,['layers']);assert(state.changedIds.includes('portfolio-comparator'));
});
test('confirmed close discards only the specified panel and never a neighboring draft',()=>{
  let state=panelReducer(initialPanelState(),{type:'open',id:'portfolio-projects'});state=panelReducer(state,{type:'changed',id:'portfolio-projects'});state=panelReducer(state,{type:'open',id:'selection'});
  state=panelReducer(state,{type:'close',id:'selection'});assert.equal(state.activeId,null);assert(state.retainedIds.includes('portfolio-projects'));assert(state.changedIds.includes('portfolio-projects'));
  state=panelReducer(state,{type:'close',id:'portfolio-projects'});assert.deepEqual(state,initialPanelState());
});
test('panel registry reuses route tools and permits GIO preparation without another primary destination',()=>{
  assert.equal(new Set(EXPLORER_TOOLS.map(tool=>tool.id)).size,EXPLORER_TOOLS.length);assert(EXPLORER_TOOLS.some(tool=>tool.id==='gio'&&!tool.page));
  const state=initialPanelState();assert.strictEqual(panelReducer(state,{type:'open',id:'../unsafe'}),state);assert.strictEqual(panelReducer(state,{type:'changed',id:'never-opened'}),state);
});
