import {test} from 'node:test';
import assert from 'node:assert/strict';
import {changeKey,slotFor,bindable,showKey,defaultKeys,normalizeKeys,KeyboardSetup,leftHandKeys,movementKeys} from '../src/bindings.js';

test('movement and combat keys stay one-to-one when actions swap or an unused key is assigned',()=>{
  const keys=defaultKeys();
  assert.match(changeKey(keys,'Space','KeyF'),/Heavy strike moved to Space/);
  assert.equal(showKey(keys,'Space'),'F');
  assert.equal(slotFor(keys,'Space'),'KeyF');
  assert.equal(slotFor(keys,'KeyF'),'Space');
  assert(changeKey(keys,'Space','KeyU'));
  assert.equal(slotFor(keys,'KeyF'),undefined);
  assert.equal(slotFor(keys,'KeyU'),'Space');
  assert.deepEqual(normalizeKeys(keys),keys);
  assert.equal(new Set(Object.values(keys)).size,Object.keys(keys).length);
});
test('menu controls stay available, Shift works on both sides, and corrupt assignments fall back to defaults',()=>{
  const keys=defaultKeys();
  for(const name of ['Escape','KeyP','KeyI','KeyB','KeyM','KeyH','F5','AltLeft','ControlRight','Enter','toString','<kbd>','__proto__',null]){
    assert(!bindable(name));assert.equal(changeKey(keys,'KeyW',name),null);
  }
  assert.equal(slotFor(keys,'ShiftRight'),'ShiftLeft');
  assert(changeKey(keys,'KeyL','ShiftRight'));
  assert.equal(slotFor(keys,'ShiftRight'),'KeyL');
  assert.equal(slotFor(keys,'ShiftLeft'),'KeyL');
  assert.equal(slotFor(keys,'KeyL'),'ShiftLeft');
  for(const src of [null,undefined,{},[],{...keys,KeyF:'KeyL'},{...keys,KeyW:'KeyH'},{...keys,KeyT:42}]){
    assert.deepEqual(normalizeKeys(src),defaultKeys());
  }
});
test('the alternate preset has distinct actions and a physical arrow cluster for movement',()=>{
  const keys=leftHandKeys();
  assert.deepEqual(normalizeKeys(keys),keys);
  assert.deepEqual(movementKeys(keys),['↑','←','↓','→']);
  assert.equal(slotFor(keys,'Numpad2'),'KeyF');
  assert.equal(slotFor(keys,'NumpadDecimal'),'Space');
  assert.equal(slotFor(keys,'KeyA'),'ArrowLeft');
  for(const [slot,code] of Object.entries(keys)){
    assert.equal(slotFor(keys,code),slot);assert(showKey(keys,slot));
  }
});
test('capture edits a draft, Escape cancels listening and resetting never mutates the saved controls',()=>{
  const stored=leftHandKeys(),panel=new KeyboardSetup(stored);
  panel.click('bind','KeyQ');panel.capture('KeyM');
  assert.equal(panel.pick,'KeyQ');assert.match(panel.message,/reserved/);
  panel.capture('Escape');assert.equal(panel.pick,'');assert.deepEqual(panel.draft,stored);
  panel.click('bind','KeyJ');panel.capture('KeyU');
  assert.equal(panel.draft.KeyJ,'KeyU');assert.equal(stored.KeyJ,'Numpad1');
  panel.click('scheme','standard');assert.deepEqual(panel.draft,defaultKeys());
  assert.deepEqual(stored,leftHandKeys());
});
test('riding takes a spare key when an older custom layout already uses Z',()=>{
  const keys=defaultKeys();
  delete keys.KeyZ;keys.KeyW='KeyZ';keys.KeyS='KeyU';
  const restored=normalizeKeys(keys);
  assert.equal(restored.KeyW,'KeyZ');assert.equal(restored.KeyS,'KeyU');
  assert.equal(restored.KeyZ,'KeyO');
  assert.equal(slotFor(restored,'KeyO'),'KeyZ');
});
