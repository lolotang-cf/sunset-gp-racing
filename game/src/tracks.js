// The circuits: each one is a closed Catmull-Rom loop of control points, its own
// palette and its own target times. Two circuits that play differently is the
// point: Amber is a fast daylight sweeper, Harbour Night is a tight coastal
// loop over a bridge, through a hairpin and an S — brake early, or the wall
// of the night eats your lap.
export const TRACKS = [
  {
    id: 'amber',
    name: 'AMBER CIRCUIT',
    sub: 'DAYLIGHT  •  FAST SWEEPERS',
    night: false,
    points: [
      [962, 1570],
      [1762, 1538],
      [2322, 1330],
      [2562, 946],
      [2466, 530],
      [2114, 242],
      [1570, 130],
      [1058, 162],
      [578, 258],
      [226, 530],
      [98, 978],
      [258, 1410],
    ],
    palette: {
      grassA: '#5aa844',
      grassB: '#529c3e',
      grassDark: '#478a36',
      asphalt: '#3c414d',
      asphaltEdge: '#2e323d',
      line: '#e8e6da',
      kerbRed: '#e5484d',
      kerbWhite: '#f4f2ea',
      tree: '#2f7d32',
      treeLight: '#43a047',
      tire: '#22242a',
      sand: '#d9c48a',
      water: '#3d7ea6',
      waterLight: '#5aa3cc',
      boost: '#22d3ee',
      boostHot: '#f0abfc',
      panel: 'rgba(12, 16, 24, 0.72)',
      panelEdge: 'rgba(255, 255, 255, 0.16)',
      text: '#f5f2e8',
      muted: '#b9c0c9',
      accent: '#ffd23f',
    },
    /** Target total race times, seconds: beat gold and the verdict is GOLD. */
    par: { gold: 38, silver: 45, bronze: 55 },
    water: [{ x: 1900, y: 640, rx: 135, ry: 88 }],
    bridge: null,
    stand: { x: 1000, y: 1280, w: 560, h: 96 },
  },
  {
    id: 'harbour',
    name: 'HARBOUR NIGHT',
    sub: 'NIGHT  •  BRIDGE + HAIRPIN + S-CURVES',
    night: true,
    points: [
      [880, 1560],
      [1680, 1540],
      [2320, 1360],
      [2560, 1020],
      [2500, 470],
      [2120, 220],
      [1520, 130],
      [940, 170],
      [330, 330],
      [170, 690],
      [430, 960],
      [240, 1210],
      [560, 1480],
    ],
    palette: {
      grassA: '#16281c',
      grassB: '#12241a',
      grassDark: '#0e1f16',
      asphalt: '#262a33',
      asphaltEdge: '#1a1d24',
      line: '#d8d5c2',
      kerbRed: '#c23b40',
      kerbWhite: '#cfcaba',
      tree: '#143d22',
      treeLight: '#1d5a30',
      tire: '#14161c',
      sand: '#8a744a',
      water: '#0d2c48',
      waterLight: '#1b4a6e',
      boost: '#22d3ee',
      boostHot: '#f0abfc',
      panel: 'rgba(8, 12, 22, 0.78)',
      panelEdge: 'rgba(255, 210, 63, 0.22)',
      text: '#f5f2e8',
      muted: '#a8b0bd',
      accent: '#ffd23f',
    },
    par: { gold: 46, silver: 52, bronze: 60 },
    water: [{ x: 2500, y: 900, rx: 250, ry: 520 }],
    /** The ribbon crosses the harbour where x is past this line: deck under it. */
    bridge: { minX: 2320 },
    /** Up the infield, clear of the start straight: the stand never crowds the HUD. */
    stand: { x: 1400, y: 480, w: 560, h: 96 },
  },
];

/** The medal a total race time earns against a track's par times. */
export function medalFor(totalMs, par) {
  if (!totalMs || totalMs <= 0) return null;
  const s = totalMs / 1000;
  if (s <= par.gold) return { medal: 'GOLD', color: '#ffd23f' };
  if (s <= par.silver) return { medal: 'SILVER', color: '#d7dce3' };
  if (s <= par.bronze) return { medal: 'BRONZE', color: '#e09a5f' };
  return { medal: 'NO MEDAL', color: '#b9c0c9' };
}
