// How each level looks and where it stands on the island. `isle` is where the shared island sits relative to the
// platform: x, y, z, turn. Only `home` moves when the platform climbs; `fixed` travels with the player.
import * as THREE from 'three';

const DAY = [-.68, .62, .24];
export const PLACES = [
  { sun: DAY, isle: [0, 0, 0], build: ({ world: w }) => ({ home: w.home, casters: w.home.children.filter((m) => m.isMesh).slice(0, 3), unseen: [w.floor] }) },
];
