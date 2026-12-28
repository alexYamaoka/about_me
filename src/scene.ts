import {
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  ClampToEdgeWrapping,
  DoubleSide,
  BufferAttribute,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Points,
  PlaneGeometry,
  Raycaster,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2,
  WebGLRenderer,
} from 'three';
import coordsJson from './assets/coords.json';
import faceJson from './assets/face-coords.json';
import tailJson from './assets/tail-coords.json';
import { MOODS, MOOD_HOLD_MS, nextMood, type MoodName } from './moods';
import { createScreens, type DeskId } from './screens';

type UV = [number, number];
type Corner = { tl: UV; tr: UV; br: UV; bl: UV };
type Coords = {
  windowBgRect: [number, number, number, number];
  monitorScreen: Corner;
  laptopScreen: Corner;
  mugSteamAnchor: UV;
  lampGlowAnchor: UV;
  tokyoTowerTip: UV;
  konbiniCenter: UV;
  fairyBulbs: UV[];
  sheltieCenter: UV;
};

const coords = coordsJson as unknown as Coords;
const faceCoords = faceJson as unknown as {
  imageSize: [number, number];
  faceRect: { x: number; y: number; w: number; h: number };
};
const tailCoords = tailJson as {
  tailRect: [number, number, number, number];
  tailPivot: UV;
  tailPivotLocal: UV;
};

const ROOM_H = 2;
const ROOM_W = 2 * (1280 / 720);
const CAM_Z = 3.6;
const BG_Z = -0.85;
const GLASS_Z = -0.18;
const BG_S = (CAM_Z - BG_Z) / CAM_Z;
const GLASS_S = (CAM_Z - GLASS_Z) / CAM_Z;

type HotId = DeskId | 'lamp' | 'ryota';
type Hot = { id: HotId; label: string };

type Limits = {
  fov: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  visW: number;
  visH: number;
  narrow: boolean;
  restX: number;
  restY: number;
};

const VERT = `
attribute float aPhase;
varying vec2 vUv;
varying float vPhase;
void main() {
  vUv = uv;
  vPhase = aPhase;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const PLATE_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const ROOM_VERT = `
varying vec2 vUv;
varying vec2 vRoom;
void main() {
  vUv = uv;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vRoom = vec2(world.x / ${ROOM_W.toFixed(5)} + 0.5, 0.5 - world.y / ${ROOM_H.toFixed(1)});
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const ROOM_FRAG = `
uniform sampler2D uMap;
uniform vec4 uMood;
uniform float uDesk;
varying vec2 vUv;
varying vec2 vRoom;
vec3 knee(vec3 x) {
  float k = 0.64;
  vec3 over = max(x - vec3(k), vec3(0.0));
  return min(x, vec3(k)) + over / (vec3(1.0) + over * 2.4);
}
vec3 openMid(vec3 c, float gamma, vec3 tint) {
  float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float toe = smoothstep(0.0, 0.1, luma);
  vec3 lifted = pow(max(c, vec3(0.0)), vec3(gamma)) * tint;
  vec3 held = c * tint * 0.9 + vec3(0.07, 0.058, 0.05);
  return knee(mix(held, lifted, toe));
}
void main() {
  vec4 tex = texture2D(uMap, vUv);
  // Hard cut. A filtered edge sits near 0.5; drawing it would fringe the window, chair, and bulbs.
  if (tex.a < 0.5) discard;
  float warm = smoothstep(0.42, 0.82, tex.r) * smoothstep(0.55, 0.12, tex.b);
  vec3 sunny = openMid(tex.rgb, 0.84, vec3(1.42, 1.38, 1.26));
  vec3 sunset = openMid(tex.rgb, 0.68, vec3(1.64, 1.24, 0.68));
  vec3 rainy = openMid(tex.rgb, 0.76, vec3(1.46, 1.40, 1.16));
  vec3 night = openMid(tex.rgb, 0.80, vec3(1.26, 1.20, 1.06));
  vec3 graded = sunny * uMood.x + sunset * uMood.y + rainy * uMood.z + night * uMood.w;
  float keep = 0.08 * uMood.x + 0.42 * uMood.y + 0.12 * uMood.z + 0.14 * uMood.w;
  graded = mix(graded, graded * vec3(1.03, 1.01, 0.95), warm * keep);
  float luma = dot(graded, vec3(0.2126, 0.7152, 0.0722));
  float shadow = 1.0 - smoothstep(0.04, 0.36, luma);
  graded += vec3(0.075, 0.062, 0.054) * shadow;
  float mid = smoothstep(0.08, 0.22, luma) * (1.0 - smoothstep(0.55, 0.9, luma));
  vec3 cream = vec3(0.05, 0.042, 0.03) * uMood.x + vec3(0.14, 0.078, 0.016) * uMood.y;
  cream += vec3(0.11, 0.09, 0.06) * uMood.z + vec3(0.08, 0.065, 0.045) * uMood.w;
  graded += cream * mid;
  float air = smoothstep(0.28, 0.82, luma);
  graded = mix(graded, graded * vec3(1.06, 1.04, 1.0) + vec3(0.07, 0.058, 0.04), air * 0.5);
  float l2 = dot(graded, vec3(0.2126, 0.7152, 0.0722));
  float amber = smoothstep(0.02, 0.22, graded.r - graded.b);
  graded = mix(vec3(l2), graded, mix(0.92, 0.85, amber));
  // Warm haze from bright opaque neighbors only, so the clear cut stays dark.
  vec3 haze = vec3(0.0);
  vec2 o = vec2(0.0034, 0.006);
  vec4 n1 = texture2D(uMap, vUv + vec2(o.x, 0.0));
  vec4 n2 = texture2D(uMap, vUv - vec2(o.x, 0.0));
  vec4 n3 = texture2D(uMap, vUv + vec2(0.0, o.y));
  vec4 n4 = texture2D(uMap, vUv - vec2(0.0, o.y));
  float m1 = step(0.5, n1.a) * smoothstep(0.5, 0.9, dot(n1.rgb, vec3(0.2126, 0.7152, 0.0722)));
  float m2 = step(0.5, n2.a) * smoothstep(0.5, 0.9, dot(n2.rgb, vec3(0.2126, 0.7152, 0.0722)));
  float m3 = step(0.5, n3.a) * smoothstep(0.5, 0.9, dot(n3.rgb, vec3(0.2126, 0.7152, 0.0722)));
  float m4 = step(0.5, n4.a) * smoothstep(0.5, 0.9, dot(n4.rgb, vec3(0.2126, 0.7152, 0.0722)));
  haze += n1.rgb * m1 + n2.rgb * m2 + n3.rgb * m3 + n4.rgb * m4;
  graded += haze * 0.045 * vec3(1.08, 0.96, 0.82);
  float sun = uMood.y;
  float lsun = dot(graded, vec3(0.2126, 0.7152, 0.0722));
  float lit = smoothstep(0.05, 0.42, lsun);
  vec3 honeyLit = graded * vec3(1.2, 1.05, 0.7) + vec3(0.06, 0.03, 0.004);
  graded = mix(graded, knee(honeyLit), sun * mix(0.34, 0.88, lit));
  graded += vec3(0.07, 0.034, 0.006) * smoothstep(0.28, 0.92, vUv.x) * sun * lit;
  float glassLuma = dot(graded, vec3(0.2126, 0.7152, 0.0722));
  // Soft knee. Highlights above the shade interior compress into it, so the
  // curve stays smooth: no flat disc, no darker center, no rim.
  float base = 0.56;
  float over = max(glassLuma - base, 0.0);
  float compressed = base + over / (1.0 + over * 28.0);
  vec3 shadeAmber = vec3(0.75, 0.55, 0.27);
  float amberL = dot(shadeAmber, vec3(0.2126, 0.7152, 0.0722));
  float sat = (max(graded.r, max(graded.g, graded.b)) - min(graded.r, min(graded.g, graded.b)))
            / max(max(graded.r, max(graded.g, graded.b)), 1e-3);
  float pale = 1.0 - smoothstep(0.12, 0.38, sat);
  float hot = smoothstep(0.80, 0.93, glassLuma);
  vec3 scaled = graded * (compressed / max(glassLuma, 1e-3));
  vec3 toned = mix(scaled, shadeAmber * (compressed / max(amberL, 1e-3)), max(pale, hot));
  float nearLamp = 1.0 - smoothstep(0.07, 0.16, length(vRoom - vec2(0.221, 0.446)));
  float off = smoothstep(0.12, 0.72, 1.0 - uDesk);
  graded = mix(graded, toned, nearLamp * off * smoothstep(0.0, 0.06, over));
  gl_FragColor = vec4(graded, 1.0);
}
`;

const CITY_FRAG = `
uniform sampler2D uMap;
uniform vec4 uMood;
varying vec2 vUv;
void main() {
  vec3 col = texture2D(uMap, vUv).rgb;
  float glow = smoothstep(0.18, 0.5, col.r - col.b);
  vec3 lifted = pow(max(col, vec3(0.001)), vec3(0.62));
  vec3 daySky = mix(vec3(0.97, 0.8, 0.52), vec3(0.4, 0.67, 0.98), smoothstep(0.25, 0.8, vUv.y));
  vec3 dayLand = lifted * vec3(1.12, 1.02, 0.84) + vec3(0.04, 0.03, 0.015);
  dayLand = mix(dayLand, col * vec3(1.45, 0.82, 0.32) + vec3(0.12, 0.04, 0.0), clamp(glow * 1.35, 0.0, 1.0));
  float skyMask = smoothstep(0.36, 0.7, vUv.y) * (1.0 - glow);
  vec3 sunny = mix(dayLand, daySky, skyMask);
  float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
  float srcT = clamp((1.0 - vUv.y) * 1.24 - 0.12, 0.0, 1.0);
  float h = 1.0 - srcT;
  vec3 honey = vec3(1.0, 0.722, 0.408);
  vec3 apricot = vec3(0.961, 0.545, 0.361);
  vec3 peach = vec3(0.94, 0.55, 0.50);
  vec3 violet = vec3(0.64, 0.52, 0.80);
  vec3 skyCol = mix(honey, apricot, smoothstep(0.48, 0.68, h));
  skyCol = mix(skyCol, peach, smoothstep(0.60, 0.82, h));
  skyCol = mix(skyCol, violet, smoothstep(0.76, 0.98, h));
  float light = clamp(glow, 0.0, 1.0);
  float openSky = smoothstep(0.56, 0.84, h) * (1.0 - light);
  float nearHorizon = smoothstep(0.40, 0.64, h) * (1.0 - smoothstep(0.04, 0.22, luma)) * (1.0 - light);
  float skyAmt = clamp(max(openSky, nearHorizon * 0.9), 0.0, 1.0);
  vec3 liftedCity = pow(max(col, vec3(0.001)), vec3(0.72));
  float hazeH = smoothstep(0.12, 0.7, h);
  vec3 land = liftedCity * vec3(1.28, 1.02, 0.7);
  land += vec3(0.36, 0.17, 0.045) * mix(0.28, 1.0, hazeH);
  land += vec3(0.14, 0.06, 0.012) * (1.0 - smoothstep(0.02, 0.28, luma)) * hazeH;
  land += vec3(0.22, 0.1, 0.02) * light;
  vec3 sunset = mix(land, skyCol, skyAmt);
  float amber = smoothstep(0.04, 0.22, col.r - col.b) * smoothstep(0.03, 0.25, luma);
  float cyan = smoothstep(0.02, 0.16, max(col.g, col.b) - col.r) * smoothstep(0.02, 0.18, luma);
  float skyW = smoothstep(0.22, 0.82, vUv.y);
  float hot = smoothstep(0.12, 0.5, luma);
  float dim = 1.0 - smoothstep(0.01, 0.2, luma);
  vec3 rainy = col * vec3(0.98, 1.06, 1.28);
  rainy += vec3(0.12, 0.07, 0.02) * amber + vec3(0.03, 0.1, 0.12) * cyan;
  rainy *= mix(1.0, 1.16, hot);
  rainy += vec3(0.16, 0.16, 0.2) * dim * mix(0.86, 1.0, skyW);
  vec3 night = col * vec3(0.86, 0.94, 1.18);
  night += vec3(0.14, 0.07, 0.02) * amber + vec3(0.02, 0.08, 0.1) * cyan;
  night *= mix(1.0, 1.12, hot);
  night += vec3(0.12, 0.12, 0.16) * dim * mix(0.8, 1.0, skyW);
  vec3 rgb = sunny * uMood.x + sunset * uMood.y + rainy * uMood.z + night * uMood.w;
  float l = dot(rgb, vec3(0.2126, 0.7152, 0.0722));
  rgb += vec3(0.06, 0.055, 0.05) * (1.0 - smoothstep(0.0, 0.32, l));
  float l2 = dot(rgb, vec3(0.2126, 0.7152, 0.0722));
  float amb = smoothstep(0.02, 0.2, rgb.r - rgb.b);
  rgb = mix(vec3(l2), rgb, mix(0.92, 0.85, amb));
  rgb += vec3(0.035, 0.03, 0.02) * smoothstep(0.4, 0.85, l2);
  // The konbini fascia and the puddles under it are blue, white, and green.
  // Sunny and sunset warm the whole plate; put that sign chroma back so the
  // bands stay crisp in every mood. Warm window glass is left alone.
  float store = smoothstep(0.55, 0.62, vUv.x) * (1.0 - smoothstep(0.86, 0.93, vUv.x));
  store *= smoothstep(0.13, 0.19, vUv.y) * (1.0 - smoothstep(0.44, 0.52, vUv.y));
  float srcL = max(dot(col, vec3(0.2126, 0.7152, 0.0722)), 0.03);
  float blueS = smoothstep(0.03, 0.12, col.b - max(col.r, col.g * 0.9));
  float greenS = smoothstep(0.035, 0.13, col.g - max(col.r * 1.1, col.b));
  float spread = max(col.r, max(col.g, col.b)) - min(col.r, min(col.g, col.b));
  float whiteS = smoothstep(0.42, 0.72, srcL) * (1.0 - smoothstep(0.045, 0.16, spread));
  float sign = clamp(max(blueS, max(greenS, whiteS)), 0.0, 1.0);
  float outL = dot(rgb, vec3(0.2126, 0.7152, 0.0722));
  vec3 kept = col * (outL / srcL);
  rgb = mix(rgb, kept, store * sign);
  gl_FragColor = vec4(rgb, 1.0);
}
`;

const GLASS_FRAG = `
uniform vec4 uMood;
uniform float uTime;
varying vec2 vUv;
void main() {
  float rainAmt = uMood.z + uMood.w * 0.2;
  float column = abs(fract(vUv.x * 22.0) - 0.5);
  float streak = smoothstep(0.08, 0.0, column);
  float fall = fract(vUv.y * 1.7 + uTime * 0.28 + vUv.x * 3.0);
  float line = streak * smoothstep(0.0, 0.12, fall) * smoothstep(0.62, 0.18, fall);
  vec2 cell = vUv * vec2(10.0, 8.0);
  vec2 id = floor(cell);
  vec2 f = fract(cell) - 0.5;
  float n = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453);
  vec2 o = vec2(n - 0.5, fract(n * 13.2) - 0.5) * 0.45;
  float drop = smoothstep(0.09, 0.02, length(f - o));
  float rainA = (line * 0.62 + drop * 0.28) * rainAmt;
  float beam = 0.0;
  beam += smoothstep(0.07, 0.0, abs(vUv.x * 0.85 + (1.0 - vUv.y) * 0.45 - 0.42));
  beam += smoothstep(0.05, 0.0, abs(vUv.x * 0.85 + (1.0 - vUv.y) * 0.45 - 0.58));
  beam += smoothstep(0.045, 0.0, abs(vUv.x * 0.85 + (1.0 - vUv.y) * 0.45 - 0.74));
  beam *= smoothstep(0.05, 0.55, vUv.y) * uMood.x;
  float diag = vUv.x * 0.72 + (1.0 - vUv.y) * 1.05;
  float sunBeam = 0.0;
  sunBeam += smoothstep(0.12, 0.0, abs(diag - 0.62));
  sunBeam += smoothstep(0.1, 0.0, abs(diag - 0.92));
  sunBeam += smoothstep(0.085, 0.0, abs(diag - 1.2));
  sunBeam *= smoothstep(0.06, 0.35, vUv.y) * (1.0 - smoothstep(0.88, 0.98, vUv.y));
  float sunWash = smoothstep(0.92, 0.22, vUv.y) * smoothstep(0.04, 0.42, vUv.y);
  vec3 rgb = vec3(0.84, 0.86, 0.88) * rainA;
  rgb += vec3(1.0, 0.94, 0.78) * beam * 0.42;
  vec3 washCol = mix(vec3(0.98, 0.50, 0.30), vec3(1.0, 0.74, 0.38), smoothstep(0.2, 0.7, vUv.y));
  vec3 sunCol = mix(washCol, vec3(1.0, 0.94, 0.72), smoothstep(0.15, 0.85, sunBeam));
  float sunA = clamp(sunWash * 0.1 + sunBeam * 0.4, 0.0, 0.48) * uMood.y;
  // Ease the sunset veil on the lower-right storefront so the blue and green
  // fascia still read through the glass.
  float signGlass = smoothstep(0.58, 0.70, vUv.x) * (1.0 - smoothstep(0.96, 1.0, vUv.x));
  signGlass *= smoothstep(0.06, 0.16, vUv.y) * (1.0 - smoothstep(0.40, 0.52, vUv.y));
  sunA *= mix(1.0, 0.38, signGlass);
  float mist = smoothstep(0.0, 0.4, vUv.y) * (uMood.z * 0.5 + uMood.w * 0.32 + uMood.x * 0.12 + uMood.y * 0.18);
  rgb += vec3(1.0, 0.93, 0.8) * mist * 0.07;
  float baseA = rainA * 0.7 + beam * 0.28 + mist * 0.1;
  float a = clamp(baseA + sunA, 0.0, 0.72);
  rgb = mix(rgb, sunCol, sunA / max(a, 0.001));
  gl_FragColor = vec4(rgb, a);
}
`;

const SCREEN_FRAG = `
uniform sampler2D uMap;
varying vec2 vUv;
vec3 toDisplay(vec3 c) {
  vec3 lo = c * 12.92;
  vec3 hi = 1.055 * pow(max(c, vec3(0.0)), vec3(0.4166667)) - 0.055;
  return clamp(mix(lo, hi, step(vec3(0.0031308), c)), 0.0, 1.0);
}
void main() {
  vec3 col = toDisplay(texture2D(uMap, vUv).rgb);
  float scan = 0.99 + 0.01 * sin(vUv.y * 160.0);
  gl_FragColor = vec4(col * scan, 1.0);
}
`;

const LAPTOP_VERT = `
attribute float aQ;
varying vec3 vStq;
void main() {
  vStq = vec3(uv, 1.0) * aQ;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const LAPTOP_FRAG = `
uniform sampler2D uMap;
varying vec3 vStq;
vec3 toDisplay(vec3 c) {
  vec3 lo = c * 12.92;
  vec3 hi = 1.055 * pow(max(c, vec3(0.0)), vec3(0.4166667)) - 0.055;
  return clamp(mix(lo, hi, step(vec3(0.0031308), c)), 0.0, 1.0);
}
void main() {
  vec2 vUv = vStq.xy / vStq.z;
  gl_FragColor = vec4(toDisplay(texture2D(uMap, vUv).rgb), 1.0);
}
`;

const GLOW_FRAG = `
uniform float uTime;
uniform float uLamp;
uniform float uStill;
uniform vec3 uColor;
varying vec2 vUv;
varying float vPhase;
void main() {
  float d = length(vUv - 0.5);
  float core = smoothstep(0.14, 0.0, d);
  float halo = smoothstep(0.5, 0.0, d);
  float pulse = mix(1.0, 0.86 + 0.14 * sin(uTime * 1.1 + vPhase), 1.0 - uStill);
  float a = (core * 0.22 + halo * 0.42) * pulse * uLamp;
  gl_FragColor = vec4(uColor, a);
}
`;

const DESK_GLOW_FRAG = `
uniform float uTime;
uniform float uDesk;
uniform float uStill;
uniform vec3 uColor;
varying vec2 vUv;
varying float vPhase;
void main() {
  float d = length(vUv - 0.5);
  float core = smoothstep(0.12, 0.0, d);
  float halo = smoothstep(0.5, 0.02, d);
  float pulse = mix(1.0, 0.9 + 0.1 * sin(uTime * 1.1 + vPhase), 1.0 - uStill);
  float a = (core * 0.12 + halo * 0.22) * pulse * uDesk;
  gl_FragColor = vec4(uColor, a);
}
`;

const HAZE_FRAG = `
uniform float uLamp;
varying vec2 vUv;
void main() {
  float d = length(vUv - 0.5);
  float rim = smoothstep(0.5, 0.18, d) * smoothstep(0.0, 0.26, d);
  gl_FragColor = vec4(vec3(1.0, 0.94, 0.8), rim * 0.2 * uLamp);
}
`;

const SPARK_VERT = `
attribute float aPhase;
attribute float aSize;
attribute float aKind;
attribute float aStir;
uniform float uTime;
uniform float uStill;
uniform float uHeight;
varying float vPhase;
varying float vKind;
varying float vStir;
void main() {
  vPhase = aPhase;
  vKind = aKind;
  vStir = aStir;
  vec3 p = position;
  float move = 1.0 - uStill;
  p.x += sin(uTime * 0.18 + aPhase) * 0.045 * move;
  p.y += sin(uTime * 0.13 + aPhase * 1.37) * 0.034 * move;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(aSize * projectionMatrix[1][1] * uHeight * 0.5 / max(0.001, -mv.z), 1.0, 64.0);
}
`;

const SPARK_FRAG = `
uniform float uTime;
uniform float uLamp;
uniform float uStill;
varying float vPhase;
varying float vKind;
varying float vStir;
void main() {
  vec2 q = gl_PointCoord - vec2(0.5);
  float d = length(q);
  if (d > 0.5) discard;
  float isTiny = 1.0 - step(0.5, vKind);
  float isLarge = step(1.5, vKind);
  float isMed = 1.0 - isTiny - isLarge;
  float cross = smoothstep(0.07, 0.0, abs(q.x)) * smoothstep(0.5, 0.2, abs(q.y));
  cross += smoothstep(0.07, 0.0, abs(q.y)) * smoothstep(0.5, 0.2, abs(q.x));
  float crisp = max(smoothstep(0.22, 0.0, d), cross);
  float mote = smoothstep(0.5, 0.02, d);
  float bokeh = smoothstep(0.5, 0.08, d) * 0.62 + smoothstep(0.16, 0.0, d) * 0.5;
  float shape = crisp * isTiny + mote * isMed + bokeh * isLarge;
  float twinkle = mix(0.8, 0.28 + 0.72 * (0.5 + 0.5 * sin(uTime * (0.9 + vKind * 0.45) + vPhase)), 1.0 - uStill);
  float stirred = mix(twinkle, 1.0, vStir);
  vec3 col = mix(vec3(1.0, 0.95, 0.78), vec3(1.0, 0.86, 0.58), isLarge);
  gl_FragColor = vec4(col, shape * stirred * uLamp * (1.0 + vStir * 0.8));
}
`;

const STEAM_FRAG = `
uniform float uTime;
varying vec2 vUv;
void main() {
  float y = clamp(vUv.y, 0.0, 1.0);
  float x0 = vUv.x - 0.5 + sin(y * 7.5 + uTime * 1.3) * 0.1 * y;
  float x1 = vUv.x - 0.42 + sin(y * 5.0 - uTime * 0.9 + 1.4) * 0.08 * y;
  float w = mix(0.05, 0.2, y);
  float a = smoothstep(w, w * 0.25, abs(x0));
  a += smoothstep(w * 0.8, w * 0.2, abs(x1)) * 0.65;
  a *= smoothstep(0.0, 0.18, y) * smoothstep(1.0, 0.45, y);
  gl_FragColor = vec4(vec3(0.95, 0.94, 0.92), a * 0.55);
}
`;

const BEACON_FRAG = `
uniform float uTime;
uniform float uStill;
varying vec2 vUv;
void main() {
  float d = length(vUv - 0.5);
  float core = smoothstep(0.16, 0.0, d);
  float halo = smoothstep(0.5, 0.05, d);
  float p = fract(uTime * 0.85);
  float blink = smoothstep(0.0, 0.05, p) * smoothstep(0.22, 0.08, p);
  blink = mix(max(blink, 0.62), 1.0, uStill);
  float a = (core + halo * 0.45) * blink;
  gl_FragColor = vec4(vec3(1.0, 0.16, 0.1), a);
}
`;

export type SceneHandle = {
  resize: (width: number, height: number, dpr: number) => void;
  pointer: (phase: 'down' | 'move' | 'up' | 'cancel', id: number, x: number, y: number) => void;
  setVisible: (next: boolean) => void;
  setOnScreen: (next: boolean) => void;
  setReduced: (next: boolean) => void;
  setMood: (name: MoodName) => void;
  setDrawer: (open: boolean) => void;
  noteNav: (which: 'about' | 'projects') => void;
  sampleSparks: () => { held: boolean; time: number; x: number; y: number };
};

function weakGpu(): boolean {
  try {
    const probe = new OffscreenCanvas(16, 16);
    const gl = probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) ?? '') : '';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|Microsoft Basic Render|Mali-4|Adreno \(TM\) [345]\d\d|Intel\(R\) HD Graphics|GMA/i.test(name);
  } catch {
    return false;
  }
}

function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
}

function roomXY(u: number, v: number): [number, number] {
  return [(u - 0.5) * ROOM_W, (0.5 - v) * ROOM_H];
}

function plateMaterial(
  frag: string,
  uniforms: ShaderMaterial['uniforms'],
  transparent: boolean,
  vert: string = PLATE_VERT,
) {
  return new ShaderMaterial({
    uniforms,
    vertexShader: vert,
    fragmentShader: frag,
    transparent,
    depthWrite: !transparent,
    toneMapped: false,
  });
}

function canvasOf(source: CanvasImageSource, w: number, h: number) {
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2d');
  ctx.drawImage(source, 0, 0, w, h);
  return canvas;
}

/** Copy opaque RGB into neighboring clear texels so linear filtering cannot pull a fringe. Alpha stays 0. */
function bleedStraight(canvas: OffscreenCanvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const image = ctx.getImageData(0, 0, w, h);
  const src = image.data;
  let solid = new Uint8Array(w * h);
  const rgb = new Uint8ClampedArray(w * h * 4);
  for (let p = 0; p < w * h; p++) {
    const i = p * 4;
    rgb[i] = src[i]!;
    rgb[i + 1] = src[i + 1]!;
    rgb[i + 2] = src[i + 2]!;
    solid[p] = src[i + 3]! > 200 ? 1 : 0;
  }
  for (let pass = 0; pass < 2; pass++) {
    const next = solid.slice();
    const nextRgb = new Uint8ClampedArray(rgb);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const p = y * w + x;
        if (solid[p]) continue;
        const neighbors = [p + 1, p - 1, p + w, p - w];
        for (const n of neighbors) {
          if (!solid[n]) continue;
          next[p] = 1;
          nextRgb[p * 4] = rgb[n * 4]!;
          nextRgb[p * 4 + 1] = rgb[n * 4 + 1]!;
          nextRgb[p * 4 + 2] = rgb[n * 4 + 2]!;
          break;
        }
      }
    }
    solid = next;
    rgb.set(nextRgb);
  }
  for (let p = 0; p < w * h; p++) {
    const i = p * 4;
    if (src[i + 3]! > 16) continue;
    src[i] = rgb[i]!;
    src[i + 1] = rgb[i + 1]!;
    src[i + 2] = rgb[i + 2]!;
  }
  ctx.putImageData(image, 0, 0);
}

function smear(source: ImageBitmap, padX: number, padY: number) {
  const w = source.width;
  const h = source.height;
  const canvas = new OffscreenCanvas(w + padX * 2, h + padY * 2);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2d');
  ctx.drawImage(source, padX, padY);
  ctx.drawImage(source, 0, 0, 1, h, 0, padY, padX, h);
  ctx.drawImage(source, w - 1, 0, 1, h, padX + w, padY, padX, h);
  ctx.drawImage(source, 0, 0, w, 1, padX, 0, w, padY);
  ctx.drawImage(source, 0, h - 1, w, 1, padX, padY + h, w, padY);
  ctx.drawImage(source, 0, 0, 1, 1, 0, 0, padX, padY);
  ctx.drawImage(source, w - 1, 0, 1, 1, padX + w, 0, padX, padY);
  ctx.drawImage(source, 0, h - 1, 1, 1, 0, padY + h, padX, padY);
  ctx.drawImage(source, w - 1, h - 1, 1, 1, padX + w, padY + h, padX, padY);
  return canvas;
}

function texOf(canvas: OffscreenCanvas) {
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.premultiplyAlpha = false;
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearFilter;
  tex.wrapS = ClampToEdgeWrapping;
  tex.wrapT = ClampToEdgeWrapping;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

async function fetchBitmap(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('asset');
  return createImageBitmap(await res.blob());
}

function screenQuad(corner: Corner, z: number) {
  const keys: (keyof Corner)[] = ['tl', 'tr', 'br', 'bl'];
  const pos: number[] = [];
  for (const key of keys) {
    const [x, y] = roomXY(corner[key][0], corner[key][1]);
    pos.push(x, y, z);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.computeBoundingSphere();
  return geo;
}

/** Homography weights so a flat quad keeps straight texture lines. */
function projectiveQ(pts: [number, number][], uvs: [number, number][]): number[] {
  const n = 8;
  const M: number[][] = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = pts[i]!;
    const [u, v] = uvs[i]!;
    M.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u]);
    M.push([0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  }
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let row = col + 1; row < n; row++) {
      if (Math.abs(M[row]![col]!) > Math.abs(M[pivot]![col]!)) pivot = row;
    }
    const swap = M[col]!;
    M[col] = M[pivot]!;
    M[pivot] = swap;
    const div = M[col]![col] || 1;
    for (let c = col; c <= n; c++) M[col]![c] = M[col]![c]! / div;
    for (let row = 0; row < n; row++) {
      if (row === col) continue;
      const f = M[row]![col]!;
      if (f === 0) continue;
      for (let c = col; c <= n; c++) M[row]![c] = M[row]![c]! - f * M[col]![c]!;
    }
  }
  const h6 = M[6]![n]!;
  const h7 = M[7]![n]!;
  return pts.map(([x, y]) => h6 * x + h7 * y + 1);
}

function laptopQuad(corner: Corner, z: number) {
  const keys: (keyof Corner)[] = ['tl', 'tr', 'br', 'bl'];
  const uvs: [number, number][] = [
    [0, 1],
    [1, 1],
    [1, 0],
    [0, 0],
  ];
  const pts: [number, number][] = [];
  const pos: number[] = [];
  for (const key of keys) {
    const [x, y] = roomXY(corner[key][0], corner[key][1]);
    pts.push([x, y]);
    pos.push(x, y, z);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uvs.flat(), 2));
  geo.setAttribute('aQ', new Float32BufferAttribute(projectiveQ(pts, uvs), 1));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.computeBoundingSphere();
  return geo;
}

function hotPlate(u: number, v: number, su: number, sv: number, z: number) {
  const [x, y] = roomXY(u, v);
  const geo = new PlaneGeometry(su * ROOM_W, sv * ROOM_H);
  const mesh = new Mesh(
    geo,
    new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }),
  );
  mesh.position.set(x, y, z);
  mesh.frustumCulled = false;
  return mesh;
}

function spriteGeo(points: { x: number; y: number; z: number; s: number; phase: number }[]) {
  const pos: number[] = [];
  const uv: number[] = [];
  const phase: number[] = [];
  const index: number[] = [];
  for (let i = 0; i < points.length; i++) {
    const p = points[i]!;
    const h = p.s * 0.5;
    const b = i * 4;
    const corners = [
      [p.x - h, p.y + h],
      [p.x + h, p.y + h],
      [p.x + h, p.y - h],
      [p.x - h, p.y - h],
    ];
    for (const c of corners) {
      pos.push(c[0]!, c[1]!, p.z);
      phase.push(p.phase);
    }
    uv.push(0, 1, 1, 1, 1, 0, 0, 0);
    index.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geo.setAttribute('aPhase', new Float32BufferAttribute(phase, 1));
  geo.setIndex(index);
  geo.computeBoundingSphere();
  return geo;
}

function tag(mesh: Mesh, id: HotId, label: string) {
  mesh.userData = { id, label } satisfies Hot;
  return mesh;
}

export async function start(opts: {
  canvas: HTMLCanvasElement | OffscreenCanvas;
  width: number;
  height: number;
  dpr: number;
  reduced: boolean;
  small: boolean;
  mood: MoodName | null;
  pinned: boolean;
  onReady: () => void;
  onFail: () => void;
  onHover: (id: string | null, label: string) => void;
  onSelect: (id: string) => void;
  onMood: (name: MoodName) => void;
  /** Whole seconds until the next light, or null while the light is held. Called only when it changes. */
  onMoodLeft: (seconds: number | null) => void;
}): Promise<SceneHandle> {
  const roomUrl = new URL('./assets/room-fg.webp', import.meta.url).href;
  const cityUrl = new URL('./assets/window-bg.webp', import.meta.url).href;
  const tailUrl = new URL('./assets/sheltie-tail.webp', import.meta.url).href;
  const blinkUrl = new URL('./assets/sheltie-face-blink.webp', import.meta.url).href;
  const smileUrl = new URL('./assets/sheltie-face-smile.webp', import.meta.url).href;
  const [roomBmp, cityBmp, tailBmp, blinkBmp, smileBmp] = await Promise.all([
    fetchBitmap(roomUrl),
    fetchBitmap(cityUrl),
    fetchBitmap(tailUrl),
    fetchBitmap(blinkUrl),
    fetchBitmap(smileUrl),
  ]);
  const roomCanvas = canvasOf(roomBmp, roomBmp.width, roomBmp.height);
  bleedStraight(roomCanvas);
  const roomTex = texOf(roomCanvas);
  const tailCanvas = canvasOf(tailBmp, tailBmp.width, tailBmp.height);
  bleedStraight(tailCanvas);
  const tailTex = texOf(tailCanvas);
  tailBmp.close();
  const blinkCanvas = canvasOf(blinkBmp, blinkBmp.width, blinkBmp.height);
  bleedStraight(blinkCanvas);
  const blinkTex = texOf(blinkCanvas);
  blinkBmp.close();
  const smileCanvas = canvasOf(smileBmp, smileBmp.width, smileBmp.height);
  bleedStraight(smileCanvas);
  const smileTex = texOf(smileCanvas);
  smileBmp.close();
  const cityPxW = cityBmp.width;
  const cityPxH = cityBmp.height;
  const padX = Math.round(cityPxW * 0.18);
  const padY = Math.round(cityPxH * 0.12);
  const cityTex = texOf(smear(cityBmp, padX, padY));
  roomBmp.close();
  cityBmp.close();

  const moodName: MoodName = opts.mood ?? 'rainy';
  const moodW = [0, 0, 0, 0];
  const moodTarget = [0, 0, 0, 0];
  moodW[MOODS.indexOf(moodName)] = 1;
  moodTarget[MOODS.indexOf(moodName)] = 1;

  const moodUniform = { value: moodW.slice() as [number, number, number, number] };
  const timeUniform = { value: 0 };
  const sparkTime = { value: 0 };
  const lampUniform = { value: 1 };
  const deskUniform = { value: 0.78 };
  const stillUniform = { value: opts.reduced ? 1 : 0 };
  const sparkHeight = { value: Math.max(2, opts.height) };

  const roomMat = plateMaterial(
    ROOM_FRAG,
    { uMap: { value: roomTex }, uMood: moodUniform, uDesk: deskUniform },
    false,
    ROOM_VERT,
  );
  roomMat.side = DoubleSide;
  const cityMat = plateMaterial(CITY_FRAG, { uMap: { value: cityTex }, uMood: moodUniform }, false);
  const glassMat = plateMaterial(GLASS_FRAG, { uMood: moodUniform, uTime: timeUniform }, true);
  glassMat.depthWrite = false;
  glassMat.depthTest = true;

  const screens = createScreens(opts.small);
  const screenMat = (map: typeof screens.monitor) => {
    const mat = new ShaderMaterial({
      uniforms: { uMap: { value: map } },
      vertexShader: PLATE_VERT,
      fragmentShader: SCREEN_FRAG,
      transparent: false,
      depthTest: true,
      depthWrite: true,
      toneMapped: false,
      side: DoubleSide,
    });
    return mat;
  };

  const rect = coords.windowBgRect;
  const winU = rect[0] + rect[2] * 0.5;
  const winV = rect[1] + rect[3] * 0.5;
  const [winX, winY] = roomXY(winU, winV);
  const cityW = rect[2] * ROOM_W * BG_S * ((cityPxW + padX * 2) / cityPxW);
  const cityH = rect[3] * ROOM_H * BG_S * ((cityPxH + padY * 2) / cityPxH);

  const scene = new Scene();
  const camera = new PerspectiveCamera(40, 1, 0.1, 20);
  const bg = new Group();
  bg.position.set(winX * BG_S, winY * BG_S, BG_Z);
  const city = new Mesh(new PlaneGeometry(cityW, cityH), cityMat);
  city.frustumCulled = false;
  bg.add(city);

  const projectBg = (u: number, v: number) => {
    const [x, y] = roomXY(u, v);
    return [x * BG_S - bg.position.x, y * BG_S - bg.position.y] as const;
  };

  const beaconMat = new ShaderMaterial({
    uniforms: { uTime: timeUniform, uStill: stillUniform },
    vertexShader: PLATE_VERT,
    fragmentShader: BEACON_FRAG,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false,
    side: DoubleSide,
  });
  const beacon = new Mesh(new PlaneGeometry(0.09, 0.09), beaconMat);
  const tip = projectBg(coords.tokyoTowerTip[0], coords.tokyoTowerTip[1]);
  beacon.position.set(tip[0], tip[1], 0.03);
  beacon.frustumCulled = false;
  beacon.renderOrder = 2;
  bg.add(beacon);

  const towerHot = new Mesh(
    new PlaneGeometry(0.22, 0.72),
    new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }),
  );
  const towerMid = projectBg(coords.tokyoTowerTip[0], coords.tokyoTowerTip[1] + 0.16);
  towerHot.position.set(towerMid[0], towerMid[1], 0.04);
  towerHot.frustumCulled = false;
  bg.add(tag(towerHot, 'tower', 'Tokyo Tower'));

  const konbiniHot = new Mesh(
    new PlaneGeometry(0.42, 0.36),
    new MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }),
  );
  const store = projectBg(coords.konbiniCenter[0], coords.konbiniCenter[1]);
  konbiniHot.position.set(store[0], store[1], 0.05);
  konbiniHot.frustumCulled = false;
  bg.add(tag(konbiniHot, 'konbini', 'Konbini'));
  scene.add(bg);

  const glass = new Mesh(new PlaneGeometry(rect[2] * ROOM_W * GLASS_S * 1.08, rect[3] * ROOM_H * GLASS_S * 1.08), glassMat);
  glass.position.set(winX * GLASS_S, winY * GLASS_S, GLASS_Z);
  glass.frustumCulled = false;
  glass.renderOrder = 3;
  scene.add(glass);

  const room = new Mesh(new PlaneGeometry(ROOM_W, ROOM_H), roomMat);
  room.frustumCulled = false;
  room.renderOrder = 4;

  const monitor = new Mesh(screenQuad(coords.monitorScreen, -0.004), screenMat(screens.monitor));
  monitor.frustumCulled = false;
  monitor.renderOrder = 2;
  room.add(tag(monitor, 'monitor', 'Projects'));

  const laptopMat = new ShaderMaterial({
    uniforms: { uMap: { value: screens.laptop } },
    vertexShader: LAPTOP_VERT,
    fragmentShader: LAPTOP_FRAG,
    transparent: false,
    depthTest: true,
    depthWrite: true,
    toneMapped: false,
    side: DoubleSide,
  });
  const laptop = new Mesh(laptopQuad(coords.laptopScreen, -0.004), laptopMat);
  laptop.frustumCulled = false;
  laptop.renderOrder = 2;
  room.add(tag(laptop, 'laptop', 'Projects'));

  const [imgW, imgH] = faceCoords.imageSize;
  const { x: facePx, y: facePy, w: facePw, h: facePh } = faceCoords.faceRect;
  const [faceL, faceTop] = roomXY(facePx / imgW, facePy / imgH);
  const [faceR, faceBot] = roomXY((facePx + facePw) / imgW, (facePy + facePh) / imgH);
  const faceGeo = new BufferGeometry();
  faceGeo.setAttribute(
    'position',
    new Float32BufferAttribute([faceL, faceBot, 0, faceR, faceBot, 0, faceL, faceTop, 0, faceR, faceTop, 0], 3),
  );
  faceGeo.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2));
  faceGeo.setIndex([0, 1, 2, 2, 1, 3]);
  const faceMat = (map: ReturnType<typeof texOf>) => {
    const mat = plateMaterial(ROOM_FRAG, { uMap: { value: map }, uMood: moodUniform, uDesk: deskUniform }, false, ROOM_VERT);
    mat.side = DoubleSide;
    return mat;
  };
  const blinkMesh = new Mesh(faceGeo, faceMat(blinkTex));
  const smileMesh = new Mesh(faceGeo, faceMat(smileTex));
  for (const mesh of [blinkMesh, smileMesh]) {
    mesh.position.set(0, 0, 0.002);
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    room.add(mesh);
  }

  const tailDu = tailCoords.tailRect[2];
  const tailDv = tailCoords.tailRect[3];
  const tailW = tailDu * ROOM_W;
  const tailH = tailDv * ROOM_H;
  const tailGeo = new PlaneGeometry(tailW, tailH);
  const [pivotLx, pivotLy] = tailCoords.tailPivotLocal;
  tailGeo.translate((0.5 - pivotLx) * tailW, (pivotLy - 0.5) * tailH, 0);
  const tailMat = new ShaderMaterial({
    uniforms: { uMap: { value: tailTex }, uMood: moodUniform, uDesk: deskUniform },
    vertexShader: ROOM_VERT,
    fragmentShader: ROOM_FRAG,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    toneMapped: false,
    side: DoubleSide,
  });
  const tail = new Mesh(tailGeo, tailMat);
  const [tailX, tailY] = roomXY(tailCoords.tailPivot[0], tailCoords.tailPivot[1]);
  tail.position.set(tailX, tailY, 0.002);
  tail.frustumCulled = false;
  tail.renderOrder = 5;
  room.add(tail);
  scene.add(room);

  const syncFace = (t: number, still: boolean) => {
    const smile = !still && (sheltieHot || performance.now() < smileUntil);
    const blink = !still && !smile && t % 4.5 < 0.15;
    smileMesh.visible = smile;
    blinkMesh.visible = blink;
  };
  syncFace(0, true);

  const mug = hotPlate(coords.mugSteamAnchor[0], coords.mugSteamAnchor[1] + 0.02, 0.07, 0.09, 0.012);
  mug.renderOrder = 6;
  scene.add(tag(mug, 'mug', 'Mug'));

  const sheltie = hotPlate(coords.sheltieCenter[0], coords.sheltieCenter[1], 0.09, 0.16, 0.016);
  sheltie.renderOrder = 6;
  scene.add(tag(sheltie, 'sheltie', 'Alice'));

  const glowMat = new ShaderMaterial({
    uniforms: {
      uTime: timeUniform,
      uLamp: lampUniform,
      uStill: stillUniform,
      uColor: { value: [1, 0.9, 0.72] },
    },
    vertexShader: VERT,
    fragmentShader: GLOW_FRAG,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false,
    side: DoubleSide,
  });
  const bulbs = coords.fairyBulbs.map((p, i) => {
    const [x, y] = roomXY(p[0], p[1]);
    return { x, y, z: 0.02, s: 0.086, phase: i * 0.55 };
  });
  const glow = new Mesh(spriteGeo(bulbs), glowMat);
  glow.frustumCulled = false;
  glow.renderOrder = 7;
  scene.add(glow);

  const deskGlowMat = new ShaderMaterial({
    uniforms: {
      uTime: timeUniform,
      uDesk: deskUniform,
      uStill: stillUniform,
      uColor: { value: [1, 0.86, 0.62] },
    },
    vertexShader: VERT,
    fragmentShader: DESK_GLOW_FRAG,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false,
    side: DoubleSide,
  });
  const [lx, ly] = roomXY(coords.lampGlowAnchor[0], coords.lampGlowAnchor[1]);
  const deskGlow = new Mesh(
    spriteGeo([
      { x: lx, y: ly, z: 0.025, s: 0.56, phase: 0.2 },
      { x: lx, y: ly + 0.015, z: 0.024, s: 0.82, phase: 1.4 },
    ]),
    deskGlowMat,
  );
  deskGlow.frustumCulled = false;
  deskGlow.renderOrder = 7;
  scene.add(deskGlow);

  const lampHit = hotPlate(coords.lampGlowAnchor[0], coords.lampGlowAnchor[1] - 0.02, 0.09, 0.14, 0.02);
  lampHit.renderOrder = 6;
  scene.add(tag(lampHit, 'lamp', 'Desk lamp'));

  // Head, shoulders, and chair. Kept clear of the monitor, the laptop, the lamp, and the sheltie.
  const ryota = hotPlate(0.66, 0.53, 0.26, 0.5, 0.022);
  ryota.renderOrder = 6;
  scene.add(tag(ryota, 'ryota', 'About Me'));

  const hazeMat = new ShaderMaterial({
    uniforms: { uLamp: lampUniform },
    vertexShader: VERT,
    fragmentShader: HAZE_FRAG,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false,
    side: DoubleSide,
  });
  const windowHaze = new Mesh(new PlaneGeometry(2.35, 2.45), hazeMat);
  windowHaze.position.set(winX, winY, 0.02);
  windowHaze.frustumCulled = false;
  windowHaze.renderOrder = 6;
  scene.add(windowHaze);

  const sparkMat = new ShaderMaterial({
    uniforms: {
      uTime: sparkTime,
      uLamp: lampUniform,
      uStill: stillUniform,
      uHeight: sparkHeight,
    },
    vertexShader: SPARK_VERT,
    fragmentShader: SPARK_FRAG,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false,
  });
  const sparkRich = !opts.small;
  const sparkLarge = sparkRich ? 24 : 12;
  const sparkMed = sparkRich ? 62 : 30;
  const sparkTiny = sparkRich ? 104 : 54;
  const sparkCount = sparkLarge + sparkMed + sparkTiny;
  const sparkHomeX = new Float32Array(sparkCount);
  const sparkHomeY = new Float32Array(sparkCount);
  const sparkOffX = new Float32Array(sparkCount);
  const sparkOffY = new Float32Array(sparkCount);
  const sparkVelX = new Float32Array(sparkCount);
  const sparkVelY = new Float32Array(sparkCount);
  const sparkPos = new Float32Array(sparkCount * 3);
  const sparkPhase = new Float32Array(sparkCount);
  const sparkSize = new Float32Array(sparkCount);
  const sparkKind = new Float32Array(sparkCount);
  const sparkStir = new Float32Array(sparkCount);
  const sparkAnchors: UV[] = [...coords.fairyBulbs, coords.lampGlowAnchor];
  const unit = (i: number, salt: number) => {
    const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  const clearOfScreens = (u: number, v: number) => {
    const face = u > 0.27 && u < 0.39 && v > 0.62 && v < 0.78;
    const monitor = u > 0.24 && u < 0.54 && v > 0.42 && v < 0.75;
    const laptop = u > 0.11 && u < 0.29 && v > 0.58 && v < 0.9;
    if (!face && !monitor && !laptop) return [u, v] as const;
    return [u < 0.4 ? Math.min(u, 0.2) : Math.max(u, 0.58), Math.min(v, 0.34)] as const;
  };
  let sparkN = 0;
  const pushSpark = (u: number, v: number, s: number, k: number, i: number) => {
    const cleared = clearOfScreens(Math.min(0.98, Math.max(0.02, u)), Math.min(0.72, Math.max(0.015, v)));
    const [x, y] = roomXY(cleared[0], cleared[1]);
    sparkHomeX[sparkN] = x;
    sparkHomeY[sparkN] = y;
    sparkPos[sparkN * 3] = x;
    sparkPos[sparkN * 3 + 1] = y;
    sparkPos[sparkN * 3 + 2] = 0.032;
    sparkPhase[sparkN] = i * 0.73;
    sparkSize[sparkN] = s;
    sparkKind[sparkN] = k;
    sparkN += 1;
  };
  for (let i = 0; i < sparkLarge; i++) {
    const anchor = sparkAnchors[i % sparkAnchors.length]!;
    pushSpark(anchor[0] + (unit(i, 1) - 0.5) * 0.1, anchor[1] + (unit(i, 2) - 0.5) * 0.06, 0.046 + unit(i, 3) * 0.04, 2, i);
  }
  for (let i = 0; i < sparkMed; i++) {
    const anchor = sparkAnchors[Math.floor(unit(i, 5) * sparkAnchors.length)]!;
    const near = unit(i, 4) < 0.66;
    pushSpark(
      near ? anchor[0] + (unit(i, 6) - 0.5) * 0.22 : 0.04 + unit(i, 6) * 0.92,
      near ? anchor[1] + (unit(i, 7) - 0.5) * 0.12 : 0.02 + unit(i, 7) * 0.5,
      0.02 + unit(i, 8) * 0.014,
      1,
      100 + i,
    );
  }
  for (let i = 0; i < sparkTiny; i++) {
    const anchor = sparkAnchors[Math.floor(unit(i, 10) * sparkAnchors.length)]!;
    const near = unit(i, 9) < 0.42;
    pushSpark(
      near ? anchor[0] + (unit(i, 11) - 0.5) * 0.28 : 0.03 + unit(i, 11) * 0.94,
      near ? anchor[1] + (unit(i, 12) - 0.5) * 0.14 : 0.02 + unit(i, 12) * 0.58,
      0.008 + unit(i, 13) * 0.008,
      0,
      200 + i,
    );
  }
  const sparkGeo = new BufferGeometry();
  const sparkPosAttr = new BufferAttribute(sparkPos, 3);
  const sparkStirAttr = new BufferAttribute(sparkStir, 1);
  sparkPosAttr.setUsage(DynamicDrawUsage);
  sparkStirAttr.setUsage(DynamicDrawUsage);
  sparkGeo.setAttribute('position', sparkPosAttr);
  sparkGeo.setAttribute('aPhase', new BufferAttribute(sparkPhase, 1));
  sparkGeo.setAttribute('aSize', new BufferAttribute(sparkSize, 1));
  sparkGeo.setAttribute('aKind', new BufferAttribute(sparkKind, 1));
  sparkGeo.setAttribute('aStir', sparkStirAttr);
  const sparks = new Points(sparkGeo, sparkMat);
  sparks.frustumCulled = false;
  sparks.renderOrder = 7;
  scene.add(sparks);

  const [mx, my] = roomXY(coords.mugSteamAnchor[0], coords.mugSteamAnchor[1]);
  const steamMat = new ShaderMaterial({
    uniforms: { uTime: timeUniform },
    vertexShader: PLATE_VERT,
    fragmentShader: STEAM_FRAG,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: DoubleSide,
  });
  const steam = new Mesh(new PlaneGeometry(0.16, 0.28), steamMat);
  steam.position.set(mx, my + 0.16, 0.03);
  steam.frustumCulled = false;
  steam.renderOrder = 8;
  scene.add(steam);

  const pickables = [monitor, laptop, mug, sheltie, lampHit, ryota, konbiniHot, towerHot];
  const raycaster = new Raycaster();
  const ndc = new Vector2();

  const weak = weakGpu();
  let viewW = opts.width;
  let viewH = opts.height;
  let pixelRatio = opts.dpr;
  let dprCap = Math.min(opts.dpr || 1, weak || opts.small ? 1.35 : 2);
  let reduced = opts.reduced;
  let drawerOpen = false;
  let sparkElapsed = 0;
  let visible = true;
  let onScreen = true;
  let alive = true;
  let running = false;
  let raf = 0;
  let last = 0;
  let elapsed = 0;
  let samples = 0;
  let slow = 0;
  let tuned = false;
  let shown: MoodName = moodName;
  let moodHoldStart = performance.now();
  let moodLeft: number | null = null;
  let hoverId: HotId | null = null;
  let wag = 0;
  let wagPhase = 0;
  let sheltieHot = false;
  let smileUntil = 0;
  let wagUntil = 0;
  let lampOn = 1;
  let lampNow = 0.78;
  let lampClock = performance.now();
  const pet = (seconds: number) => {
    const until = performance.now() + seconds * 1000;
    smileUntil = until;
    wagUntil = until;
  };
  const setLamp = (on: boolean) => {
    const next = on ? 1 : 0;
    if (lampOn === next) return;
    lampOn = next;
    screens.lamp(on);
    if (reduced || !running) {
      lampNow = lampOn * 0.78;
      deskUniform.value = lampNow;
      renderFrame(0, false);
    }
  };
  let panX = 0;
  let panY = 0;
  let velX = 0;
  let velY = 0;
  let targetX = 0;
  let targetY = 0;
  let framed = false;
  let wasNarrow = false;
  let limits: Limits = {
    fov: 40,
    minX: 0,
    maxX: 0,
    minY: 0,
    maxY: 0,
    visW: ROOM_W,
    visH: ROOM_H,
    narrow: false,
    restX: 0,
    restY: 0,
  };

  const renderer = new WebGLRenderer({
    canvas: opts.canvas,
    antialias: !weak && !opts.small,
    alpha: false,
    premultipliedAlpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setClearColor(0x24180f, 1);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = 0;

  const drag: { id: number; x: number; y: number; panX: number; panY: number; moved: boolean } = {
    id: -1,
    x: 0,
    y: 0,
    panX: 0,
    panY: 0,
    moved: false,
  };
  let dragging = false;
  let pointerLive = false;
  let pointerWX = 0;
  let pointerWY = 0;
  let pointerPX = 0;
  let pointerPY = 0;
  let pointerHas = false;

  function noteSparkPointer(phase: 'down' | 'move' | 'up' | 'cancel', x: number, y: number) {
    if (phase === 'cancel' || viewW < 2 || viewH < 2) {
      pointerLive = false;
      return;
    }
    const nx = (x / viewW) * 2 - 1;
    const ny = -((y / viewH) * 2 - 1);
    const depth = (CAM_Z - 0.032) / CAM_Z;
    pointerWX = panX + nx * limits.visW * 0.5 * depth;
    pointerWY = panY + ny * limits.visH * 0.5 * depth;
    pointerLive = true;
  }

  function restSparks() {
    for (let i = 0; i < sparkCount; i++) {
      sparkOffX[i] = 0;
      sparkOffY[i] = 0;
      sparkVelX[i] = 0;
      sparkVelY[i] = 0;
      sparkStir[i] = 0;
      sparkPos[i * 3] = sparkHomeX[i] ?? 0;
      sparkPos[i * 3 + 1] = sparkHomeY[i] ?? 0;
    }
    sparkPosAttr.needsUpdate = true;
    sparkStirAttr.needsUpdate = true;
  }

  function stirSparks(dt: number) {
    const damp = Math.exp(-4.2 * dt);
    const fade = Math.exp(-3.2 * dt);
    let pvx = 0;
    let pvy = 0;
    if (pointerLive) {
      if (pointerHas) {
        const inv = 1 / dt;
        pvx = (pointerWX - pointerPX) * inv;
        pvy = (pointerWY - pointerPY) * inv;
      }
      pointerPX = pointerWX;
      pointerPY = pointerWY;
      pointerHas = true;
    } else pointerHas = false;
    const reach = 0.5;
    const reach2 = reach * reach;
    for (let i = 0; i < sparkCount; i++) {
      const hx = sparkHomeX[i] ?? 0;
      const hy = sparkHomeY[i] ?? 0;
      let ox = sparkOffX[i] ?? 0;
      let oy = sparkOffY[i] ?? 0;
      let vx = sparkVelX[i] ?? 0;
      let vy = sparkVelY[i] ?? 0;
      let stir = sparkStir[i] ?? 0;
      if (pointerLive) {
        const dx = pointerWX - (hx + ox);
        const dy = pointerWY - (hy + oy);
        const d2 = dx * dx + dy * dy;
        if (d2 < reach2) {
          const d = Math.sqrt(d2);
          const infl = 1 - d / reach;
          const push = infl * infl;
          const inv = d > 0.001 ? 1 / d : 0;
          vx += (pvx * 0.42 + dx * inv * 0.9 + -dy * inv * 0.55) * push;
          vy += (pvy * 0.42 + dy * inv * 0.9 + dx * inv * 0.55) * push;
          const stirred = stir + (1 - stir) * push * 1.4;
          stir = stirred > 1 ? 1 : stirred;
        }
      }
      vx += -ox * 16 * dt;
      vy += -oy * 16 * dt;
      vx *= damp;
      vy *= damp;
      ox += vx * dt;
      oy += vy * dt;
      if (ox > 0.2) ox = 0.2;
      else if (ox < -0.2) ox = -0.2;
      if (oy > 0.16) oy = 0.16;
      else if (oy < -0.16) oy = -0.16;
      stir *= fade;
      sparkOffX[i] = ox;
      sparkOffY[i] = oy;
      sparkVelX[i] = vx;
      sparkVelY[i] = vy;
      sparkStir[i] = stir;
      sparkPos[i * 3] = hx + ox;
      sparkPos[i * 3 + 1] = hy + oy;
    }
    sparkPosAttr.needsUpdate = true;
    sparkStirAttr.needsUpdate = true;
  }

  function layout(): Limits {
    const aspect = viewW / Math.max(viewH, 1);
    const narrow = viewW <= 520 && viewH > viewW;
    // Slightly wider than the old cover, then the rest pose sits on the bottom edge so the tail is in frame.
    const cover = narrow ? 1.018 : 1.032;
    const edge = 0.004;
    const roomAspect = ROOM_W / ROOM_H;
    let visW: number;
    let visH: number;
    if (aspect > roomAspect) {
      visW = ROOM_W / cover;
      visH = visW / aspect;
    } else {
      visH = ROOM_H / cover;
      visW = visH * aspect;
    }
    const fov = (2 * Math.atan(visH / (2 * CAM_Z)) * 180) / Math.PI;
    const minX = -Math.max(0, (ROOM_W - visW) / 2 - edge);
    const maxX = Math.max(0, (ROOM_W - visW) / 2 - edge);
    const minY = -Math.max(0, (ROOM_H - visH) / 2 - edge);
    const maxY = Math.max(0, (ROOM_H - visH) / 2 - edge);
    const tailU = tailCoords.tailRect[0] - 0.014;
    const tailX = (tailU - 0.5) * ROOM_W;
    const restX = narrow ? clamp(tailX + visW / 2, minX, maxX) : 0;
    const restY = minY;
    return { fov, minX, maxX, minY, maxY, visW, visH, narrow, restX, restY };
  }

  function applyLayout(snap: boolean) {
    limits = layout();
    camera.fov = limits.fov;
    camera.aspect = viewW / Math.max(viewH, 1);
    camera.updateProjectionMatrix();
    if (!framed || limits.narrow !== wasNarrow) {
      targetX = limits.restX;
      targetY = limits.restY;
      if (snap || !framed) {
        panX = targetX;
        panY = targetY;
        velX = 0;
        velY = 0;
      }
    }
    targetX = clamp(targetX, limits.minX, limits.maxX);
    targetY = clamp(targetY, limits.minY, limits.maxY);
    panX = clamp(panX, limits.minX, limits.maxX);
    panY = clamp(panY, limits.minY, limits.maxY);
    framed = true;
    wasNarrow = limits.narrow;
  }

  function placeCamera() {
    camera.position.set(panX, panY, CAM_Z);
    camera.lookAt(panX, panY, 0);
  }

  function spring(dt: number, snap: boolean) {
    if (snap || reduced) {
      panX = targetX;
      panY = targetY;
      velX = 0;
      velY = 0;
      return;
    }
    const omega = limits.narrow ? 12 : 8;
    const zeta = 0.88;
    const ax = (targetX - panX) * omega * omega - velX * 2 * zeta * omega;
    const ay = (targetY - panY) * omega * omega - velY * 2 * zeta * omega;
    velX += ax * dt;
    velY += ay * dt;
    panX = clamp(panX + velX * dt, limits.minX, limits.maxX);
    panY = clamp(panY + velY * dt, limits.minY, limits.maxY);
  }

  function blendMood(dt: number, snap: boolean) {
    const k = snap ? 1 : 1 - Math.exp(-1.7 * dt);
    for (let i = 0; i < 4; i++) moodW[i] = (moodW[i] ?? 0) + ((moodTarget[i] ?? 0) - (moodW[i] ?? 0)) * k;
    moodUniform.value = [moodW[0] ?? 0, moodW[1] ?? 0, moodW[2] ?? 0, moodW[3] ?? 0];
    lampUniform.value = 0.45 * moodUniform.value[0] + 0.75 * moodUniform.value[1] + 1 * moodUniform.value[2] + 1 * moodUniform.value[3];
  }

  function blendLamp(_dt: number, snap: boolean) {
    const now = performance.now();
    const wall = Math.min(0.25, Math.max(0, (now - lampClock) / 1000));
    lampClock = now;
    const k = snap ? 1 : 1 - Math.exp(-5 * (wall || 0.016));
    lampNow += (lampOn * 0.78 - lampNow) * k;
    deskUniform.value = lampNow;
  }

  function resize() {
    if (viewW < 2 || viewH < 2) return;
    const ratio = Math.min(pixelRatio || 1, dprCap);
    renderer.setPixelRatio(ratio);
    renderer.setSize(viewW, viewH, false);
    sparkHeight.value = Math.max(2, viewH) * ratio;
    applyLayout(reduced);
  }

  function renderFrame(dt: number, animate: boolean) {
    if (animate) elapsed += Math.min(dt, 0.05);
    const still = reduced || !animate;
    stillUniform.value = still ? 1 : 0;
    if (!still) timeUniform.value = elapsed;
    if (!still && !drawerOpen) {
      sparkElapsed += Math.min(dt, 0.05);
      sparkTime.value = sparkElapsed;
    }
    const wagTarget = !still && (sheltieHot || performance.now() < wagUntil) ? 1 : 0;
    const step = Math.max(dt, 0.016);
    wag += (wagTarget - wag) * (1 - Math.exp(-16 * step));
    if (still) {
      tail.rotation.z = 0;
    } else {
      const hz = 3.2 + wag * 5;
      wagPhase += Math.min(dt, 0.05) * hz * Math.PI * 2;
      tail.rotation.z = Math.sin(wagPhase) * (0.1 + wag * 0.16);
    }
    syncFace(elapsed, still);
    screens.tick(elapsed, still);
    if (!opts.pinned && !reduced && performance.now() - moodHoldStart >= MOOD_HOLD_MS) {
      applyMood(nextMood(shown));
    }
    noteMoodLeft();
    blendMood(Math.max(dt, 0.016), reduced || (!animate && elapsed === 0));
    blendLamp(Math.max(dt, 0.016), reduced || (!animate && elapsed === 0));
    if (!still && !drawerOpen) stirSparks(Math.max(dt, 0.016));
    spring(Math.max(dt, 0.016), reduced);
    placeCamera();
    renderer.render(scene, camera);
  }

  function syncLoop() {
    const should = alive && !reduced && visible && onScreen;
    if (should && !running) {
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    } else if (!should && running) {
      running = false;
      cancelAnimationFrame(raf);
    }
  }

  function tick(now: number) {
    if (!running) return;
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    renderFrame(dt, true);
    if (!tuned) {
      samples += 1;
      if (samples > 15 && dt > 0.034) slow += 1;
      if (samples >= 45) {
        tuned = true;
        if (slow > 20 && renderer.getPixelRatio() > 1) {
          dprCap = 1;
          resize();
        }
      }
    }
  }

  function pick(px: number, py: number): Hot | null {
    if (viewW < 2 || viewH < 2) return null;
    ndc.set((px / viewW) * 2 - 1, -((py / viewH) * 2 - 1));
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(pickables, false);
    const hot = hits[0]?.object.userData as Hot | undefined;
    return hot?.id ? hot : null;
  }

  function setHover(hot: Hot | null) {
    const id = hot?.id ?? null;
    if (id === hoverId) return;
    const was = hoverId;
    hoverId = id;
    if (id === 'sheltie') {
      sheltieHot = true;
      pet(1);
    } else if (was === 'sheltie') {
      sheltieHot = false;
      smileUntil = performance.now() + 1000;
      wagUntil = performance.now() + 1000;
    }
    opts.onHover(id, hot?.label ?? '');
    if (id && id !== 'lamp' && id !== 'ryota') screens.focus(id);
    if (reduced || !running) renderFrame(0, false);
  }

  function pointer(phase: 'down' | 'move' | 'up' | 'cancel', id: number, x: number, y: number) {
    noteSparkPointer(phase, x, y);
    const nx = viewW > 2 ? (x / viewW) * 2 - 1 : 0;
    const ny = viewH > 2 ? -((y / viewH) * 2 - 1) : 0;
    if (!limits.narrow && !reduced && phase !== 'cancel') {
      const reachX = (limits.maxX - limits.minX) * 0.5 * 0.85;
      const reachY = (limits.maxY - limits.minY) * 0.5 * 0.75;
      targetX = clamp(limits.restX + nx * reachX, limits.minX, limits.maxX);
      targetY = clamp(limits.restY + ny * reachY, limits.minY, limits.maxY);
    }
    if (phase === 'down') {
      dragging = true;
      drag.id = id;
      drag.x = x;
      drag.y = y;
      drag.panX = targetX;
      drag.panY = targetY;
      drag.moved = false;
      setHover(pick(x, y));
      return;
    }
    if (phase === 'move' && !(dragging && id === drag.id)) {
      setHover(pick(x, y));
      if (reduced || !running) renderFrame(0, false);
      return;
    }
    if (!dragging || id !== drag.id) return;
    if (phase === 'move') {
      if (Math.hypot(x - drag.x, y - drag.y) > 10) drag.moved = true;
      if (limits.narrow) {
        const scaleX = (limits.visW / viewW) * 1.45;
        const scaleY = limits.visH / viewH;
        targetX = clamp(drag.panX - (x - drag.x) * scaleX, limits.minX, limits.maxX);
        targetY = clamp(drag.panY + (y - drag.y) * scaleY, limits.minY, limits.maxY);
      }
      setHover(pick(x, y));
      if (reduced || !running) renderFrame(0, false);
      return;
    }
    const moved = drag.moved;
    dragging = false;
    if (!alive || phase === 'cancel' || moved) return;
    const hot = pick(x, y);
    setHover(hot);
    if (!hot) return;
    if (hot.id === 'lamp') {
      setLamp(lampOn === 0);
      return;
    }
    if (hot.id === 'ryota') {
      opts.onSelect('ryota');
      return;
    }
    if (hot.id === 'sheltie') pet(1);
    screens.select(hot.id);
    opts.onSelect(hot.id);
  }

  function noteMoodLeft() {
    const cycling = !opts.pinned && !reduced;
    const left = cycling ? Math.max(1, Math.ceil((MOOD_HOLD_MS - (performance.now() - moodHoldStart)) / 1000)) : null;
    if (left === moodLeft) return;
    moodLeft = left;
    opts.onMoodLeft(left);
  }

  function applyMood(name: MoodName) {
    for (let i = 0; i < 4; i++) moodTarget[i] = 0;
    moodTarget[MOODS.indexOf(name)] = 1;
    shown = name;
    moodHoldStart = performance.now();
    if (name === 'night') setLamp(true);
    opts.onMood(name);
    screens.mood(name);
    if (reduced || !running) renderFrame(0, false);
  }

  opts.canvas.addEventListener(
    'webglcontextlost',
    (event) => {
      event.preventDefault();
      alive = false;
      syncLoop();
      opts.onFail();
    },
    { once: true },
  );

  resize();
  placeCamera();
  await new Promise((resolve) => setTimeout(resolve, 0));
  if (alive) {
    renderFrame(0, false);
    opts.onReady();
    opts.onMood(shown);
    syncLoop();
  }

  return {
    resize(width, height, dpr) {
      viewW = width;
      viewH = height;
      pixelRatio = dpr;
      resize();
      if (reduced || !running) renderFrame(0, false);
    },
    pointer,
    setVisible(next) {
      visible = next;
      syncLoop();
    },
    setOnScreen(next) {
      onScreen = next;
      syncLoop();
    },
    setReduced(next) {
      if (next !== reduced) moodHoldStart = performance.now();
      reduced = next;
      if (reduced) restSparks();
      if (reduced) {
        syncLoop();
        renderFrame(0, false);
      } else syncLoop();
    },
    setMood(name) {
      applyMood(name);
    },
    setDrawer(open) {
      drawerOpen = open;
      pointerHas = false;
    },
    noteNav(which) {
      screens.nav(which);
      if (reduced || !running) renderFrame(0, false);
    },
    sampleSparks() {
      let x = 0;
      let y = 0;
      const step = Math.max(1, Math.floor(sparkCount / 6));
      for (let i = 0; i < sparkCount; i += step) {
        x += sparkPos[i * 3] ?? 0;
        y += sparkPos[i * 3 + 1] ?? 0;
      }
      return { held: drawerOpen, time: sparkTime.value, x, y };
    },
  };
}
