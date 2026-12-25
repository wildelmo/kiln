// The run: five places, each with its own waves, rule and boss. Waves are [kind, second, angle, options].
// options: glaze 1 solid blue, bullets glance off until a shard or a close blunderbuss blast cracks it
//          powder 1 blows up when it breaks and takes its neighbours along
const G1 = { glaze: 1 }, PW = { powder: 1 };
export const LEVELS = [
  { id: 'harbour', name: 'THE HARBOUR', track: 'harbour', waves: [
    { name: 'GREENWARE', tip: 'Shoot whatever glows before it bites', list: [['crab', 0, -.2], ['crab', 1.4, .4], ['crab', 3.6, -.7], ['crab', 5, .1], ['crab', 5.6, .8], ['crab', 6.4, -.4], ['hound', 9, -1], ['crab', 11, .5], ['crab', 11.5, -.6], ['crab', 12, 0]] },
    { name: 'BISQUE', tip: 'Red pots explode. Use that', list: [['crab', 0, -.35], ['crab', .3, .1, PW], ['crab', .6, .5], ['hound', 3, 1], ['hound', 6, -1], ['crab', 8, -.7], ['crab', 8.3, -.4, PW], ['crab', 8.6, -.1], ['crab', 10, .7], ['hound', 13, 1], ['crab', 14, .2, PW], ['hound', 15, -1], ['crab', 17, .4], ['crab', 17.3, 0]] },
    { skeet: 10, name: 'PLATES!', tip: 'Smash all ten for an extra life' },
    { name: 'CELADON', tip: 'Solid blue stops bullets. Throw a shard at it', list: [['crab', 0, 0, G1], ['heron', 2, -.5], ['crab', 4, .5], ['heron', 6, .55], ['hound', 9, 1], ['crab', 11, -.6, G1], ['crab', 11.6, 0, PW], ['heron', 14, .05], ['hound', 15, -1, G1], ['heron', 19, -.8], ['heron', 20, .8], ['crab', 22, .2, PW], ['crab', 22.4, -.1], ['hound', 24, 1]] },
    { name: 'COBALT', tip: 'Blunderbuss earned. Switch guns with A or X', gun: 1, list: [['bull', 0, 0], ['crab', 6, -.8], ['crab', 6.5, .8, PW], ['heron', 9, .7], ['hound', 12, 1, G1], ['bull', 15, 0], ['hound', 19, -1], ['crab', 20, .4, G1], ['heron', 23, -.4], ['hound', 25, 1], ['bull', 29, 0, G1], ['crab', 32, -.5], ['crab', 32.6, .5, PW]] },
    { name: 'THE FIRING', tip: 'Break the glowing fist. Then the mouth', boss: 1, list: [['giant', 0, 0]] },
  ] },
];
