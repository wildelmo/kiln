// The run: five places, each with its own waves, rule and boss. Waves are [kind, second, angle, options].
// options: glaze 1 solid blue, bullets glance off until the boomerang, a blast or a close blunderbuss cracks it
//          powder 1 blows up when it breaks and takes its neighbours along
import { STAGE } from './stage.js';
const G1 = { glaze: 1 }, PW = { powder: 1 }, S = { size: .62 };
export const LEVELS = [
  { id: 'harbour', name: 'THE HARBOUR', track: 'harbour', waves: [
    { name: 'GREENWARE', tip: 'Shoot whatever glows before it bites', list: [['crab', 0, -.2], ['crab', 1.4, .4], ['crab', 3.6, -.7], ['crab', 5, .1], ['crab', 5.6, .8], ['crab', 6.4, -.4], ['hound', 9, -1], ['crab', 11, .5], ['crab', 11.5, -.6], ['crab', 12, 0]] },
    { name: 'BISQUE', tip: 'Red pots explode. Use that', list: [['crab', 0, -.35], ['crab', .3, .1, PW], ['crab', .6, .5], ['hound', 3, 1], ['hound', 6, -1], ['crab', 8, -.7], ['crab', 8.3, -.4, PW], ['crab', 8.6, -.1], ['crab', 10, .7], ['hound', 13, 1], ['crab', 14, .2, PW], ['hound', 15, -1], ['crab', 17, .4], ['crab', 17.3, 0]] },
    { skeet: 10, name: 'PLATES!', tip: 'Smash all ten for an extra life' },
    { name: 'CELADON', tip: 'Solid blue stops bullets. Throw your boomerang', list: [['crab', 0, 0, G1], ['heron', 2, -.5], ['crab', 4, .5], ['heron', 6, .55], ['hound', 9, 1], ['crab', 11, -.6, G1], ['crab', 11.6, 0, PW], ['heron', 14, .05], ['hound', 15, -1, G1], ['heron', 19, -.8], ['heron', 20, .8], ['crab', 22, .2, PW], ['crab', 22.4, -.1], ['hound', 24, 1]] },
    { name: 'COBALT', tip: 'Blunderbuss earned. Switch guns with A or X', gun: 1, list: [['bull', 0, 0], ['crab', 6, -.8], ['crab', 6.5, .8, PW], ['heron', 9, .7], ['hound', 12, 1, G1], ['bull', 15, 0], ['hound', 19, -1], ['crab', 20, .4, G1], ['heron', 23, -.4], ['hound', 25, 1], ['bull', 29, 0, G1], ['crab', 32, -.5], ['crab', 32.6, .5, PW]] },
    { name: 'THE FIRING', tip: 'Break the glowing fist. Then the mouth', boss: 1, list: [['giant', 0, 0]] },
  ] },
  { id: 'racks', name: 'THE DRYING RACKS', track: 'racks', skin: 3, onWave: (g, i) => { STAGE.stop = i; if (i) g.wt = -4.4; }, waves: [
    { name: 'GOING UP', tip: 'Look up. Look down. The lift goes on when they are gone', list: [['swift', 0, -.3], ['crab', 1, .3], ['swift', 2.5, .4], ['heron', 5, -.5, S], ['crab', 6, -.4], ['hound', 8, 1], ['swift', 10, 0], ['swift', 10.8, -.6], ['heron', 13, .65, S], ['hound', 15, -1], ['crab', 17, 0, PW], ['crab', 17.4, .4]] },
    { name: 'SECOND SHELF', tip: 'Pull the wings off or wait for the dive', list: [['swift', 0, -.5], ['swift', .8, .5], ['hound', 4, -1, G1], ['heron', 7, .3, S], ['swift', 9, 0], ['heron', 11, -.75, S], ['crab', 14, .5, PW], ['crab', 14.4, .1], ['hound', 16, 1], ['swift', 19, .7], ['swift', 19.6, -.7], ['hound', 23, -1], ['crab', 25, 0, G1], ['swift', 27, .2]] },
    { skeet: 12, name: 'PLATES!', tip: 'Smash all twelve for an extra life' },
    { name: 'TOP SHELF', tip: 'Heavy ones live up here', list: [['bull', 0, 0], ['swift', 5, .5], ['swift', 5.6, -.5], ['heron', 8, .55, S], ['hound', 11, 1], ['hound', 11.7, -1], ['heron', 15, -.35, S], ['bull', 17, 0, G1], ['swift', 21, 0], ['swift', 21.4, .6], ['crab', 24, -.2, PW], ['crab', 24.3, .1], ['crab', 24.6, .4]] },
    { name: 'THE TOTEM', tip: 'Knock out the pot that glows', boss: 1, list: [['totem', 0, 0, { skin: 0 }]] },
  ] },
  { id: 'glaze', name: 'THE GLAZE WORKS', track: 'glaze', waves: [
    { name: 'DIP', tip: 'Break them on the rope, before they are glazed', list: [['crab', 0, 0, { dip: 'red' }], ['crab', 1, -.3], ['crab', 1.6, .4], ['hound', 4, -1, { dip: 'blue' }], ['crab', 7, 0, { dip: 'red' }], ['hound', 9, 1], ['crab', 12, 0, { dip: 'green' }], ['crab', 12.8, 0, { dip: 'blue' }], ['hound', 16, 1, { dip: 'red' }], ['crab', 18, .2], ['crab', 18.5, -.5], ['hound', 21, 0, { dip: 'green' }]] },
    { name: 'DRIP', tip: 'Blue is armour. Red explodes. Green is quick', list: [['hound', 0, 0, { dip: 'green' }], ['crab', 1, 0, { dip: 'blue' }], ['crab', 1.8, 0, { dip: 'red' }], ['heron', 6, 0, { dip: 'green' }], ['swift', 8, -.4], ['swift', 9, .4], ['hound', 11, -1, { dip: 'blue' }], ['hound', 12, 1, { dip: 'red' }], ['crab', 16, .1], ['crab', 16.4, -.3], ['heron', 19, 0, { dip: 'red' }], ['crab', 21, 0, { dip: 'green' }], ['swift', 24, 0]] },
    { skeet: 14, name: 'PLATES!', tip: 'Smash all fourteen for an extra life' },
    { name: 'DROWN', tip: 'Three cranes at once. Pick one', list: [['bull', 0, 0, { dip: 'blue' }], ['crab', .8, 0, { dip: 'red' }], ['crab', 1.4, 0, { dip: 'green' }], ['hound', 9, 1], ['swift', 11, .5], ['hound', 13, 0, { dip: 'green' }], ['heron', 15, 0, { dip: 'blue' }], ['bull', 19, 0, { dip: 'red' }], ['crab', 21, -.4], ['crab', 21.4, .4], ['hound', 25, 0, { dip: 'blue' }], ['swift', 28, 0], ['swift', 28.6, -.6]] },
    { name: 'BIG BLUE', tip: 'Crack the blue. Do not let it back in the vat', boss: 1, list: [['bull', 0, 0, { dip: 'blue', brain: 'dipbull', boss: 1, size: 1.75, hp: 3.2 }]] },
  ] },
  { id: 'kiln', name: 'INSIDE THE KILN', track: 'kiln', skin: 4, rekindle: true, waves: [
    { name: 'REFIRED', tip: 'Broken pots come back. Shoot the ember they leave', list: [['crab', 0, -.3], ['crab', 1.5, .4], ['crab', 5, 0], ['hound', 7, 1], ['crab', 10, -.7], ['swift', 11, .3], ['hound', 13, -1], ['crab', 16, .5, PW], ['crab', 16.4, .15], ['hound', 19, 1], ['crab', 21, -.2]] },
    { name: 'SOAK', tip: 'Finish what you break', list: [['heron', 0, -.5], ['hound', 2, 1], ['crab', 4, 0, G1], ['swift', 7, -.5], ['swift', 7.8, .5], ['bull', 10, 0], ['crab', 15, .6, PW], ['heron', 16, .6], ['hound', 19, -1, G1], ['crab', 21, -.5], ['crab', 21.6, .2], ['swift', 24, 0]] },
    { name: 'WHITE HEAT', tip: 'Everything at once', list: [['bull', 0, 0], ['swift', 4, .5], ['swift', 4.6, -.5], ['hound', 7, 1], ['hound', 8, -1], ['heron', 12, .1], ['crab', 14, -.6, PW], ['crab', 14.4, -.3], ['bull', 18, 0, G1], ['hound', 23, 1], ['swift', 25, 0], ['crab', 27, .3, G1], ['crab', 27.6, .7]] },
    { name: 'THE PHOENIX', tip: 'Hit the glowing throat. Stop the swoop', boss: 1, list: [['heron', 0, 0, { brain: 'phoenix', boss: 1, size: 1.9, hp: 7 }]] },
  ] },
  { id: 'terrace', name: "THE GIANT'S TERRACE", track: 'terrace', onWave: () => { STAGE.stop = 0; STAGE.asleep = true; }, wake: () => { STAGE.asleep = false; }, waves: [
    { name: 'DUSK', tip: 'He is only a statue. Probably', list: [['hound', 0, 1], ['hound', .8, -1], ['swift', 3, 0], ['crab', 5, -.4, PW], ['crab', 5.4, 0], ['crab', 5.8, .4], ['bull', 9, 0], ['swift', 13, .6], ['swift', 13.6, -.6], ['hound', 16, -1, G1], ['crab', 19, .5, G1], ['crab', 19.5, .1, PW]] },
    { skeet: 16, name: 'PLATES!', tip: 'Smash all sixteen for an extra life' },
    { name: 'LAST LIGHT', tip: 'Something on the hill just moved', list: [['bull', 0, 0, G1], ['swift', 3, -.4], ['swift', 3.6, .4], ['hound', 7, 1], ['hound', 7.8, -1], ['crab', 11, 0, PW], ['crab', 11.3, .35], ['crab', 11.6, -.35], ['bull', 15, 0], ['swift', 19, 0], ['hound', 21, 1, G1], ['crab', 23, -.5, G1], ['swift', 25, .7], ['swift', 25.5, -.7]] },
    { name: 'THE MAKER', tip: 'Shoot the fire in his chest. Watch the hand', boss: 1, list: [['marble', 0, 0, { skin: 0 }]] },
  ] },
];
