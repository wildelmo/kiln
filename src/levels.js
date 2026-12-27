// The run: five places, each with its own waves, rule and boss. Waves are [kind, second, angle, options].
// options: glaze 1 solid blue, bullets glance off until the boomerang, a blast or a close blunderbuss cracks it
//          powder 1 blows up when it breaks and takes its neighbours along
//          blade 1  violet: its attack is a wall you cannot shoot, only duck or step around
// wave kinds: list (pots arrive on a timetable), skeet (plates), heist (cups steal your three gold pots), shell (the shell game).
// solo 1 stops the wave doubling every second pot.
import { STAGE } from './stage.js';
const G1 = { glaze: 1 }, PW = { powder: 1 }, S = { size: .62 }, BL = { blade: 1 }, SB = { size: .62, blade: 1 }, BOMB = 'Shoot a bomb in the air and it flies back';
export const LEVELS = [
  { id: 'harbour', name: 'THE HARBOUR', track: 'harbour', waves: [
    { name: 'GREENWARE', tip: 'Shoot whatever glows before it bites', solo: 1, list: [['crab', 0, -.2], ['crab', 2.2, .4], ['crab', 4.6, -.7], ['hound', 7.5, -1], ['crab', 10, .5], ['crab', 10.8, -.6], ['hound', 13.5, 1], ['crab', 15, 0], ['crab', 16, .8]] },
    { name: 'THIEVES', tip: 'They want your gold pots. Stop them before the edge', heist: 1, solo: 1, list: [['cup', 0, -.6], ['cup', 2.5, .7], ['cup', 5, 0], ['crab', 6, .4], ['cup', 7.5, -.9], ['cup', 8.5, .9], ['hound', 10, 1], ['cup', 12, .3], ['cup', 13, -.3], ['crab', 14, -.5, PW], ['cup', 15.5, .8], ['cup', 16, -.8]] },
    { skeet: 10, name: 'PLATES!', tip: 'Smash all ten for an extra life' },
    { name: 'NESTING', tip: 'Break one and two smaller ones jump out', solo: 1, list: [['doll', 0, -.3], ['crab', 3, .6, G1], ['doll', 7, .5], ['hound', 11, -1], ['doll', 14, 0], ['crab', 16, -.6, PW]] },
    { name: 'VIOLET', tip: 'You cannot shoot violet. Duck under it or step aside', solo: 1, list: [['heron', 0, -.5, BL], ['crab', 3, .3], ['crab', 3.5, -.2, PW], ['heron', 7, .55, BL], ['hound', 10, 1], ['crab', 12, 0, G1], ['heron', 14, .05, BL], ['hound', 16, -1]] },
    { name: 'COBALT', tip: 'Blunderbuss earned. Switch guns with A or X', gun: 1, solo: 1, list: [['bull', 0, 0], ['crab', 5, -.8], ['crab', 5.5, .8, PW], ['lob', 8, .7], ['hound', 12, 1, G1], ['bull', 16, 0, G1], ['lob', 19, -.6], ['crab', 21, .5, PW], ['crab', 21.4, .2]] },
    { name: 'THE FIRING', tip: 'Break the glowing fist. Then the mouth', boss: 1, list: [['giant', 0, 0]] },
  ] },
  { id: 'racks', name: 'THE DRYING RACKS', track: 'racks', skin: 3, onWave: (g, i) => { STAGE.stop = i; if (i) g.wt = -4.4; }, waves: [
    { name: 'GOING UP', tip: 'Look up. Look down. The lift goes on when they are gone', list: [['swift', 0, -.3], ['crab', 1, .3], ['swift', 2.5, .4], ['heron', 5, -.5, S], ['hound', 8, 1], ['swift', 10, 0], ['heron', 13, .65, SB], ['crab', 15, 0, PW]] },
    { name: "DON'T BLINK", tip: 'The tall jars only move while you look away', solo: 1, list: [['urn', 0, -1], ['urn', .5, 1], ['urn', 4, 0], ['swift', 7, .5], ['urn', 9, -.5], ['urn', 12, .8], ['swift', 14, -.5], ['urn', 16, -.9], ['swift', 18, 0]] },
    { skeet: 12, name: 'PLATES!', tip: 'Smash all twelve for an extra life' },
    { name: 'TOP SHELF', tip: BOMB, solo: 1, list: [['lob', 0, -.6], ['swift', 3, .5], ['lob', 5, .6], ['doll', 8, 0], ['heron', 11, .55, SB], ['bull', 14, 0], ['lob', 18, 0], ['swift', 20, -.4], ['swift', 20.5, .4], ['heron', 22, -.5, SB]] },
    { name: 'THE TOTEM', tip: 'Knock out the pot that glows. Dodge the violet', boss: 1, list: [['totem', 0, 0, { skin: 0 }]] },
  ] },
  { id: 'glaze', name: 'THE GLAZE WORKS', track: 'glaze', waves: [
    { name: 'DIP', tip: 'Break them on the rope, before they are glazed', list: [['crab', 0, 0, { dip: 'red' }], ['crab', 1, -.3], ['hound', 4, -1, { dip: 'blue' }], ['crab', 7, 0, { dip: 'red' }], ['hound', 9, 1], ['crab', 12, 0, { dip: 'green' }], ['crab', 12.8, 0, { dip: 'blue' }], ['hound', 16, 1, { dip: 'red' }]] },
    { shell: 3, name: 'SHELL GAME', tip: 'Watch the ember. Then shoot the cup that hides it' },
    { name: 'DRIP', tip: 'Blue is armour. Red explodes. Green is quick', solo: 1, list: [['hound', 0, 0, { dip: 'green' }], ['crab', 1, 0, { dip: 'blue' }], ['doll', 2, .4], ['heron', 6, 0, { dip: 'green' }], ['swift', 8, -.4], ['lob', 9, -.7], ['hound', 12, 1, { dip: 'red' }], ['doll', 15, -.4], ['heron', 19, 0, { dip: 'red', blade: 1 }], ['crab', 21, 0, { dip: 'green' }]] },
    { name: 'STOP, THIEF', tip: 'Guard the gold pots while the cranes keep dipping', heist: 1, solo: 1, list: [['cup', 0, -.8], ['cup', .8, .8], ['bull', 1, 0, { dip: 'blue' }], ['cup', 4, 0], ['cup', 6, -.4], ['hound', 7, 0, { dip: 'green' }], ['cup', 9, .9], ['cup', 10, -.9], ['crab', 12, 0, { dip: 'red' }], ['cup', 14, .2], ['cup', 15, -.6], ['cup', 17, .6], ['hound', 18, 1], ['cup', 20, 0]] },
    { name: 'BIG BLUE', tip: 'Crack the blue. Do not let it back in the vat', boss: 1, list: [['bull', 0, 0, { dip: 'blue', brain: 'dipbull', boss: 1, size: 1.75, hp: 3.2 }]] },
  ] },
  { id: 'kiln', name: 'INSIDE THE KILN', track: 'kiln', skin: 4, rekindle: true, waves: [
    { name: 'REFIRED', tip: 'Broken pots come back. Shoot the ember they leave', list: [['crab', 0, -.3], ['crab', 1.5, .4], ['hound', 5, 1], ['crab', 8, -.7], ['swift', 9, .3], ['hound', 12, -1], ['crab', 15, .5, PW], ['bull', 18, 0]] },
    { name: 'BOMB TENNIS', tip: BOMB, solo: 1, list: [['lob', 0, -.7], ['lob', 1, .7], ['hound', 4, 1], ['crab', 7, 0, PW], ['lob', 10, 0], ['hound', 13, -1], ['swift', 15, .4], ['lob', 18, -.3], ['crab', 20, .5], ['crab', 20.4, -.5], ['lob', 23, .5]] },
    { juggle: 18, name: 'KEEP IT UP', tip: 'Shoot the gold cup to keep it out of the fire' },
    { name: 'DARK FIRING', tip: 'Jars move when you look away. Violet cannot be shot', solo: 1, list: [['urn', 0, -.9], ['urn', .6, .9], ['heron', 3, .1, BL], ['urn', 7, 0], ['hound', 9, 1], ['heron', 12, -.6, BL], ['urn', 14, .6], ['urn', 15, -.6], ['bull', 18, 0, G1], ['urn', 21, .3]] },
    { name: 'THE PHOENIX', tip: 'Hit the glowing throat. Stop the swoop', boss: 1, list: [['heron', 0, 0, { brain: 'phoenix', boss: 1, size: 1.9, hp: 6 }]] },
  ] },
  { id: 'terrace', name: "THE GIANT'S TERRACE", track: 'terrace', onWave: () => { STAGE.stop = 0; STAGE.asleep = true; }, wake: () => { STAGE.asleep = false; }, waves: [
    { name: 'DUSK', tip: 'He is only a statue. Probably. Guard the gold', heist: 1, solo: 1, list: [['cup', 0, -.7], ['hound', 1, 1], ['cup', 3, .7], ['doll', 5, 0], ['cup', 8, -.2], ['cup', 9, .9], ['swift', 11, 0], ['lob', 13, -.6], ['cup', 16, .4], ['cup', 17, -.9], ['bull', 19, 0], ['cup', 22, 0], ['cup', 23, .8]] },
    { shell: 5, name: 'SHELL GAME', tip: 'Five cups. One ember. Do not blink' },
    { name: 'LAST LIGHT', tip: 'Something on the hill just moved', solo: 1, list: [['urn', 0, -1], ['urn', .5, 1], ['bull', 2, 0, G1], ['heron', 6, .5, BL], ['lob', 9, -.5], ['doll', 12, .3], ['urn', 15, 0], ['swift', 17, .6], ['swift', 17.5, -.6], ['heron', 20, -.5, BL], ['hound', 22, 1, G1], ['lob', 24, .6]] },
    { name: 'THE MAKER', tip: 'Shoot the fire in his chest. Watch the hand', boss: 1, list: [['marble', 0, 0, { skin: 0 }]] },
  ] },
];
