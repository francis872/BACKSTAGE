import test from 'node:test';
import assert from 'node:assert/strict';
import {captureInvitationIntent,clearInvitationIntent} from '../src/lib/invitationIntent.mjs';
function browser(hash){const location={pathname:'/login',search:'?source=invitation',hash};return{location,history:{state:{safe:true},replaceState(state,_title,path){this.state=state;this.lastPath=path;location.hash=path.includes('#')?'#'+path.split('#')[1]:'';}}};}
test('invitation credentials are removed from the URL and survive auth remounts only in page memory',()=>{
  const token='a'.repeat(43),page=browser('#invitation='+token+'&view=compact');
  assert.equal(captureInvitationIntent(page),token);assert.equal(page.history.lastPath,'/login?source=invitation#view=compact');
  assert.equal(captureInvitationIntent(page),token);assert.equal(captureInvitationIntent(browser('')), '');
  clearInvitationIntent(page);assert.equal(captureInvitationIntent(page),'');
});
test('invalid invitation fragments clear prior intent without being persisted or sent to another URL',()=>{
  const page=browser('#invitation='+'a'.repeat(43));captureInvitationIntent(page);page.location.hash='#invitation=invalid';
  assert.equal(captureInvitationIntent(page),'');assert.equal(page.location.hash,'');
});
