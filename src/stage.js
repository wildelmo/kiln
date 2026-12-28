// What the current level tells the rest of the game about the ground you stand on.
export const PLAYER_Z = 3.4;
export const STAGE = {
  i: 0,        // level number
  R: 8.2,      // radius of the platform; past it things fall
  ground: 8.2, // radius of solid floor, when it goes on past the platform
  sea: -.6,    // height of the liquid around it, or null for a long drop
  deep: -.6,   // how far below the floor a shot still flies; the ride lowers it so you can shoot what is beneath you
  on: null,    // f(x, z) -> is there floor here, for a platform that is not round (the ride's deck)
  lava: false, // that liquid is molten
  rise: 0,     // how far the platform has climbed; the scenery is lowered by this much, the player never moves
  perch: null, // where long-necked pots stand: f(a) -> [x, y, z]
  hound: (s) => [s * 13.6, 0, -9.2], bull: () => [.5, 0, -15.2], // what the leapers leap from
};
