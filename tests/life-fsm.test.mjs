import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWalkPath, createLifeFsm, M1_DESKS, LIFE_SLOTS, deskHome } from '../src/life-fsm.js';
import { NEXT_ROSTER } from '../src/constants.js';

test('M1_DESKS covers all 10 NEXT agents inside 12.4m x 8.8m slab', () => {
  for (const a of NEXT_ROSTER) {
    assert.ok(M1_DESKS[a.agent_id], `missing desk for ${a.agent_id}`);
    const [hx, hz] = deskHome(a.agent_id);
    assert.ok(Math.abs(hx) < 6.0 && Math.abs(hz) < 4.2, `${a.agent_id} home out of room slab`);
  }
  for (const [k, s] of Object.entries(LIFE_SLOTS)) {
    const [x, z] = s.pos;
    assert.ok(Math.abs(x) < 6.0 && Math.abs(z) < 4.25, `slot ${k} out of room slab`);
  }
});

test('createLifeFsm avoids slot collisions and never repeats immediately', () => {
  let seed = 1;
  const rng = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const fsm = createLifeFsm(['U', 'Vit', 'Bup', 'Lumi'], { minHoldSec: 5, maxHoldSec: 5, rng });
  const a1 = fsm.assignIdle('U', 'pantry_a');
  const a2 = fsm.assignIdle('Vit', 'pantry_a'); // conflict must pick another slot!
  assert.equal(a1, 'pantry_a');
  assert.notEqual(a2, 'pantry_a');
  assert.ok(a2 && LIFE_SLOTS[a2]);
  const swaps = fsm.step(6, ['U', 'Vit']);
  assert.equal(swaps.length, 2);
  assert.notEqual(fsm.getSlot('U').key, a1, 'U must not repeat immediately');
  assert.notEqual(fsm.getSlot('Vit').key, a2, 'Vit must not repeat immediately');
  assert.notEqual(fsm.getSlot('U').key, fsm.getSlot('Vit').key, 'no duplicate slot');
  fsm.step(1, ['U']); // Vit returns to working
  assert.equal(fsm.getSlot('Vit'), null);
});

test('buildWalkPath returns routed aisle waypoints ending at destination', () => {
  const path = buildWalkPath(-5.1, -3.1, 4.8, 4.0);
  assert.ok(path.length >= 2, 'long cross-office route should use aisle waypoints');
  assert.deepEqual(path[path.length - 1], [4.8, 4.0]);
  const shortP = buildWalkPath(0, 0, 0.5, 0.4);
  assert.deepEqual(shortP, [[0.5, 0.4]]);
});
