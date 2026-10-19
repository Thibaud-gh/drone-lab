// if/else block: condition plugs into the slot, taps fill THEN then ELSE.
// ----------------------------------------------------------------------
// The chapter-4 decision block reskins controls_if as "if [wall] do […]
// else […]". Click-to-insert must: (1) plug a sensor condition (wall_ahead)
// into the if's value slot; (2) drop flight blocks into the THEN body; and
// (3) once THEN has content, re-anchoring on the if block and tapping again
// must fill the ELSE body (the "first empty body" swallow rule) — without
// ever splitting the stack. Rendering-free: drives bf.* against a headless
// workspace, exactly like the other linking suites.

import test from 'node:test';
import assert from 'node:assert/strict';
import { loadFrontend, makeWorkspace, flush, topCount } from './harness.mjs';

function setup() {
  const { BlockFlow, Blockly } = loadFrontend();
  assert.equal(typeof BlockFlow?.create, 'function', 'expected window.BlockFlow.create');
  const ws = makeWorkspace();
  const bf = BlockFlow.create(ws, {});
  ws.addChangeListener((e) => bf.onWorkspaceEvent(e));
  return { Blockly, ws, bf };
}

const bodyTypes = (block, name) => {
  const input = block.inputList.find((i) => i.name === name);
  const out = [];
  for (let b = input.connection.targetBlock(); b; b = b.getNextBlock()) out.push(b.type);
  return out;
};
const ifBlock = (ws) => ws.getAllBlocks(false).find((b) => b.type === 'if_else');

test('wall_ahead plugs into the if condition slot', async () => {
  const { ws, bf } = setup();
  bf.insertBlock('take_off_loop');
  bf.insertBlock('if_else');
  bf.insertBlock('wall_ahead');
  await flush();

  const iff = ifBlock(ws);
  const cond = iff.inputList.find((i) => i.name === 'COND').connection.targetBlock();
  assert.equal(cond?.type, 'wall_ahead', 'wall_ahead should plug into the if condition');
  assert.equal(topCount(ws), 1, 'condition plug must not create a second top block');
});

test('taps fill the THEN body while the if is the anchor', async () => {
  const { ws, bf } = setup();
  bf.insertBlock('take_off_loop');
  bf.insertBlock('if_else');
  bf.insertBlock('wall_ahead');   // anchor returns to the if (parent of a plugged value)
  bf.insertBlock('turn_right');   // → THEN (first empty body)
  bf.insertBlock('fly_forward');  // chains inside THEN
  await flush();

  const iff = ifBlock(ws);
  assert.deepEqual(bodyTypes(iff, 'THEN'), ['turn_right', 'fly_forward']);
  assert.deepEqual(bodyTypes(iff, 'ELSE'), [], 'ELSE stays empty until re-anchored');
  assert.equal(topCount(ws), 1);
});

test('re-anchoring on the if then tapping fills the ELSE body', async () => {
  const { ws, bf } = setup();
  bf.insertBlock('take_off_loop');
  const iff = bf.insertBlock('if_else');
  bf.insertBlock('wall_ahead');
  bf.insertBlock('turn_right');
  bf.insertBlock('fly_forward');  // THEN = [turn_right, fly_forward]
  await flush();

  // The kid taps the if block again (real click → SELECTED → setLastActive);
  // headless we set the anchor directly. THEN is full, so the next tap must
  // fall to the first EMPTY body: ELSE.
  bf.setLastActive(iff);
  bf.insertBlock('fly_forward');  // → ELSE
  bf.insertBlock('land_loop');    // chains inside ELSE
  await flush();

  assert.deepEqual(bodyTypes(iff, 'THEN'), ['turn_right', 'fly_forward'], 'THEN unchanged');
  assert.deepEqual(bodyTypes(iff, 'ELSE'), ['fly_forward', 'land_loop'], 'ELSE filled by re-tap');
  assert.equal(topCount(ws), 1, 'filling both branches keeps ONE tower');
});

test('an empty ELSE is fine — the if still forms one tower', async () => {
  const { ws, bf } = setup();
  bf.insertBlock('take_off_loop');
  bf.insertBlock('if_else');
  bf.insertBlock('wall_ahead');
  bf.insertBlock('fly_forward');  // THEN only; ELSE left empty (plain-if shape)
  await flush();
  const iff = ifBlock(ws);
  assert.deepEqual(bodyTypes(iff, 'THEN'), ['fly_forward']);
  assert.deepEqual(bodyTypes(iff, 'ELSE'), []);
  assert.equal(topCount(ws), 1);
});
