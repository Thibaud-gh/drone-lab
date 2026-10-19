/* Drone Lab — game levels
   ---------------------------------------------------------
   Each level is a small self-contained challenge. The kid picks
   a level via the vertical tabs on the right of the simulator
   card; sandbox lives at the bottom of that column and unlocks
   every block.

   Schema:
     id        : number for ordered levels, or 'sandbox'
     caption   : one short line for the grown-up to read aloud
     palette   : list of block types the kid is allowed to use
                 on this level (filters the tile palette)
     zones     : array of {kind, x_cm, y_cm, w_cm, h_cm, ...}
                 kinds:
                   'target' — green zone, win by landing inside
                   'wall'   — solid obstacle, must fly STRICTLY ABOVE
                              over_height_cm (the wall's own height)
                   'beam'   — overhead obstacle, must fly STRICTLY BELOW
                              under_height_cm (the beam's own height)
                   'pickup' — marigold square; the drone must land inside
                              once during the flight to "collect" it
     win       : {type, ...} evaluated after the program ends
                 'land_anywhere'    → drone is on the ground
                 'land_in_zone'     → drone landed inside zones[index]
                 'pickup_then_land' → drone landed in zones[pickup] AT
                                      LEAST ONCE, then finished inside
                                      zones[zone]

   Distances in cm under the hood, but kid-facing they are
   unit-multiples (1 unit = 30 cm). So 90 cm = 3 units.
   ========================================================= */

(function () {
  // Sandbox allows multiple landings, so it uses the *_loop flight
  // variants (take_off / land with connectors on both sides). Other
  // levels with a single landing zone use the plain take_off / land.
  const ALL_BLOCKS = [
    'take_off_loop', 'fly_forward', 'fly_up', 'fly_down',
    'turn_left', 'turn_right', 'repeat_n', 'if_else',
    'fly_until', 'wall_ahead', 'gone_units', 'land_loop',
    'led_on', 'led_off',
  ];

  window.LEVELS = [
    {
      id: 1,
      chapter: 1,
      caption: "Land in the green area",
      palette: ['take_off', 'fly_forward', 'land'],
      zones: [
        { kind: 'target', x_cm: 0, y_cm: -150, w_cm: 40, h_cm: 40, color: 'green' },
      ],
      // Ink doodles in the margins — decoration only (see _drawDecor).
      decor: [
        { kind: 'grass',  x_cm: -80, y_cm:  -45, s: 1.2 },
        { kind: 'flower', x_cm:  70, y_cm: -120 },
      ],
      win: { type: 'land_in_zone', zone: 0 },
    },
    {
      id: 2,
      chapter: 1,
      caption: "Land in the green area (you'll need to turn!)",
      palette: ['take_off', 'fly_forward', 'turn_left', 'turn_right', 'land'],
      zones: [
        { kind: 'target', x_cm: 60, y_cm: -150, w_cm: 25, h_cm: 25, color: 'green' },
      ],
      win: { type: 'land_in_zone', zone: 0 },
    },
    {
      // Pickup-and-deliver: land on the marigold package first, then
      // carry it to the green zone. The package sits to the LEFT of the
      // start, the delivery zone sits to the RIGHT — same y as L2.
      id: 3,
      chapter: 1,
      caption: "Pick up the package, then deliver it to the green area",
      // Two landings (pickup + delivery) → uses *_loop flight variants.
      palette: ['take_off_loop', 'fly_forward', 'turn_left', 'turn_right', 'land_loop'],
      zones: [
        { kind: 'pickup', x_cm: -60, y_cm: -150, w_cm: 25, h_cm: 25 },
        { kind: 'target', x_cm:  60, y_cm: -150, w_cm: 25, h_cm: 25, color: 'green' },
      ],
      win: { type: 'pickup_then_land', pickup: 0, zone: 1 },
    },
    {
      // Over a 1-unit wall (top at 30 cm), then under a 2-unit beam
      // (bottom at 60 cm), then land. Strict inequalities — at the
      // obstacle's exact height the drone touches it and crashes.
      // Solution: take_off → up 1 (h=2) → forward 2 (over wall) →
      // down 1 (h=1) → forward 4 (under beam, into zone) → land.
      id: 4,
      chapter: 1,
      caption: "Fly OVER the wall and UNDER the beam, then land",
      palette: ['take_off', 'fly_forward', 'fly_up', 'fly_down', 'land'],
      zones: [
        { kind: 'wall',   x_cm: 0, y_cm: -30, w_cm: 80, h_cm: 12, over_height_cm: 30 },
        { kind: 'beam',   x_cm: 0, y_cm: -90, w_cm: 80, h_cm: 12, under_height_cm: 60 },
        { kind: 'target', x_cm: 0, y_cm: -180, w_cm: 30, h_cm: 30, color: 'green' },
      ],
      decor: [
        { kind: 'pebbles', x_cm: -85, y_cm:  -75, s: 1.2 },
        { kind: 'grass',   x_cm:  85, y_cm: -190, s: 1.1, r: 0.1 },
      ],
      win: { type: 'land_in_zone', zone: 2 },
    },
    {
      // L4: combines turning + going high. Drone starts in the bottom-left
      // corner of the canvas (home_x_frac = 0.2), boxed in by 1-unit walls
      // on the north and east. The target sits diagonally up-and-right,
      // fenced by 2-unit beams. Solution sketch: take_off → up 1 (clear
      // walls) → forward 3 → turn_right → forward 3 → turn_left → down 1
      // (drop under beams) → forward 3 → land.
      id: 5,
      chapter: 1,
      caption: "Escape the walls, sneak under the beams, then land",
      palette: ['take_off', 'fly_forward', 'fly_up', 'fly_down',
                'turn_left', 'turn_right', 'land'],
      home_x_frac: 0.2,
      zones: [
        // Closed square of walls around the starting position — the drone has
        // to climb over to get out. Corners overlap so it reads as one shape.
        { kind: 'wall', x_cm:   0, y_cm: -20, w_cm: 52, h_cm: 12, over_height_cm: 30 },
        { kind: 'wall', x_cm:   0, y_cm:  20, w_cm: 52, h_cm: 12, over_height_cm: 30 },
        { kind: 'wall', x_cm:  20, y_cm:   0, w_cm: 12, h_cm: 52, over_height_cm: 30 },
        { kind: 'wall', x_cm: -20, y_cm:   0, w_cm: 12, h_cm: 52, over_height_cm: 30 },
        // Two sides of a square around the target (south + west) — the kid
        // can either drop under them or fly around via the open north/east.
        { kind: 'beam', x_cm: 150, y_cm: -120, w_cm: 72, h_cm: 12, under_height_cm: 60 },
        { kind: 'beam', x_cm: 120, y_cm: -150, w_cm: 12, h_cm: 72, under_height_cm: 60 },
        // Target — 2 units right and 1 unit closer than before.
        { kind: 'target', x_cm: 150, y_cm: -150, w_cm: 25, h_cm: 25, color: 'green' },
      ],
      win: { type: 'land_in_zone', zone: 6 },
    },
    {
      // L6 — open-ended "many paths" puzzle, before the loop levels.
      // Drone starts bottom-left. The green landing area is directly
      // ahead (north). Two packages: one bottom-right, one top-right.
      // A short 2-unit-high wall sits 1/3 of the way between the start
      // and the bottom-right package, blocking the naive straight-east
      // route. The kid can fly OVER it (up 2), go AROUND its short
      // ends, or skip it entirely by grabbing the top-right package
      // first and dropping down to the bottom one. No single intended
      // solution — the point is to notice there are several.
      id: 6,
      chapter: 1,
      caption: "Fetch both packages, then land up top — there are lots of ways to get there!",
      // Two pickups + a final landing → *_loop flight variants.
      palette: ['take_off_loop', 'fly_forward', 'fly_up', 'fly_down',
                'turn_left', 'turn_right', 'land_loop'],
      home_x_frac: 0.2,
      zones: [
        { kind: 'pickup', x_cm: 120, y_cm:    0, w_cm: 25, h_cm: 25 },   // bottom-right
        { kind: 'pickup', x_cm: 120, y_cm: -120, w_cm: 25, h_cm: 25 },   // top-right
        // Short wall, height 2 (clear by flying above 60 cm), 1/3 of the
        // way to the bottom-right package, just long enough to block the
        // straight shot but easy to round at either end.
        { kind: 'wall', x_cm: 40, y_cm: 0, w_cm: 12, h_cm: 60, over_height_cm: 60 },
        { kind: 'target', x_cm: 0, y_cm: -120, w_cm: 28, h_cm: 28, color: 'green' },
      ],
      win: { type: 'pickup_then_land', pickup: [0, 1], zone: 3 },
    },
    {
      // L7 — gentle intro to the loop block. Three packages plus the
      // green landing area in a straight line ahead of the drone, one
      // unit apart. Each "hop" is exactly the same dance: take off →
      // forward 1 → land. Four hops in a row is the obvious place for
      // a repeat block — the loop body is just 3 blocks, no turns.
      //
      // Solution: repeat 4 × (take_off, forward 1, land).
      //   With the loop:  4 visible blocks.
      //   Without:       12 blocks (the same trio four times).
      id: 7,
      chapter: 2,
      caption: "Grab every package on the way — same hop, again and again. Can repeat help?",
      // Four landings (3 pickups + delivery) → uses *_loop variants so
      // take_off / land can live inside the repeat body.
      palette: ['take_off_loop', 'fly_forward', 'repeat_n', 'land_loop'],
      zones: [
        { kind: 'pickup', x_cm: 0, y_cm:  -30, w_cm: 25, h_cm: 25 },
        { kind: 'pickup', x_cm: 0, y_cm:  -60, w_cm: 25, h_cm: 25 },
        { kind: 'pickup', x_cm: 0, y_cm:  -90, w_cm: 25, h_cm: 25 },
        { kind: 'target', x_cm: 0, y_cm: -120, w_cm: 25, h_cm: 25, color: 'green' },
      ],
      win: { type: 'pickup_then_land', pickup: [0, 1, 2], zone: 3 },
    },
    {
      // Chapter-2 level inserted at the 2.2 position (id stays unique at 12
      // so existing levels' persistence / solved-state / win indices don't
      // shift; chapter-relative labels come from array order, so sitting
      // between id 7 and id 8 makes this 2.2 and pushes the staircase to
      // 2.3). The over-wall / under-beam idea from L4, now as a LOOP: a
      // straight corridor north with walls and beams alternating every
      // 2 blocks (60 cm). Each wall must be cleared high (fly above 1),
      // each beam low (fly below 2) — and because the height field is
      // integer-only, NO single height clears both, so the drone genuinely
      // has to bob up-and-over / down-and-under the whole way. The bob is
      // the same four moves every pair of obstacles, so it's begging for a
      // repeat.
      //
      //   Obstacles (flight order): wall -30, beam -90, wall -150,
      //     beam -210, wall -270, beam -330 — then the pad at -360.
      //   Solution: take_off → repeat 3 × (up 1, forward 2, down 1,
      //                                     forward 2) → land.
      //     With the loop:  ~7 blocks.   Without: ~14 (the bob ×3).
      //   Trace: takeoff h1; each lap goes up→h2, fwd2 (over the wall at
      //   h2), down→h1, fwd2 (under the beam at h1); altitude always
      //   changes in the clear gap halfway between two obstacles.
      id: 12,
      chapter: 2,
      caption: "Up over the walls, down under the beams — the same wiggle, again and again!",
      palette: ['take_off', 'fly_forward', 'fly_up', 'fly_down', 'repeat_n', 'land'],
      // It's a tall level (12 blocks deep): at the fit zoom the landing pad
      // clips at the top edge. Slide the whole view DOWN (pure pan, applied
      // after the fit so it doesn't re-zoom) — the drone drops toward the
      // bottom edge and the pad comes into frame, at the unchanged zoom.
      home_pan_y_px: 48,
      zones: [
        { kind: 'wall',   x_cm: 0, y_cm:  -30, w_cm: 80, h_cm: 12, over_height_cm: 30 },
        { kind: 'beam',   x_cm: 0, y_cm:  -90, w_cm: 80, h_cm: 12, under_height_cm: 60 },
        { kind: 'wall',   x_cm: 0, y_cm: -150, w_cm: 80, h_cm: 12, over_height_cm: 30 },
        { kind: 'beam',   x_cm: 0, y_cm: -210, w_cm: 80, h_cm: 12, under_height_cm: 60 },
        { kind: 'wall',   x_cm: 0, y_cm: -270, w_cm: 80, h_cm: 12, over_height_cm: 30 },
        { kind: 'beam',   x_cm: 0, y_cm: -330, w_cm: 80, h_cm: 12, under_height_cm: 60 },
        { kind: 'target', x_cm: 0, y_cm: -360, w_cm: 40, h_cm: 40, color: 'green' },
      ],
      decor: [
        { kind: 'grass',  x_cm: -78, y_cm:  -60, s: 1.1 },
        { kind: 'flower', x_cm:  78, y_cm: -240 },
      ],
      win: { type: 'land_in_zone', zone: 6 },
    },
    {
      // L8 — introduces the loop block in earnest. Walls force a
      // staircase path (forward, turn_right, forward, turn_left)
      // repeated 4 times. We deliberately drop fly_up / fly_down from
      // the palette so the kid can't bypass the walls by climbing over
      // them — the only way through is the zig-zag.
      // Solution: take_off → repeat 4 × (forward 1, turn_right,
      //                                   forward 1, turn_left) → land.
      id: 8,
      chapter: 2,
      caption: "Climb the staircase — the same dance, over and over",
      palette: ['take_off', 'fly_forward', 'turn_left', 'turn_right',
                'repeat_n', 'land'],
      // Drone starts bottom-left of the canvas; the corridor climbs NE.
      home_x_frac: 0.2,
      zones: [
        // ───────────── L6 STAIRCASE CORRIDOR ─────────────
        //
        //  Two thin staircase walls (12 cm thick — same as L3/L4) trace
        //  both sides of the path corridor, offset 15 cm from it. The
        //  two staircases meet around the target to seal it (the
        //  corridor entry from the west is the only opening). Adjacent
        //  segments overlap by 6 cm at each corner so the walls read
        //  visually as continuous lines rather than disjoint sticks.
        //
        //  Path:  (0,0) → (0,-30) → (30,-30) → (30,-60) → (60,-60)
        //              → (60,-90) → (90,-90) → (90,-120) → (120,-120)
        //
        //  Each rect is 12cm thick and 42cm long, so the long edges
        //  EXTEND 6cm past the centre of the perpendicular neighbour —
        //  the vertical sides of every H rect line up exactly with the
        //  outer sides of the V rects it joins, producing clean
        //  90° corners at each step.
        //
        //  Two perspective compensations are applied so the SLAB
        //  visual gap from the path is symmetric in both directions
        //  (≈ 20.5 cm on every side):
        //   • Lower walls shifted +11 cm SOUTH (2× the y lift cancels
        //     the lift's pull-up of the slab).
        //   • Lower walls shifted +5.5 cm EAST and upper walls shifted
        //     5.5 cm WEST so the V rects sit at ground-distance 20.5 cm
        //     from their vertical path segment (no lift in x, so the
        //     ground shift IS the visual shift).
        //
        //  ── Lower staircase (SE side of path) ──────────────────────
        { kind: 'wall', group: 'corridor', x_cm:  20.5, y_cm:    11, w_cm: 12, h_cm: 42 },
        { kind: 'wall', group: 'corridor', x_cm:  35.5, y_cm:    -4, w_cm: 42, h_cm: 12 },
        { kind: 'wall', group: 'corridor', x_cm:  50.5, y_cm:   -19, w_cm: 12, h_cm: 42 },
        { kind: 'wall', group: 'corridor', x_cm:  65.5, y_cm:   -34, w_cm: 42, h_cm: 12 },
        { kind: 'wall', group: 'corridor', x_cm:  80.5, y_cm:   -49, w_cm: 12, h_cm: 42 },
        { kind: 'wall', group: 'corridor', x_cm:  95.5, y_cm:   -64, w_cm: 42, h_cm: 12 },
        { kind: 'wall', group: 'corridor', x_cm: 110.5, y_cm:   -79, w_cm: 12, h_cm: 42 },
        { kind: 'wall', group: 'corridor', x_cm: 125.5, y_cm:   -94, w_cm: 42, h_cm: 12 },
        // LV4 bridges the shifted LH3 to the unmoved TR around the
        // target, so it's taller than the other V rects (h=53).
        { kind: 'wall', group: 'corridor', x_cm: 140.5, y_cm: -114.5, w_cm: 12, h_cm: 53 },
        //  ── Upper staircase (NW side of path) ──────────────────────
        { kind: 'wall', group: 'corridor', x_cm: -20.5, y_cm:  -30, w_cm: 12, h_cm: 42 },
        { kind: 'wall', group: 'corridor', x_cm:  -5.5, y_cm:  -45, w_cm: 42, h_cm: 12 },
        { kind: 'wall', group: 'corridor', x_cm:   9.5, y_cm:  -60, w_cm: 12, h_cm: 42 },
        { kind: 'wall', group: 'corridor', x_cm:  24.5, y_cm:  -75, w_cm: 42, h_cm: 12 },
        { kind: 'wall', group: 'corridor', x_cm:  39.5, y_cm:  -90, w_cm: 12, h_cm: 42 },
        { kind: 'wall', group: 'corridor', x_cm:  54.5, y_cm: -105, w_cm: 42, h_cm: 12 },
        { kind: 'wall', group: 'corridor', x_cm:  69.5, y_cm: -120, w_cm: 12, h_cm: 42 },
        { kind: 'wall', group: 'corridor', x_cm:  84.5, y_cm: -135, w_cm: 42, h_cm: 12 },
        //  ── Top of the ring — joins UH4 (ends at x=105) to LV4
        //     (north end at x=135) so the target is sealed on the
        //     north side. Slightly wider than 30 so it overlaps both
        //     neighbours at the corners. ────────────────────────────
        { kind: 'wall', group: 'corridor', x_cm: 120, y_cm: -135, w_cm: 42, h_cm: 12 },
        // Goal.
        { kind: 'target', x_cm: 120, y_cm: -120, w_cm: 30, h_cm: 30, color: 'green' },
      ],
      decor: [
        { kind: 'grass',  x_cm: -60, y_cm: -100, s: 1.2 },
        { kind: 'flower', x_cm: 170, y_cm:  -35 },
      ],
      win: { type: 'land_in_zone', zone: 18 },
    },
    {
      // ───────────── L9 — THE CAPSTONE: three lanes, three loops ─────────────
      // Drone serpentines through a sealed brick maze: UP lane A, DOWN
      // lane B, UP lane C to the landing. Everything is on the 1-block
      // (30 cm) grid; lanes are 4 blocks wide. Solid BARRIERS (no number,
      // can't fly over at any height) wall every lane in, so you can't
      // skip the obstacles. The only opening into the maze is the gap near
      // the TOP of lane A; the B→C crossing is an elevated DOORWAY one block
      // up from the floor (the floor between the lanes is walled).
      //
      //   Lane A (x=0)   — wall (fly OVER) / beam (fly UNDER), 2 blocks
      //                    apart, three times:
      //       repeat 3 × (up 1, forward 2, down 1, forward 2)
      //   Lane B         — 4 wide; 2-block juts alternate from right and
      //                    left, so you weave around them:
      //       repeat 3 × (fwd 2, turnL, fwd 2, turnR, fwd 2, turnR, fwd 2, turnL)
      //   Lane C (x=240) — five packages a block apart, then land:
      //       repeat 5 × (land, take off, forward 2)  then land
      //
      //   Full solve:
      //     take off
      //     repeat 3 × (up 1, fwd 2, down 1, fwd 2)          // lane A
      //     turn right, fwd 3, turn right                     // A → B (top entrance)
      //     repeat 3 × (fwd 2, turnL, fwd 2, turnR, fwd 2, turnR, fwd 2, turnL)  // lane B
      //     turn left, turn left, fwd 2, turn right, fwd 5, turn left   // B → C (up to the doorway, across)
      //     repeat 5 × (land, take off, fwd 2), land          // lane C (enters on package 1)
      // Hidden for now — this capstone is fully built and solvable, but it's
      // too long for a Saturday session. Kept in the roster (so we can flip
      // it back on by deleting `hidden` and giving it a number) but excluded
      // from the level tabs and the boot-restore. A non-numeric id keeps it
      // out of the contiguous 1..N sequence. Nothing else references it.
      id: 'capstone',
      chapter: 3,
      hidden: true,
      caption: "The big one — three lanes, three loops! Climb, weave down, then collect it all.",
      palette: ['take_off_loop', 'fly_forward', 'fly_up', 'fly_down',
                'turn_left', 'turn_right', 'repeat_n', 'land_loop'],
      home_x_frac: 0.18,   // bottom-left; the maze sprawls up and to the right
      zoom_multiplier: 1.0, // it's big — fit it, don't zoom in
      min_zoom: 0.28,       // allow the whole tall maze to shrink onto the canvas
      zones: [
        // ── Lane A (x=0): wall / beam, 2 blocks apart, ×3. Width 100 (not
        //   the full 120) leaves a small visible gap to the side barriers —
        //   still far too narrow for the drone to slip past. ──
        { kind: 'wall', x_cm: 0, y_cm:  -30, w_cm: 100, h_cm: 12, over_height_cm: 30 },
        { kind: 'beam', x_cm: 0, y_cm:  -90, w_cm: 100, h_cm: 12, under_height_cm: 60 },
        { kind: 'wall', x_cm: 0, y_cm: -150, w_cm: 100, h_cm: 12, over_height_cm: 30 },
        { kind: 'beam', x_cm: 0, y_cm: -210, w_cm: 100, h_cm: 12, under_height_cm: 60 },
        { kind: 'wall', x_cm: 0, y_cm: -270, w_cm: 100, h_cm: 12, over_height_cm: 30 },
        { kind: 'beam', x_cm: 0, y_cm: -330, w_cm: 100, h_cm: 12, under_height_cm: 60 },
        // ── Maze barriers (group 'maze'): solid, unflyable, no number ──
        //   Left wall of lane A (up to the top cap) + divider A|B
        //   (gap near the TOP = entrance hole into lane B).
        { kind: 'barrier', group: 'maze', x_cm: -60, y_cm: -195, w_cm: 12, h_cm: 390 }, //  0..-390
        { kind: 'barrier', group: 'maze', x_cm:  60, y_cm: -165, w_cm: 12, h_cm: 330 }, //  0..-330 (gap -330..-390)
        //   Divider B|C: solid above a 2-block DOORWAY (gap -30..-90), the
        //   crossing into lane C one block UP from the floor. A short bottom
        //   stub plus a floor under lane C (the "bit on the side") seal the
        //   bottom into one continuous wall, so the only way across is the
        //   elevated doorway.
        { kind: 'barrier', group: 'maze', x_cm: 180, y_cm: -240, w_cm: 12,  h_cm: 300 }, // upper: -90..-390
        { kind: 'barrier', group: 'maze', x_cm: 180, y_cm:  -15, w_cm: 12,  h_cm:  30 }, // bottom stub: 0..-30
        { kind: 'barrier', group: 'maze', x_cm: 240, y_cm:    0, w_cm: 120, h_cm:  12 }, // floor under lane C: x180..300
        //   Top cap (spans the WHOLE maze incl. lane A) + right wall seal it.
        { kind: 'barrier', group: 'maze', x_cm: 120, y_cm: -390, w_cm: 372, h_cm: 12 }, // x -66..306
        { kind: 'barrier', group: 'maze', x_cm: 300, y_cm: -195, w_cm: 12,  h_cm: 390 }, //  0..-390
        //   Lane B weave juts — alternate RIGHT (open left) and LEFT
        //   (open right), 2 blocks wide, forcing the slalom. The lowest is at
        //   -90; below that is the doorway, so no jut sits under the crossing.
        { kind: 'barrier', group: 'maze', x_cm: 150, y_cm: -330, w_cm: 60, h_cm: 12 }, // right-jut
        { kind: 'barrier', group: 'maze', x_cm:  90, y_cm: -270, w_cm: 60, h_cm: 12 }, // left-jut
        { kind: 'barrier', group: 'maze', x_cm: 150, y_cm: -210, w_cm: 60, h_cm: 12 },
        { kind: 'barrier', group: 'maze', x_cm:  90, y_cm: -150, w_cm: 60, h_cm: 12 },
        { kind: 'barrier', group: 'maze', x_cm: 150, y_cm:  -90, w_cm: 60, h_cm: 12 },
        // ── Lane C (x=240): five packages a block apart, then the pad ──
        { kind: 'pickup', x_cm: 240, y_cm:  -60, w_cm: 25, h_cm: 25 },
        { kind: 'pickup', x_cm: 240, y_cm: -120, w_cm: 25, h_cm: 25 },
        { kind: 'pickup', x_cm: 240, y_cm: -180, w_cm: 25, h_cm: 25 },
        { kind: 'pickup', x_cm: 240, y_cm: -240, w_cm: 25, h_cm: 25 },
        { kind: 'pickup', x_cm: 240, y_cm: -300, w_cm: 25, h_cm: 25 },
        { kind: 'target', x_cm: 240, y_cm: -360, w_cm: 28, h_cm: 28, color: 'green' },
      ],
      win: { type: 'pickup_then_land', pickup: [18, 19, 20, 21, 22], zone: 23 },
    },
    {
      // First "fly until" level: a wall straight ahead (9 units out) with
      // the landing area on the grid line the drone stops on (8 units).
      // The wall sits a full cell past the stop so its brick face never
      // crowds the green. It's a solid BARRIER (no height number) — the
      // palette has no fly_up/fly_down here, so a height would be
      // meaningless, and a crash gets the honest "too tall to fly over"
      // message instead of advice the kid can't follow. Only wall_ahead.
      id: 9,
      chapter: 3,
      caption: "Fly until you reach the wall, then land!",
      palette: ['take_off', 'fly_until', 'wall_ahead', 'land'],
      zones: [
        { kind: 'barrier', x_cm: 0, y_cm: -270, w_cm: 90, h_cm: 12 },
        { kind: 'target',  x_cm: 0, y_cm: -240, w_cm: 60, h_cm: 30, color: 'green' },
      ],
      win: { type: 'land_in_zone', zone: 1 },
    },
    {
      // Adds the "gone N units" condition. Reach the wall, turn, then fly
      // a set distance to the landing area sitting 4 units to the RIGHT
      // of the wall. Solution: take off → fly until wall ahead →
      // turn right → fly until gone 4 units → land.
      id: 10,
      chapter: 3,
      caption: "Reach the wall, then turn and travel to land beside it!",
      palette: ['take_off', 'fly_until', 'wall_ahead', 'gone_units',
                'turn_left', 'turn_right', 'land'],
      home_x_frac: 0.2,   // start bottom-left — climb then head right
      zones: [
        // Solid barrier a full cell past the 8-unit stop line, like L9 —
        // no height number (no fly_up/fly_down in this palette either),
        // and the brick face stays clear of the path (same grid-stop).
        { kind: 'barrier', x_cm:   0, y_cm: -270, w_cm: 90, h_cm: 12 },
        { kind: 'target',  x_cm: 120, y_cm: -240, w_cm: 50, h_cm: 50, color: 'green' },
      ],
      win: { type: 'land_in_zone', zone: 1 },
    },
    {
      // ───────── L11 — THE SPIRAL: "fly until wall" meets the loop ─────────
      // The same four-block dance, again and again, winds the drone inward:
      //
      //     fly until wall   → a wall stops it (and a package is waiting)
      //     land             → grab the package
      //     take off
      //     turn right       → face the next, shorter arm
      //
      // Each arm is a little shorter than the last, so the path coils into
      // the centre, where the landing pad sits. Because every leg ends at a
      // wall, the *same* loop body works for every arm — the walls decide how
      // far each "fly until wall" travels, so the kid never types a distance.
      //
      //   Legs (the drone starts facing N, turns right each lap). The right
      //   side drops the whole way back to the start row, then the path coils
      //   inward for two more laps before the centre pad:
      //     N 6 → E 6 → S 6 → W 4 → N 4 → E 2 → (final) S 2 to the pad.
      //   Six packages on the way in, pad in the middle. Walls are solid
      //   BARRIERS (no number), each centred on the grid line one cell past
      //   its stop, so they sit squarely on the grid; the drone stops on the
      //   package's whole-unit line just in front. The CENTRE PAD has no wall
      //   beyond it, so the last stop can't be "fly until wall" — the kid has
      //   to count it out with "fly until gone 2". Geometry verified end-to-
      //   end: each leg stops on its grid line, no crashes, all six collected,
      //   lands dead-centre on the pad.
      //
      //   Full solve:
      //     take off
      //     repeat 6 × (fly until wall, land, take off, turn right)
      //     fly until gone 2          // no wall past the pad — count instead
      //     land
      id: 11,
      chapter: 3,
      caption: "Spiral in for all six — fly until the wall, grab, turn and repeat!",
      palette: ['take_off_loop', 'fly_until', 'wall_ahead', 'gone_units',
                'turn_right', 'repeat_n', 'land_loop'],
      home_x_frac: 0.2,    // start bottom-left; the spiral winds up and right
      home_y_inset_px: 115, // lift home — leg 3 & 4 walls sit a cell below the start row
      zones: [
        // Six packages at the stops, collected on the way in…
        { kind: 'pickup', x_cm:   0, y_cm: -180, w_cm: 25, h_cm: 25 }, // 0  end of leg 1 (N, up the left)
        { kind: 'pickup', x_cm: 180, y_cm: -180, w_cm: 25, h_cm: 25 }, // 1  end of leg 2 (E, across the top)
        { kind: 'pickup', x_cm: 180, y_cm:    0, w_cm: 25, h_cm: 25 }, // 2  end of leg 3 (S, full drop to start row)
        { kind: 'pickup', x_cm:  60, y_cm:    0, w_cm: 25, h_cm: 25 }, // 3  end of leg 4 (W, back near the start)
        { kind: 'pickup', x_cm:  60, y_cm: -120, w_cm: 25, h_cm: 25 }, // 4  end of leg 5 (N, inner lap)
        { kind: 'pickup', x_cm: 120, y_cm: -120, w_cm: 25, h_cm: 25 }, // 5  end of leg 6 (E, inner lap)
        // …and the landing pad in the middle.
        { kind: 'target', x_cm: 120, y_cm:  -60, w_cm: 40, h_cm: 40, color: 'green' }, // 6  end of leg 7 (S)
        // One solid wall a cell past each stop, centred on the grid line.
        { kind: 'barrier', x_cm:   0, y_cm: -210, w_cm: 60, h_cm: 12 }, // stops leg 1 (flying N)
        { kind: 'barrier', x_cm: 210, y_cm: -180, w_cm: 12, h_cm: 60 }, // stops leg 2 (flying E)
        { kind: 'barrier', x_cm: 180, y_cm:   30, w_cm: 60, h_cm: 12 }, // stops leg 3 (flying S, a cell below the start row)
        { kind: 'barrier', x_cm:  30, y_cm:    0, w_cm: 12, h_cm: 60 }, // stops leg 4 (flying W)
        { kind: 'barrier', x_cm:  60, y_cm: -150, w_cm: 60, h_cm: 12 }, // stops leg 5 (flying N)
        { kind: 'barrier', x_cm: 150, y_cm: -120, w_cm: 12, h_cm: 60 }, // stops leg 6 (flying E)
        // NB: no wall below the pad — the final leg has nothing to bump into,
        // so the last stop must be "fly until gone 2" (count the distance).
      ],
      decor: [
        { kind: 'grass',   x_cm: -45, y_cm: -195, s: 1.2 },
        { kind: 'flower',  x_cm: -50, y_cm:  -90 },
        { kind: 'pebbles', x_cm:  30, y_cm: -245 },
      ],
      win: { type: 'pickup_then_land', pickup: [0, 1, 2, 3, 4, 5], zone: 6 },
    },
    {
      // ───────── CHAPTER 4 — DECISIONS. L4.1: the if/else debut. ─────────
      // Two doors, EXACTLY ONE open per run. One door straight ahead
      // (north) with a pad behind it; one door to the right (east) with its
      // own pad. The drone flies up to one block short of the north door
      // and looks:
      //   • north door OPEN  → fly straight through it to the north pad.
      //   • north door CLOSED (sensed as a wall) → turn right and fly
      //     through the east door (guaranteed open) to the east pad.
      //
      // The run harness flies the SAME program against BOTH door states and
      // only counts it solved if BOTH reach a pad (see app.js door_takes +
      // run loop). So a fixed route can't win: "always straight" crashes the
      // shut north door; "always turn right" crashes the shut east door.
      // Only reading the door — an if/else — works either way. Order the
      // takes so the common "always straight" cheat ends on its crash.
      //
      //   Solve: take off → forward 2 → if wall ahead { turn right,
      //          forward 2 } else { forward 2 } → land.
      id: 13,
      chapter: 4,
      caption: "One door is open, one is shut — but which? Make the drone look, then choose!",
      palette: ['take_off', 'fly_forward', 'turn_right', 'if_else', 'wall_ahead', 'land'],
      home_x_frac: 0.34,   // start left of centre — the east route runs rightward
      zones: [
        // Doors: closed = solid + sensed as a wall; open = passable + invisible.
        // The two walls run out to the grid lines and meet at the top-right
        // corner (+30, -90): the north wall's right end joins the east wall's top.
        { kind: 'door', doorId: 'north', x_cm:  0, y_cm: -90, w_cm: 60, h_cm: 14 }, // straight ahead (x: -30..+30)
        { kind: 'door', doorId: 'east',  x_cm: 30, y_cm: -60, w_cm: 14, h_cm: 60 }, // to the right (y: -30..-90)
        // A pad behind each door (land on EITHER — whichever is reachable).
        { kind: 'target', x_cm:  0, y_cm: -120, w_cm: 36, h_cm: 36, color: 'green' }, // behind north
        { kind: 'target', x_cm: 60, y_cm:  -60, w_cm: 36, h_cm: 36, color: 'green' }, // behind east
      ],
      decor: [
        { kind: 'flower',  x_cm: -55, y_cm:  -90 },
        { kind: 'pebbles', x_cm: -50, y_cm:  -20, s: 1.1 },
      ],
      // Exactly one door open per take; both takes must succeed.
      door_takes: [
        { open: ['north'] },   // straight works; turning right hits the shut east door
        { open: ['east'] },    // straight hits the shut north door; turning right works
      ],
      win: { type: 'land_on_any_target' },
    },
    {
      id: 'sandbox',
      caption: "Sandbox — fly anywhere!",
      palette: ALL_BLOCKS,
      zones: [],
      decor: [
        { kind: 'grass',   x_cm: -90, y_cm:  -30, s: 1.2 },
        { kind: 'flower',  x_cm:  80, y_cm: -150 },
        { kind: 'pebbles', x_cm: -40, y_cm: -250, s: 1.1 },
      ],
      win: { type: 'land_anywhere' },
      // No zones to fit — start the canvas zoomed out enough to see ~8
      // units of forward distance, so a long flight stays on screen.
      view_units: 8,
    },
  ];
})();
