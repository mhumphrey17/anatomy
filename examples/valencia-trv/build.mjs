import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as k from "../../kit/iso-kit.mjs";
import * as G from "../../kit/lathe.mjs";
import * as A from "../../kit/audit.mjs";
import { kitScript } from "../../scripts/inline-kit.mjs";
import { VALVE, HEAD, ESTIMATED as E } from "./model.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const theme = process.argv.includes("--light") ? "light" : "dark";

const WIDTH = 660;
const HEIGHT = 440;

// World layout, millimetres. x along the radiator, y out toward the viewer, z up. Floor top at z = 0.
const FLOOR = { x: -310, y: -130, w: 620, d: 260, r: 6 };
const FLOOR_H = E.floorboardThicknessMm;
const TAP_Y = 17.5;                   // radiator tapping axis (in the front panel plane)
const PIPE_Y = TAP_Y + VALVE.l2;       // pipe axis: l2 = 58 mm from EN0H-2047GE23 (VTL120-15A)
const TRV_X = -180;
const LS_X = 180;
const RAD = { x0: -220, x1: 220, y0: -19, y1: 19, z0: 90, z1: 330 };
const PANEL_T = E.panelThicknessMm;
const FIN_Z0 = 96, FIN_Z1 = 326;
const PIPE_TOP = 56, NUT_Z = [38, 48], OLIVE_Z = [48, 54], BODY_Z0 = 54;
const OUT_Z = 64;                     // valve outlet branch height
const BRANCH_Y0 = 62;                 // branch starts at the body bulge surface (bulge r ~13.4 at z=64)
const ELBOW = { y: TAP_Y, r: 8 };     // elbow ball where the tail turns up into the tapping
const TAIL_RIM = Math.sqrt(ELBOW.r ** 2 - 7.5 ** 2);   // branch rim lands on the ball
const TAIL_NUT_Z = [76, 83], BOSS_Z = [84, 90];
const THREAD_Z = [77, 88];            // M30 x 1.5 thread on the neck, 11 mm = ~7 turns at 1.5 mm pitch
const SEAT_Z = 58;                    // seat line inside the cut-away porthole
const MAX_GAP = E.seatMaxGapMm;
const BULGE_FRONT = PIPE_Y + 13.5;    // front face of the body bulge (porthole plane)

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ss = (a, b, s) => { const t = clamp01((s - a) / (b - a)); return t * t * (3 - 2 * t); };
const dss = (a, b, s) => { const t = clamp01((s - a) / (b - a)); return (6 * t * (1 - t)) / (b - a); };
// TRV body profile, analytic r(s), s from 0 at z = BODY_Z0, length 34 (z 54..88). Neck flares to the M30 thread radius.
const bodyR = (s) => 10 + 2.5 * ss(2, 7, s) + 1.0 * Math.sin(Math.PI * clamp01((s - 7) / 10)) - 3.5 * ss(14, 21, s) + 5.5 * ss(23, 27, s);
const bodyDr = (s) => 2.5 * dss(2, 7, s) + (Math.PI / 10) * Math.cos(Math.PI * clamp01((s - 7) / 10)) - 3.5 * dss(14, 21, s) + 5.5 * dss(23, 27, s);
// Lockshield body profile, s from 0 at z = 54, length 20 (z 54..74).
const lsR = (s) => 10 + 2 * ss(2, 7, s) - 4 * ss(12, 18, s);
const lsDr = (s) => 2 * dss(2, 7, s) - 4 * dss(12, 18, s);

const bodyMeridian = Array.from({ length: 35 }, (_, i) => [i, bodyR(i)]);
const lsMeridian = Array.from({ length: 21 }, (_, i) => [i, lsR(i)]);

const fitPts = [
  ...k.boxCorners(FLOOR, -FLOOR_H, 0),
  ...k.boxCorners({ x: RAD.x0 - 4, y: RAD.y0, w: RAD.x1 - RAD.x0 + 8, d: RAD.y1 - RAD.y0, r: 2 }, RAD.z0, 335),
  [TRV_X, PIPE_Y, 138], [LS_X, PIPE_Y, 100], [215, 60, 10], [0, -130, 22],
];
const P = k.fitProjection(fitPts, WIDTH, HEIGHT, { pad: 26, azimuth: 45, elevation: 30 });

const at = (p) => k.iso(p, P);
const S = (paths, style) => k.solidSvg(paths, style);
const L = (d, style) => k.lineSvg(d, style);
const D = (points, style) => k.dotsSvg(points, style);

const R = A.recorder(P, {});
const put = (name, owner, centre, svg, shapes, bias = 0) => R.put({ name, piece: owner, at: centre, bias, svg, shapes });

const FZ = (x, y) => G.frameAlong([x, y, 0], [0, 0, 1]);

function floor() {
  const skirting = { x: FLOOR.x, y: FLOOR.y, w: FLOOR.w, d: 12, r: 2 };
  const svg = [
    `<path class="iso-halo" d="${k.haloOf(FLOOR, -FLOOR_H, FLOOR_H, P)}"/>`,
    S(k.slabOf(FLOOR, -FLOOR_H, FLOOR_H, P, 8, 1.2), { tone: "lo" }),
    L([-85, -40, 5, 50, 95].map((y) => k.onTop([[FLOOR.x, y], [FLOOR.x + FLOOR.w, y]], 0, P)).join(""), { tone: "faint" }),
    S(k.slabOf(skirting, 0, 22, P, 4, 0.8), { tone: "mid" }),
    L(k.planOutline(k.insetPlan(skirting, 2), 22, P, 4), { tone: "lo" }),
  ].join("");
  put("stand.floor", "stand", [0, 0, -FLOOR_H / 2], svg, [
    A.slab(FLOOR, -FLOOR_H, FLOOR_H, { name: "stand.floor", owner: "stand" }),
    A.slab(skirting, 0, 22, { name: "stand.skirting", owner: "stand" }),
  ]);
}

function grommet(x) {
  const F = FZ(x, PIPE_Y);
  const svg = [
    S(G.ringBand(0, 2.5, 8.5, E.grommetOuterRadiusMm, F, P), { tone: "mid" }),
    L(G.circleOf(F, 2.5, 8.6, P), { tone: "lo" }),
  ].join("");
  put(`stand.grommet${x}`, "stand", [x, PIPE_Y, 1.2], svg, [A.ring(F, 0, 2.5, 8.5, E.grommetOuterRadiusMm, { name: `stand.grommet${x}`, owner: "stand" })]);
}

function radiator() {
  const back = { x: RAD.x0, y: RAD.y0, w: RAD.x1 - RAD.x0, d: PANEL_T, r: 1 };
  put("rad.back", "radiator", [0, RAD.y0 + 1.5, 210], S(k.slabOf(back, RAD.z0, RAD.z1 - RAD.z0, P, 4, 0.8), { tone: "mid" }),
    [A.slab(back, RAD.z0, RAD.z1 - RAD.z0, { name: "rad.back", owner: "radiator" })]);
  const frontUp = { x: RAD.x0, y: RAD.y1 - PANEL_T, w: RAD.x1 - RAD.x0, d: PANEL_T, r: 1 };
  const frontLo = { x: -120, y: RAD.y1 - PANEL_T, w: RAD.x1 + 120, d: PANEL_T, r: 1 };
  put("rad.frontUp", "radiator", [0, RAD.y1 - 1.5, 290], S(k.slabOf(frontUp, 150, RAD.z1 - 150, P, 4, 0.8), { tone: "mid" }),
    [A.slab(frontUp, 150, RAD.z1 - 150, { name: "rad.frontUp", owner: "radiator" })]);
  put("rad.frontLo", "radiator", [50, RAD.y1 - 1.5, 120], S(k.slabOf(frontLo, RAD.z0, 150 - RAD.z0, P, 4, 0.8), { tone: "mid" }),
    [A.slab(frontLo, RAD.z0, 150 - RAD.z0, { name: "rad.frontLo", owner: "radiator" })]);
  for (const [name, x0] of [["rad.cheekL", RAD.x0 - 4], ["rad.cheekR", RAD.x1]]) {
    const cheek = { x: x0, y: RAD.y0, w: 4, d: RAD.y1 - RAD.y0, r: 1 };
    put(name, "radiator", [x0 + 2, 0, 210], S(k.slabOf(cheek, RAD.z0, RAD.z1 - RAD.z0, P, 3, 0.6), { tone: "mid" }),
      [A.slab(cheek, RAD.z0, RAD.z1 - RAD.z0, { name, owner: "radiator" })]);
  }
  const grille = { x: RAD.x0, y: RAD.y0, w: RAD.x1 - RAD.x0, d: RAD.y1 - RAD.y0, r: 2 };
  const vents = [];
  for (let i = 0; i < 9; i++) vents.push(k.planOutline({ x: RAD.x0 + 16 + i * 46, y: -12, w: 30, d: 24, r: 8 }, 335, P, 6));
  put("rad.grille", "radiator", [0, 0, 332], [
    S(k.slabOf(grille, RAD.z1, 5, P, 6, 0.8), { tone: "mid" }),
    L(vents.join(""), { tone: "lo" }),
  ].join(""), [A.slab(grille, RAD.z1, 5, { name: "rad.grille", owner: "radiator" })]);
  for (let i = 0; i < E.finCount; i++) {
    const x = -206 + i * 28;
    const fin = { x, y: -16, w: 2, d: 32, r: 0.5 };
    put(`rad.fin${i}`, "radiator", [x + 1, 0, 210], S(k.slabOf(fin, FIN_Z0, FIN_Z1 - FIN_Z0, P, 2), { tone: "lo", crease: "none" }),
      [A.slab(fin, FIN_Z0, FIN_Z1 - FIN_Z0, { name: `rad.fin${i}`, owner: "radiator" })]);
  }
  for (const fx of [-140, 140]) {
    const post = { x: fx - 12, y: RAD.y0, w: 24, d: RAD.y1 - RAD.y0, r: 2 };
    const flange = { x: fx - 16, y: RAD.y0 - 4, w: 32, d: RAD.y1 - RAD.y0 + 8, r: 3 };
    put(`rad.foot${fx}`, "radiator", [fx, 0, 45], [
      S(k.slabOf(flange, 0, 4, P, 4, 0.6), { tone: "lo" }),
      S(k.slabOf(post, 4, RAD.z0 - 4, P, 4, 0.6), { tone: "mid" }),
      L(k.planOutline(k.insetPlan(post, 3), RAD.z0, P, 4), { tone: "faint" }),
      D(k.corners(flange, 6).map(([x, y]) => at([x, y, 4])), { size: 0.45, tone: "lo" }),
    ].join(""), [
      A.slab(flange, 0, 4, { name: `rad.footf${fx}`, owner: "radiator" }),
      A.slab(post, 4, RAD.z0 - 4, { name: `rad.foot${fx}`, owner: "radiator" }),
    ]);
  }
}

function tailSide(x, owner, tag) {
  const Fb = G.frameAlong([x, BRANCH_Y0, OUT_Z], [0, -1, 0]);
  const branchLen = BRANCH_Y0 - (ELBOW.y + TAIL_RIM);
  put(`${tag}.branch`, owner, [x, (BRANCH_Y0 + ELBOW.y) / 2, OUT_Z], S(G.disc(0, branchLen, 7.5, Fb, P), { tone: "hi", crease: "lo" }),
    [A.disc(Fb, 0, branchLen, 7.5, { name: `${tag}.branch`, owner })]);
  put(`${tag}.elbow`, owner, [x, ELBOW.y, OUT_Z], S(G.sphereOf([x, ELBOW.y, OUT_Z], ELBOW.r, P), { tone: "hi" }),
    [A.ball([x, ELBOW.y, OUT_Z], ELBOW.r, { name: `${tag}.elbow`, owner })]);
  const vRim = Math.sqrt(ELBOW.r ** 2 - E.tailRadiusMm ** 2);
  const tailV = S(k.cylinder(x, TAP_Y, E.tailRadiusMm, OUT_Z + vRim, 90 - (OUT_Z + vRim), P, 20), { tone: "hi", crease: "none" });
  put(`${tag}.tailV`, owner, [x, TAP_Y, 78], tailV, [A.cylinder(x, TAP_Y, E.tailRadiusMm, OUT_Z + vRim, 90 - (OUT_Z + vRim), { name: `${tag}.tailV`, owner })]);
  const F = FZ(x, TAP_Y);
  const nut = [
    S(G.ringBand(TAIL_NUT_Z[0], TAIL_NUT_Z[1], 4.6, E.tailNutRadiusMm, F, P, { bevel: 0.5 }), { tone: "mid" }),
    L(k.knurl(x, TAP_Y, E.tailNutRadiusMm, TAIL_NUT_Z[0], TAIL_NUT_Z[1], 24, P, 0), { tone: "lo" }),
    L(k.sideArc(x, TAP_Y, E.tailNutRadiusMm, TAIL_NUT_Z[0], P, 16), { tone: "faint" }),
    L(k.sideArc(x, TAP_Y, E.tailNutRadiusMm, TAIL_NUT_Z[1], P, 16), { tone: "faint" }),
  ].join("");
  put(`${tag}.tailNut`, owner, [x, TAP_Y, 79.5], nut, [A.ring(F, TAIL_NUT_Z[0], TAIL_NUT_Z[1], 4.6, E.tailNutRadiusMm, { name: `${tag}.tailNut`, owner })]);
  const boss = S(G.ringBand(BOSS_Z[0], BOSS_Z[1], 4.6, E.tappingRadiusMm, F, P), { tone: "hi", crease: "none" });
  put(`${tag}.boss`, owner, [x, TAP_Y, 87], boss, [A.ring(F, BOSS_Z[0], BOSS_Z[1], 4.6, E.tappingRadiusMm, { name: `${tag}.boss`, owner })]);
}

function pipeNutOlive(x, owner, tag) {
  const F = FZ(x, PIPE_Y);
  put(`${tag}.pipe`, owner, [x, PIPE_Y, 28], S(k.cylinder(x, PIPE_Y, E.pipeOuterRadiusMm, 0, PIPE_TOP, P, 24), { tone: "mid", crease: "none" }),
    [A.cylinder(x, PIPE_Y, E.pipeOuterRadiusMm, 0, PIPE_TOP, { name: `${tag}.pipe`, owner })]);
  const clip = [
    S(G.ringBand(18, 22, E.pipeOuterRadiusMm + 0.6, E.pipeOuterRadiusMm + 3.4, F, P), { tone: "lo" }),
    L(G.circleOf(F, 22, E.pipeOuterRadiusMm + 0.6, P), { tone: "faint" }),
  ].join("");
  put(`${tag}.clip`, owner, [x, PIPE_Y, 20], clip, [A.ring(F, 18, 22, E.pipeOuterRadiusMm + 0.6, E.pipeOuterRadiusMm + 3.4, { name: `${tag}.clip`, owner })]);
  const nut = [
    S(G.ringBand(NUT_Z[0], NUT_Z[1], E.pipeOuterRadiusMm + 0.4, E.compressionNutRadiusMm, F, P, { bevel: 0.6 }), { tone: "mid" }),
    L(k.knurl(x, PIPE_Y, E.compressionNutRadiusMm, NUT_Z[0], NUT_Z[1], 28, P, 0), { tone: "lo" }),
    L(k.sideArc(x, PIPE_Y, E.compressionNutRadiusMm, NUT_Z[0], P, 20), { tone: "faint" }),
    L(k.sideArc(x, PIPE_Y, E.compressionNutRadiusMm, NUT_Z[1], P, 20), { tone: "faint" }),
  ].join("");
  put(`${tag}.nut`, owner, [x, PIPE_Y, 43], nut, [A.ring(F, NUT_Z[0], NUT_Z[1], E.pipeOuterRadiusMm + 0.4, E.compressionNutRadiusMm, { name: `${tag}.nut`, owner })]);
  put(`${tag}.olive`, owner, [x, PIPE_Y, 51], S(G.ringBand(OLIVE_Z[0], OLIVE_Z[1], E.pipeOuterRadiusMm - 0.1, E.oliveRadiusMm, F, P), { tone: "lo", crease: "none" }),
    [A.ring(F, OLIVE_Z[0], OLIVE_Z[1], E.pipeOuterRadiusMm - 0.1, E.oliveRadiusMm, { name: `${tag}.olive`, owner })]);
}

function trv() {
  const F = G.frameAlong([TRV_X, PIPE_Y, BODY_Z0], [0, 0, 1]);
  const body = G.lathe(bodyMeridian, F, P, { smooth: { slope: bodyDr, radius: bodyR }, steps: 56 });
  const Fp = G.frameAlong([TRV_X, BULGE_FRONT, 63], [0, 1, 0]);
  const porthole = G.disc(-1.4, 0, 6.2, Fp, P);
  const turns = (THREAD_Z[1] - THREAD_Z[0]) / 1.5;
  const ribs = G.ribsOf(F, THREAD_Z[0] - BODY_Z0, THREAD_Z[1] - BODY_Z0, E.threadBandRadiusMm, Math.round(turns * 8), P, { twist: turns * Math.PI * 2, fade: [0.02, 0.5], seams: true });
  const label = k.faceTextSvg(k.sideMatrix([TRV_X, PIPE_Y + E.threadBandRadiusMm, 82.5], 82.5, P, "left"), "M30×1.5", { size: 3.4, tone: "lo", anchor: "middle" });
  const bodySvg = [
    S(body, { tone: "hi", crease: "lo" }),
    k.fadedSvg(ribs, { tone: "lo" }),
    label,
    S(porthole, { tone: "lo" }),
    `<clipPath id="seatclip"><path d="${G.circleOf(Fp, -1.4, 6.2, P, 48)}"/></clipPath>`,
    `<g clip-path="url(#seatclip)"><g data-part="seatgap"></g><g data-part="seatpin"></g></g>`,
    L(G.circleOf(Fp, -1.4, 6.2, P, 48), { tone: "mid" }),
  ].join("");
  put("trv.body", "trv", [TRV_X, PIPE_Y, 70], bodySvg, [
    A.lathe(F, bodyMeridian, { radius: bodyR, name: "trv.body", owner: "trv" }),
    A.disc(Fp, -1.4, 0, 6.2, { name: "trv.porthole", owner: "trv" }),
  ]);
  put("trv.pin", "trv", [TRV_X, PIPE_Y, 91], S(k.cylinder(TRV_X, PIPE_Y, E.pinRadiusMm, 88, 6, P, 12), { tone: "hi", lit: true, crease: "none" }),
    [A.cylinder(TRV_X, PIPE_Y, E.pinRadiusMm, 88, 6, { name: "trv.pin", owner: "trv" })]);
  pipeNutOlive(TRV_X, "trv", "trv");
  tailSide(TRV_X, "trv", "trv");
}

function whiteHead() {
  const F = FZ(TRV_X, PIPE_Y);
  const nut = [
    S(G.ringBand(88, 96, 3, 17, F, P, { bevel: 0.6 }), { tone: "hi" }),
    L(k.knurl(TRV_X, PIPE_Y, 17, 88, 96, 32, P, 0), { tone: "lo" }),
    L(k.sideArc(TRV_X, PIPE_Y, 17, 88, P, 24), { tone: "faint" }),
    L(k.sideArc(TRV_X, PIPE_Y, 17, 96, P, 24), { tone: "faint" }),
  ].join("");
  const housing = S(k.cylinder(TRV_X, PIPE_Y, E.headHousingRadiusMm, 96, 28, P, 56, 0.8), { tone: "hi", crease: "lo" });
  const grips = G.ribsOf(F, 98, 112, E.headHousingRadiusMm, 36, P, { fade: [0.05, 0.45], seams: true });
  const ring = S(k.cylinder(TRV_X, PIPE_Y, 25.5, 124, 8, P, 56, 0.6), { tone: "hi", crease: "lo" });
  const ticks = k.radialTicks(TRV_X, PIPE_Y, 23.5, 13, 2, 132, [1.2, 2.6], P, (-120 * Math.PI) / 180, (240 * Math.PI) / 180);
  const cap = S(k.cylinder(TRV_X, PIPE_Y, 21, 132, 5, P, 48, 0.8), { tone: "hi" });
  const ba = (-45 * Math.PI) / 180;
  const button = S(k.cylinder(TRV_X + 25.5 * Math.cos(ba), PIPE_Y + 25.5 * Math.sin(ba), 4, 124, 4, P, 16), { tone: "mid" });
  const svg = `<g data-part="head">${[
    nut, housing,
    k.fadedSvg(grips, { tone: "lo" }),
    ring,
    L(ticks.minor, { tone: "lo" }), L(ticks.major, { tone: "mid" }),
    `<path data-part="pointer" class="iso-line" data-tone="hi" data-free="start" d="" style="stroke-width:1.1"/>`,
    cap, button,
    L(k.ring(TRV_X, PIPE_Y, 18, 137, P, 40), { tone: "lo" }),
  ].join("")}</g>`;
  put("head.white", "head", [TRV_X, PIPE_Y, 112], svg, [
    A.ring(F, 88, 96, 3, 17, { name: "head.nut", owner: "head" }),
    A.cylinder(TRV_X, PIPE_Y, E.headHousingRadiusMm, 96, 28, { name: "head.housing", owner: "head" }),
    A.cylinder(TRV_X, PIPE_Y, 25.5, 124, 8, { name: "head.ring", owner: "head" }),
    A.cylinder(TRV_X, PIPE_Y, 21, 132, 5, { name: "head.cap", owner: "head" }),
  ]);
}

// Generic Zigbee TRV head (no brand marks). Not recorded with the audit: it is an alternate pose of the
// white head's slot, drawn hidden at rest; the audit checks the assembled figure, where the white head sits.
function zigbeeHead() {
  const r = E.zigbeeHeadRadiusMm;
  const body = S(k.cylinder(TRV_X, PIPE_Y, r, 96, 44, P, 56, 0.8), { tone: "mid", crease: "lo" });
  const cap = S(k.cylinder(TRV_X, PIPE_Y, r, 140, 8, P, 56, 0.8), { tone: "mid" });
  const Fw = G.frameAlong([TRV_X, PIPE_Y + r, 118], [0, 1, 0]);
  const window = S(G.prismOf(Fw, [[-9, -5], [9, -5], [9, 5], [-9, 5]], -1.2, 0, P), { tone: "lo" });
  const text = k.faceTextSvg(k.sideMatrix([TRV_X, PIPE_Y + r + 0.2, 118], 118, P, "left"), "21.0°", { size: 4.2, tone: "lit", anchor: "middle" });
  const buttons = D([at([TRV_X + 13, PIPE_Y + r + 0.2, 124]), at([TRV_X + 13, PIPE_Y + r + 0.2, 112])], { size: 1.1, tone: "hi" });
  const seam = L(k.sideArc(TRV_X, PIPE_Y, r, 101, P, 40), { tone: "lo" });
  return `<g data-part="zigbee" opacity="0">${[body, cap, window, seam, buttons, `<g data-part="zbtemp">${text}</g>`].join("")}</g>`;
}

function lockshield() {
  const F = G.frameAlong([LS_X, PIPE_Y, BODY_Z0], [0, 0, 1]);
  const body = G.lathe(lsMeridian, F, P, { smooth: { slope: lsDr, radius: lsR }, steps: 48 });
  put("lock.body", "lock", [LS_X, PIPE_Y, 64], S(body, { tone: "hi", crease: "lo" }),
    [A.lathe(F, lsMeridian, { radius: lsR, name: "lock.body", owner: "lock" })]);
  const spindleSvg = [
    S(k.cylinder(LS_X, PIPE_Y, 4, 74, 10, P, 20, 0.4), { tone: "hi", crease: "lo" }),
    `<path data-part="spindleslot" class="iso-line" data-tone="lo" d="" style="stroke-width:1"/>`,
  ].join("");
  put("lock.spindle", "lock", [LS_X, PIPE_Y, 79], spindleSvg, [A.cylinder(LS_X, PIPE_Y, 4, 74, 10, { name: "lock.spindle", owner: "lock" })]);
  const keySvg = `<g data-part="key">${[
    S(k.cylinder(LS_X, PIPE_Y, 2.6, 84, 12, P, 16), { tone: "mid", crease: "none" }),
    `<g data-part="keybar"></g>`,
  ].join("")}</g>`;
  put("lock.key", "lock", [LS_X, PIPE_Y, 90], keySvg, [A.cylinder(LS_X, PIPE_Y, 2.6, 84, 12, { name: "lock.key", owner: "lock" })]);
  const capSvg = [
    S(k.cylinder(215, 60, 9.5, 0, 9, P, 28, 0.6), { tone: "hi" }),
    L(k.ring(215, 60, 6.5, 9, P, 24), { tone: "lo" }),
  ].join("");
  put("lock.cap", "lock", [215, 60, 4.5], capSvg, [A.cylinder(215, 60, 9.5, 0, 9, { name: "lock.cap", owner: "lock" })]);
  pipeNutOlive(LS_X, "lock", "lock");
  tailSide(LS_X, "lock", "lock");
}

floor();
grommet(TRV_X);
grommet(LS_X);
radiator();
trv();
whiteHead();
lockshield();

A.settle(R, P);
const ordered = R.items.slice().sort((a, b) => a.key - b.key);
const zigbee = zigbeeHead();
const svg = k.figureSvg({
  width: WIDTH,
  height: HEIGHT,
  label:
    "A cut-away bottom corner of a steel panel radiator standing on floorboards. Two 15 mm copper pipes rise through the floor: the left one feeds a Honeywell Home Valencia VTL120-15A angled thermostatic valve under a white Traditional head, the right one a matching lockshield with its cap off and a key on the spindle. Turning the head setting drives a pin that narrows the seat gap in the valve body; the same M30 x 1.5 thread takes a Zigbee TRV head instead; the lockshield key sets the balancing turns.",
  body: [...ordered.map((item) => item.svg), zigbee],
});

const live = `
const P = ${JSON.stringify(P)};
const TRV_X = ${TRV_X}, LS_X = ${LS_X}, PIPE_Y = ${PIPE_Y}, BULGE_FRONT = ${BULGE_FRONT}, SEAT_Z = ${SEAT_Z}, MAX_GAP = ${MAX_GAP};
const TEMPS = ${JSON.stringify(HEAD.tempsC)};
const KV2K = ${JSON.stringify(VALVE.kv2K)};
const NOMINAL_LH = ${VALVE.nominalFlowLh};
const MAX_TURNS = ${E.lockshieldMaxTurns};
const HEAD_DEG = ${E.headTurnDegrees};
const stage = document.querySelector(".iso-stage");
const svg = stage.querySelector("svg");
const head = svg.querySelector('[data-part="head"]');
const zigbee = svg.querySelector('[data-part="zigbee"]');
const pointer = svg.querySelector('[data-part="pointer"]');
const seatPin = svg.querySelector('[data-part="seatpin"]');
const seatGap = svg.querySelector('[data-part="seatgap"]');
const keybar = svg.querySelector('[data-part="keybar"]');
const spindleSlot = svg.querySelector('[data-part="spindleslot"]');
const zbtemp = svg.querySelector('[data-part="zbtemp"] text');
const readout = document.querySelector("[data-readout]");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const opening = (s) => { const i = clamp(Math.round(s), 0, 6); return i <= 0 ? 0 : KV2K[i - 1] / KV2K[5]; };
const tempOf = (s) => TEMPS[clamp(Math.round(s), 0, 6)];
const angOf = (s) => ((-HEAD_DEG / 2 + (clamp(s, 0, 6) / 6) * HEAD_DEG) * Math.PI) / 180;
const turnsText = (t) => {
  const q = Math.round(t * 4);
  const whole = Math.floor(q / 4), frac = q % 4;
  const fr = ["", "¼", "½", "¾"][frac];
  const n = whole + (frac ? (whole ? " " : "") + fr : "");
  return n + (q === 4 ? " turn" : " turns");
};
const pt = (a, r, cx, cy) => [cx + r * Math.sin(a), cy - r * Math.cos(a)];
let setting = 6, settingT = 6, turns = 2, turnsT = 2, swap = 0, swapT = 0;
let frame = 0, last = 0, clock = 0, touring = true, visible = false, idleTimer = 0;
const TOUR = 16;
const tourAt = (t) => {
  const u = ((t % TOUR) + TOUR) % TOUR;
  if (u < 3.5) return { s: 6 - (4 * u) / 3.5, t: 2, w: 0 };
  if (u < 4.5) return { s: 2, t: 2, w: (u - 3.5) };
  if (u < 8) return { s: 5 - (2 * (u - 4.5)) / 3.5, t: 2, w: 1 };
  if (u < 9) return { s: 3, t: 2, w: 1 - (u - 8) };
  if (u < 12.5) return { s: 3, t: 2.5 - (2 * (u - 9)) / 3.5, w: 0 };
  return { s: 3 + (3 * (u - 12.5)) / 3.5, t: 0.5 + (2 * (u - 12.5)) / 3.5, w: 0 };
};
function draw() {
  const open = opening(setting);
  const gap = open * MAX_GAP;
  const tipZ = SEAT_Z + gap;
  seatPin.innerHTML = solidSvg(cylinder(TRV_X, BULGE_FRONT - 1.55, 1.3, tipZ, 69.5 - tipZ, P, 12), { tone: "hi", crease: "none" });
  seatGap.innerHTML = gap > 0.05 ? solidSvg(slabOf({ x: TRV_X - 4.5, y: BULGE_FRONT - 1.6, w: 9, d: 0.4, r: 0.1 }, SEAT_Z, gap, P, 2), { tone: "lit", lit: true }) : "";
  const a = angOf(setting);
  pointer.setAttribute("d", lineOnTop(pt(a, 3, TRV_X, PIPE_Y), pt(a, 22, TRV_X, PIPE_Y), 132.2, P));
  const ka = turns * Math.PI * 2;
  const ca = Math.cos(ka), sa = Math.sin(ka);
  keybar.innerHTML = solidSvg(extrude([[LS_X - 14 * ca, PIPE_Y - 14 * sa], [LS_X + 14 * ca, PIPE_Y + 14 * sa], [LS_X + 14 * ca + 2.3 * sa, PIPE_Y + 14 * sa - 2.3 * ca], [LS_X - 14 * ca + 2.3 * sa, PIPE_Y - 14 * sa - 2.3 * ca]], 95.85, 2.3, P, { convex: true }), { tone: "mid" });
  spindleSlot.setAttribute("d", lineOnTop(pt(ka, 2.8, LS_X, PIPE_Y), pt(ka + Math.PI, 2.8, LS_X, PIPE_Y), 84.2, P));
  head.setAttribute("transform", translateAlong(P, [0, 0, 70 * swap]));
  head.setAttribute("opacity", String(1 - swap));
  zigbee.setAttribute("transform", translateAlong(P, [0, 0, 90 * (1 - swap)]));
  zigbee.setAttribute("opacity", String(swap));
  if (zbtemp) zbtemp.textContent = tempOf(setting).toFixed(1) + "°";
  const pct = Math.round(open * 100);
  const flow = Math.round(NOMINAL_LH * open);
  const sWord = clamp(Math.round(setting), 0, 6) === 0 ? "frost" : "setting " + Math.round(setting);
  const text = sWord + " · " + tempOf(setting) + " °C · valve " + pct + "% open · " + flow + " l/h · lockshield " + turnsText(turns);
  if (readout.textContent !== text) readout.textContent = text;
}
function tick(now) {
  const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
  last = now;
  const calm = still.matches;
  if (touring) { clock += dt; const g = tourAt(clock); settingT = g.s; turnsT = g.t; swapT = g.w; }
  const ease = (v, t) => (calm ? t : v + (t - v) * (1 - Math.exp(-dt / 0.22)));
  setting = ease(setting, settingT); turns = ease(turns, turnsT); swap = ease(swap, swapT);
  if (Math.abs(setting - settingT) < 0.005) setting = settingT;
  if (Math.abs(turns - turnsT) < 0.005) turns = turnsT;
  if (Math.abs(swap - swapT) < 0.005) swap = swapT;
  draw();
  const settled = !touring && setting === settingT && turns === turnsT && swap === swapT;
  frame = visible && !settled ? requestAnimationFrame(tick) : 0;
}
const run = () => { if (!frame && visible) { last = 0; frame = requestAnimationFrame(tick); } };
const announce = () => {
  const s = clamp(Math.round(setting), 0, 6);
  stage.setAttribute("aria-valuetext", (s === 0 ? "frost setting" : "head setting " + s + ", about " + TEMPS[s] + " degrees C") + ", valve " + Math.round(opening(setting) * 100) + " percent open, lockshield " + turnsText(turns) + (swap > 0.5 ? ", Zigbee head fitted" : ", white head fitted"));
};
const steer = () => { touring = false; clearTimeout(idleTimer); idleTimer = setTimeout(() => { touring = !still.matches; clock = 0; run(); }, 3600); announce(); run(); };
new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; if (visible) run(); }, { rootMargin: "120px 0px" }).observe(stage);
if (still.matches) touring = false;
stage.addEventListener("pointermove", (event) => {
  const box = svg.getBoundingClientRect();
  settingT = clamp((event.clientX - box.left) / box.width, 0, 1) * 6;
  steer();
});
stage.addEventListener("keydown", (event) => {
  const step = event.shiftKey ? 0.5 : 1;
  let used = true;
  if (event.key === "ArrowRight") settingT = clamp(Math.round(settingT) + step, 0, 6);
  else if (event.key === "ArrowLeft") settingT = clamp(Math.round(settingT) - step, 0, 6);
  else if (event.key === "ArrowUp") turnsT = clamp(Math.round(turnsT * 4) / 4 + (event.shiftKey ? 1 : 0.25), 0, MAX_TURNS);
  else if (event.key === "ArrowDown") turnsT = clamp(Math.round(turnsT * 4) / 4 - (event.shiftKey ? 1 : 0.25), 0, MAX_TURNS);
  else if (event.key === "Home") settingT = 0;
  else if (event.key === "End") settingT = 6;
  else if (event.key === " " || event.key === "h" || event.key === "H") swapT = swapT > 0.5 ? 0 : 1;
  else used = false;
  if (used) { event.preventDefault(); steer(); }
});
draw();
announce();
`;

const body = k.plateHtml({
  fig: "Fig 1",
  title: "Valencia VTL120 valve and lockshield",
  hint: "Drag or ←/→: head · ↑/↓: lockshield · H: swap head",
  readout: "setting 6 · 26 °C · valve 100% open · 160 l/h · lockshield 2 turns",
  keys: [
    { mark: "lit", label: "Seat gap in the valve body: what the head setting opens and closes" },
    { mark: "raised", label: "VTL120-15A angled TRV body, M30 × 1.5 thread, white Traditional head (or a Zigbee head on the same thread)" },
    { mark: "flat", label: "Matching lockshield, cap off, key on the spindle: the balancing valve" },
    { mark: "edge", label: "Panel radiator on floorboards, 15 mm copper pipes rising through the floor" },
  ],
  caption:
    "A cut-away bottom corner of a steel panel radiator on floorboards. 15 mm copper pipes rise through the floor to a Honeywell Home Valencia VTL120-15A angled TRV (left, tail nut into the 1/2 in radiator tapping, compression nut and olive on the pipe) and its matching lockshield (right). The white Traditional head screws onto the M30 × 1.5 EN 215 thread; turning it from frost to 6 (1–26 °C, factory setting 6) pushes the pin and narrows the seat gap, cutting flow from 160 l/h. The same thread later takes a Zigbee TRV head (H), so the bodies stay. The lockshield, cap off, is turned with a key to balance the radiator. 10 bar, bi-directional.",
  body: `<div class="iso-stage" tabindex="0" role="group" aria-label="Radiator valve figure. Arrow left and right set the thermostatic head, arrow up and down set the lockshield turns, H swaps the white head for a Zigbee head.">${svg}</div>`,
});

writeFileSync(join(HERE, theme === "light" ? "valencia-trv-light.html" : "valencia-trv.html"), k.pageHtml({ title: "Valencia VTL120 valve and lockshield", theme, body, script: kitScript() + live }));
console.log("wrote", theme === "light" ? "valencia-trv-light.html" : "valencia-trv.html", "·", R.items.length, "parts");

// Coaxial pass-throughs are real joints (a pipe through a nut bore, a tail through its nut and tapping,
// a pipe through a floor grommet); the ring bores keep them from interpenetrating, and the drawing order
// (inner part first, ring after) was verified at 4x. The depth solver cannot order a rod through a bore,
// so these pairs are excused explicitly.
const ALLOW = [
  ["trv.pipe", "trv.nut"], ["trv.pipe", "trv.olive"], ["trv.pipe", "trv.clip"], ["trv.pipe", "stand.grommet-180"],
  ["lock.pipe", "lock.nut"], ["lock.pipe", "lock.olive"], ["lock.pipe", "lock.clip"], ["lock.pipe", "stand.grommet180"],
  ["trv.tailV", "trv.tailNut"], ["trv.tailV", "trv.boss"],
  ["lock.tailV", "lock.tailNut"], ["lock.tailV", "lock.boss"],
];
A.auditOrExit(R, P, { allow: ALLOW });
