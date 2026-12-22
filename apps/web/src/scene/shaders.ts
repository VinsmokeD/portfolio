import { BASE, EDGE, HALF, TOP } from "./lattice.ts";

const f = (n: number) => n.toFixed(4);

const HEAD = `#version 300 es
precision highp float;
precision highp int;
`;

/** Everything a light and a surface need to know. Shared by the wood, the floor and the air, so they always agree. */
const WORLD = `
uniform vec3 uEye;
uniform vec3 uLightPos[2];
uniform vec3 uLightCol[2];
uniform float uLightSize[2];
uniform float uLightReach[2]; // 0 = the sun: parallel enough, never fades
uniform vec3 uSkyLow, uSkyMid, uSkyHigh, uSunGlow;
uniform vec3 uDusk; // the last warm light on the horizon
uniform float uSunHaze;
uniform float uSkyFall; // how quickly the horizon's colour gives way to the sky's
uniform vec3 uAmbient;
uniform vec3 uBounce;
uniform float uThrough; // 1 = lamps are shuttered: they only show what gets past the screen
uniform float uWall;  // 1 = the screen is a window in a dark wall, 0 = it stands free
uniform sampler2D tPanel, tWing, tNoise;

// How much light passes the screen at q (on its plane), blurred over a disc of radius r.
float openAt(vec2 q, float r) {
  float px = max(r * 2.0 * 60.0, 1.0);
  float lod = log2(px);
  float inPanel = step(abs(q.x), ${f(HALF + 0.84)});
  float a = 1.0 - textureLod(tPanel, vec2(q.x / 17.0667 + 0.5, q.y / 17.0667), lod).r;
  float b = 1.0 - textureLod(tWing, vec2(abs(q.x) - ${f(HALF + 0.84)}, q.y - ${f(BASE)}), max(lod, 0.0)).r;
  float hole = mix(b, a, inPanel);
  float e = r + 0.02;
  float inside = smoothstep(-e, e, ${f(EDGE)} - abs(q.x)) * smoothstep(-e, e, ${f(TOP)} - q.y) * smoothstep(-e, e, q.y - ${f(BASE)} * (1.0 - inPanel));
  return hole * inside;
}

float past(vec2 q) { // free-standing screen: outside its frame light passes
  return 1.0 - step(abs(q.x), ${f(EDGE + 0.84)}) * step(q.y, ${f(TOP + 0.6)});
}

// Light arriving at p from light i, after the screen. Soft shadows: the further from the screen, the wider.
vec3 lightAt(int i, vec3 p, float extra) {
  vec3 l = uLightPos[i] - p;
  float d2 = dot(l, l);
  vec3 c = uLightCol[i];
  if (uLightReach[i] > 0.0) { float k = uLightReach[i]; c *= k * k / (d2 + k * k * 0.25); }
  if (p.z * uLightPos[i].z < 0.0) {
    float t = p.z / (p.z - uLightPos[i].z);
    vec2 q = p.xy + l.xy * t;
    c *= max(openAt(q, uLightSize[i] * t + extra), past(q) * (1.0 - uWall) * (1.0 - uThrough));
  } else {
    c *= 1.0 - uThrough;
  }
  return c;
}

// How much of the horizon's warm light lies in this direction: most of it to the right, past the way out.
float dusk(vec3 d) {
  float a = 0.5 + 0.5 * dot(normalize(d.xz + vec2(1e-5)), vec2(0.35, -0.937));
  return 0.3 + 0.7 * pow(a, 6.0);
}

vec3 sky(vec3 d) {
  float h = max(d.y, 0.0);
  // Horizon colour, then pale air, then the open sky. Blending the first and last directly would turn purple.
  vec3 c = mix(uSkyMid, uSkyHigh, 1.0 - exp(-h * uSkyFall));
  c = mix(uSkyLow, c, 1.0 - exp(-h * uSkyFall * 3.2));
  // Turquoise, then gold, then amber, as it is after sunset. Gold in between keeps the blend clean.
  float w = dusk(d);
  c = mix(c, uDusk * vec3(0.12, 0.92, 1.55), exp(-h * 7.0) * 0.62 * w);
  c = mix(c, uDusk * vec3(1.05, 0.78, 0.3), exp(-h * 16.0) * 0.8 * w);
  c = mix(c, uDusk * vec3(1.1, 0.5, 0.16), exp(-h * 40.0) * 0.85 * w);
  vec3 s = normalize(uLightPos[0]);
  float a = max(dot(d, s), 0.0);
  c = mix(c, uSunGlow, clamp(pow(a, 14.0) * 0.35 + pow(a, 90.0) * 0.6, 0.0, 1.0) * uSunHaze);
  return c + uSunGlow * uSunHaze * pow(a, 420.0) * 2.2;
}

vec4 noise(vec2 p) { return texture(tNoise, p); }
`;

const GGX = `
float ggx(vec3 n, vec3 v, vec3 l, float rough) {
  vec3 h = normalize(v + l);
  float a = rough * rough;
  float nh = max(dot(n, h), 0.0), nl = max(dot(n, l), 0.0), nv = max(dot(n, v), 0.03);
  float d = nh * nh * (a * a - 1.0) + 1.0;
  float k = a * 0.5;
  float g = 1.0 / ((nv * (1.0 - k) + k) * (nl * (1.0 - k) + k));
  float fr = 0.045 + 0.955 * pow(1.0 - max(dot(v, h), 0.0), 5.0);
  return a * a / (3.14159 * d * d) * g * 0.25 * fr * nl;
}
// A surface that turns within one pixel shines over a wider angle. Without this, round edges sparkle.
float calm(vec3 n, float rough) {
  vec3 x = dFdx(n), y = dFdy(n);
  float a = rough * rough;
  return sqrt(sqrt(min(a * a + min(0.5 * (dot(x, x) + dot(y, y)), 0.35), 1.0)));
}
`;

/* ------------------------------------------------------------------ textures, drawn once at the start */

/** Four tiling gradient noises, each twice as fine as the one before. Wood, stone, cloud and water all read from it. */
export const noiseFrag = `${HEAD}
in vec2 vUv;
out vec4 o;
uint hash(uvec3 p) {
  uint h = p.x * 1664525u + p.y * 1013904223u + p.z * 2654435761u;
  h ^= h >> 16u; h *= 2246822519u; h ^= h >> 13u; h *= 3266489917u; h ^= h >> 16u;
  return h;
}
vec2 lean(ivec2 c, int cells, int seed) {
  float a = float(hash(uvec3((c % cells + cells) % cells, seed)) & 65535u) / 65536.0 * 6.2831853;
  return vec2(cos(a), sin(a));
}
float grad(vec2 p, int cells, int seed) {
  vec2 i = floor(p), f = p - i;
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  ivec2 c = ivec2(i);
  float a = dot(lean(c, cells, seed), f);
  float b = dot(lean(c + ivec2(1, 0), cells, seed), f - vec2(1.0, 0.0));
  float e = dot(lean(c + ivec2(0, 1), cells, seed), f - vec2(0.0, 1.0));
  float g = dot(lean(c + ivec2(1, 1), cells, seed), f - vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(e, g, u.x), u.y);
}
float layers(int cells, int seed) {
  float sum = 0.0, amp = 1.0;
  for (int i = 0; i < 5; i++) {
    if (cells > 256) break;
    sum += grad(vUv * float(cells), cells, seed + i * 7) * amp;
    cells *= 2;
    amp *= 0.55;
  }
  return clamp(0.5 + sum * 0.62, 0.0, 1.0);
}
void main() { o = vec4(layers(8, 1), layers(16, 2), layers(32, 3), layers(64, 4)); }`;

/** The clouds over the half of the sky the screen looks out on: cover, moonlight that reaches them, thin edges. */
export const cloudFrag = `${HEAD}
in vec2 vUv;
uniform sampler2D tNoise;
uniform vec3 uMoon;
out vec4 o;
float cover(vec2 q) {
  q = vec2(q.x * 0.94 + q.y * 0.34, q.y * 0.94 - q.x * 0.34);
  vec2 warp = texture(tNoise, q * 0.017 + 0.4).rg - 0.5;
  q += warp * 1.1;
  float n = texture(tNoise, q * vec2(0.0062, 0.019) + vec2(0.13, 0.31)).r * 0.5;
  n += texture(tNoise, q * vec2(0.019, 0.047) + 0.17).r * 0.25;
  n += texture(tNoise, q * vec2(0.034, 0.075) + 0.61).g * 0.15;
  n += texture(tNoise, q * vec2(0.07, 0.13)).b * 0.1;
  return n;
}
void main() {
  float y = max(vUv.y * vUv.y, 0.0006);
  float a = (vUv.x - 0.5) * 3.14159265, c = sqrt(1.0 - y * y);
  vec3 d = vec3(sin(a) * c, y, -cos(a) * c);
  vec2 q = d.xz / (y + 0.075) * 2.2, m = uMoon.xz / (uMoon.y + 0.075) * 2.2;
  float edge = 0.515 + 0.05 * smoothstep(0.12, 0.5, y);
  float n = cover(q);
  float body = smoothstep(edge, edge + 0.2, n);
  vec2 to = m - q;
  to /= max(length(to), 1.0);
  float shade = 0.0;
  for (int i = 1; i <= 4; i++) shade += smoothstep(edge, edge + 0.2, cover(q + to * float(i) * 0.55));
  float thin = 1.0 - smoothstep(edge, edge + 0.24, n);
  float haze = smoothstep(0.48, 0.74, texture(tNoise, q * vec2(0.009, 0.05) + 0.8).g) * 0.16;
  o = vec4(max(body, haze * (1.0 - body)) * smoothstep(0.004, 0.05, y), exp(-shade * 0.75), thin, 1.0);
}`;

/* ------------------------------------------------------------------ the wood */

const PLACE = `
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNor;
layout(location=2) in vec4 iA;
layout(location=3) in vec4 iB;
uniform mat4 uViewProj;
uniform int uKind; // 0 spindle, 1 bead, 2 beam
`;

export const woodVert = `${HEAD}${PLACE}
out vec3 vPos;
out vec3 vNor;
out vec3 vLocal;
flat out vec4 vInfo; // axis, inlay, seed, kind
flat out vec3 vSize;
void main() {
  vec3 p, n;
  if (uKind == 2) {
    p = iA.xyz + aPos * vec3(iA.w, iB.x, iB.y);
    n = aNor;
    vSize = vec3(iA.w, iB.x, iB.y);
    vLocal = aPos * vSize;
    vInfo = vec4(iA.w > iB.x ? 0.0 : 1.0, 0.0, iB.z, 2.0);
  } else {
    vec3 q = vec3(aPos.x * iB.y, aPos.y * iB.x, aPos.z * iB.y);
    vec3 m = normalize(vec3(aNor.x / iB.y, aNor.y / iB.x, aNor.z / iB.y));
    if (iA.w < 0.5) { q = vec3(q.y, -q.x, q.z); m = vec3(m.y, -m.x, m.z); }
    p = iA.xyz + q;
    n = m;
    vLocal = aPos;
    vSize = vec3(iB.xy, 0.0);
    vInfo = vec4(iA.w, iB.z, iB.w, float(uKind));
  }
  vPos = p;
  vNor = n;
  gl_Position = uViewProj * vec4(p, 1.0);
}`;

export const maskFrag = `${HEAD}
out vec4 o;
void main() { o = vec4(1.0); }`;

export const woodFrag = `${HEAD}${WORLD}${GGX}
in vec3 vPos;
in vec3 vNor;
in vec3 vLocal;
flat in vec4 vInfo;
flat in vec3 vSize;
uniform vec3 uRun, uRunCol;   // the light that runs the maze
uniform vec3 uFillDir, uFill; // a soft light on the side the camera is on
uniform float uDetail;
out vec4 o;

// One plank, cut or turned from a trunk that grows along y. Year rings are real circles around its heart, so a
// turned piece shows the ovals and a beam the long lines that such cuts show.
struct Timber { vec3 color; float height; float gloss; };
Timber walnutAt(vec3 q, float seed, float ringsPerUnit, float heart) {
  float a0 = seed * 39.0;
  vec2 c = vec2(cos(a0), sin(a0)) * heart;
  vec4 slow = noise(vec2(q.y * 0.045 + seed * 5.1, seed * 9.7 + (q.x + q.z) * 0.05));
  vec2 bent = q.xz - c + (slow.rg - 0.5) * 0.42;
  float across = q.x * 0.8 + q.z;
  vec4 fibre = noise(vec2(q.y * 0.16 + seed * 7.3, across * 2.1 + seed * 3.1));
  vec4 pore = noise(vec2(q.y * 0.42 + seed * 2.3, across * 6.5 + seed));
  float r = length(bent) * ringsPerUnit + (fibre.r - 0.5) * 1.1;
  float t = fract(r), w = fwidth(r);
  float late = smoothstep(0.18, 0.86, t) * (1.0 - smoothstep(0.9, 1.0, t));
  late = mix(late, 0.42, clamp(w * 1.6 - 0.3, 0.0, 1.0));
  float fine = mix(0.5, fibre.b * 0.55 + pore.b * 0.45, uDetail);
  float holes = smoothstep(0.56, 0.7, pore.a) * (0.35 + 0.65 * late) * uDetail;
  vec3 pale = mix(vec3(0.36, 0.185, 0.084), vec3(0.27, 0.115, 0.05), slow.b);
  vec3 deep = mix(vec3(0.075, 0.031, 0.0145), vec3(0.11, 0.042, 0.018), slow.g);
  vec3 col = mix(pale, deep, clamp(late * 0.72 + (0.5 - fine) * 1.5 + (0.5 - slow.r) * 0.8 + 0.06, 0.0, 1.0));
  col *= 1.0 - holes * 0.36;
  col *= 0.8 + 0.42 * fract(seed * 13.7);
  return Timber(col, fine * 0.6 - holes * 0.9 - late * 0.25, 1.0 - holes * 0.6);
}

Timber boneAt(vec3 q, float seed) {
  float across = q.x * 0.8 + q.z;
  vec4 a = noise(vec2(q.y * 0.07 + seed * 4.0, across * 0.9 + seed * 2.0));
  vec4 b = noise(vec2(q.y * 0.6 + seed, across * 5.0 + seed * 8.0));
  float line = mix(0.5, a.b * 0.5 + b.g * 0.5, uDetail);
  vec3 col = mix(vec3(0.74, 0.58, 0.38), vec3(0.93, 0.85, 0.69), smoothstep(0.26, 0.56, line * 0.6 + a.r * 0.4));
  float pits = smoothstep(0.64, 0.74, b.a) * uDetail;
  col *= 1.0 - pits * 0.35;
  return Timber(col, line * 0.4 - pits * 0.5, 1.0);
}

float inside(float d) { float w = max(fwidth(d), 1e-4); return 1.0 - smoothstep(-w, w, d); }

void main() {
  vec3 n = normalize(vNor);
  vec3 v = normalize(uEye - vPos);
  float ao = 1.0;
  float bone = vInfo.y;
  float ebony = 0.0;
  vec3 q; // the piece with its grain along y
  Timber m;
  if (vInfo.w > 1.5) {
    vec3 e = vSize * 0.5 - abs(vLocal);
    vec3 s = sign(vLocal);
    vec3 r = s * smoothstep(0.045, 0.0, e);
    bool lying = vInfo.x < 0.5;
    bool edgeOn = !lying && abs(n.x) > 0.5;
    bool flat_ = abs(n.z) > 0.5 || edgeOn;
    q = lying ? vLocal.yxz : vLocal;
    m = walnutAt(q, vInfo.z, 7.0, 0.9 + vInfo.z);
    if (flat_) {
      // The face of the frame: a moulding along both edges, and a band of bone and ebony let into the middle.
      float side = lying ? vLocal.y : edgeOn ? vLocal.z : vLocal.x;
      float run = lying ? vLocal.x : vLocal.y;
      float half_ = (lying ? vSize.y : edgeOn ? vSize.z : vSize.x) * 0.5;
      float a = abs(side);
      float g = (a - (half_ - 0.105)) / 0.022;
      float groove = exp(-g * g);
      r += (lying ? vec3(0.0, 1.0, 0.0) : edgeOn ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0)) * sign(side) * -g * groove * 1.1;
      ao *= 1.0 - groove * 0.6;
      float px = fwidth(run) + fwidth(side);
      float close = 1.0 - smoothstep(0.05, 0.16, px);
      float band = inside(a - 0.098);
      float edge = inside(abs(a - 0.088) - 0.0085);
      float cell = abs(fract(run / 0.26) - 0.5) * 0.26;
      float gem = inside(cell * 0.72 + a - 0.062) * (1.0 - inside(cell * 0.72 + a - 0.02));
      ebony = band;
      bone = max(edge, mix(0.3, gem, close)) * band;
      ao *= 1.0 - 0.35 * exp(-pow((a - 0.106) / 0.012, 2.0));
    }
    n = normalize(n + r * 0.9);
  } else {
    q = vec3(vLocal.x * vSize.y, vLocal.y * vSize.x, vLocal.z * vSize.y);
    m = walnutAt(q, vInfo.z, 13.0, 0.05 + 0.22 * fract(vInfo.z * 7.7));
    if (vInfo.w < 0.5) {
      float d = min(vLocal.y, 1.0 - vLocal.y);
      ao = mix(0.35, 1.0, smoothstep(0.06, 0.2, d));
      float deep = bone > 0.5 ? smoothstep(0.112, 0.142, length(vLocal.xz)) : smoothstep(0.036, 0.066, length(vLocal.xz));
      ao *= 0.42 + 0.58 * deep; // the turned grooves
    } else {
      // A fine line cut around the middle of every joint.
      float ring = exp(-pow(vLocal.y / 0.035, 2.0));
      ao = 0.86 * (1.0 - ring * 0.5);
    }
  }
  vec3 base = mix(m.color, vec3(0.012, 0.009, 0.008), ebony);
  float height = m.height;
  if (bone > 0.001) {
    Timber b = boneAt(q, vInfo.z);
    base = mix(base, b.color, bone);
    height = mix(height, b.height, bone);
  }
  // The grain is cut into the surface, not painted on it.
  vec3 dx = dFdx(vPos), dy = dFdy(vPos);
  vec3 r1 = cross(dy, n), r2 = cross(n, dx);
  float det = dot(dx, r1);
  vec3 slope = (r1 * dFdx(height) + r2 * dFdy(height)) * sign(det) / max(abs(det), 1e-7);
  float reachPx = length(dx) + length(dy);
  vec3 fineN = normalize(n - slope * 0.011 * uDetail * (1.0 - smoothstep(0.012, 0.06, reachPx)));

  float rough = calm(n, mix(0.46, 0.36, bone) + (0.5 - m.gloss) * -0.05);
  float coat = calm(n, 0.2);
  vec3 c = vec3(0.0), sp = vec3(0.0);
  for (int i = 0; i < 2; i++) {
    vec3 L = uLightPos[i] - vPos;
    float d2 = dot(L, L);
    vec3 l = L / sqrt(d2);
    vec3 e = uLightCol[i];
    if (uLightReach[i] > 0.0) { float k = uLightReach[i]; e *= k * k / (d2 + k * k * 0.25); }
    float nl = dot(fineN, l);
    c += e * max(nl, 0.0) / 3.14159;
    // Bone lets a little light through, so its shaded side is never dead.
    c += e * bone * pow(clamp(0.5 - 0.5 * nl, 0.0, 1.0), 2.0) * vec3(0.05, 0.034, 0.022) * (1.0 - ebony);
    // A light behind the piece would draw a hard white line around it. Let it fade towards the outline instead.
    float rim = mix(1.0, smoothstep(0.0, 0.55, dot(n, v)), smoothstep(0.2, -0.3, dot(v, l)));
    sp += e * (ggx(fineN, v, l, rough) * 0.7 + ggx(n, v, l, coat) * 0.4 * m.gloss) * rim;
  }
  // The sky through the back, the floor's bounce from below, the room everywhere.
  float back = 0.5 - 0.5 * n.z;
  c += mix(uSkyLow, uSkyHigh, 0.35) * back * back * 0.42 * uWall;
  c += uDusk * back * back * exp(-vPos.y * 0.2) * 0.22 * uWall;
  c += uBounce * (0.5 - 0.5 * n.y) * (0.25 + 0.75 * exp(-vPos.y * 0.12)) * (0.4 + 0.6 * smoothstep(-0.4, 0.8, n.z));
  c += uAmbient;
  c += uFill * max(dot(fineN, uFillDir), 0.0);
  sp += uFill * (ggx(fineN, v, uFillDir, rough) * 2.2 + ggx(n, v, uFillDir, coat) * 1.1);
  // The polish mirrors the room above and, at a glance, the sky behind: the line of light on any backlit rail.
  vec3 r = reflect(-v, n);
  float fres = 0.04 + 0.96 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
  sp += sky(vec3(r.x, abs(r.y), r.z)) * min(fres, 0.32) * smoothstep(0.1, -0.5, r.z) * 0.5 * uWall;

  vec3 R = uRun - vPos;
  float rd = dot(R, R);
  vec3 rl = R / sqrt(rd + 1e-4);
  vec3 re = uRunCol / (0.12 + rd * rd * 0.55 + rd * 0.5);
  c += re * (max(dot(fineN, rl), 0.0) * 0.8 + 0.1);
  sp += re * 1.6 * ggx(n, v, rl, rough);

  vec3 col = (base * c + sp) * ao;
  o = vec4(col / (1.0 + dot(col, vec3(0.3, 0.5, 0.2)) * 0.5), 1.0); // compressed so edges resolve cleanly
}`;

/* ------------------------------------------------- floor, sky and wall, one full-screen pass */

export const screenVert = `${HEAD}
out vec2 vUv;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.99999, 1.0);
}`;

const RAY = `
uniform vec3 uRight, uUp, uForward;
uniform vec4 uLens; // tanX, tanY, shiftX, shiftY
vec3 rayAt(vec2 uv) {
  vec2 q = (uv * 2.0 - 1.0 - uLens.zw) * uLens.xy;
  return normalize(uForward + uRight * q.x + uUp * q.y);
}
`;

export const roomFrag = `${HEAD}${WORLD}${GGX}${RAY}
in vec2 vUv;
uniform sampler2D tMirror;
uniform float uMirror;   // 1 = this pass draws the mirror image itself
uniform float uMirrorOn;
uniform float uFade;
out vec4 o;

uniform sampler2D tCloud;
const float SHORE = -11.0; // the terrace outside ends here
const float SEA = -3.2;    // and the water lies this far below it

// The screen's shadow, sampled over a disc so that its edges are round and even.
vec3 softLight(int i, vec3 p, float turn) {
  if (p.z * uLightPos[i].z >= 0.0) return lightAt(i, p, 0.0);
  float t = p.z / (p.z - uLightPos[i].z);
  float r = uLightSize[i] * abs(t) * 0.8;
  vec3 sum = vec3(0.0);
  vec3 save = p;
  for (int k = 0; k < 6; k++) {
    float a = float(k) * 2.39996 + turn, m = sqrt((float(k) + 0.5) / 6.0) * r / max(1.0 - abs(t), 0.2);
    p = save + vec3(cos(a) * m, 0.0, sin(a) * m);
    vec3 l = uLightPos[i] - p;
    float u = p.z / (p.z - uLightPos[i].z);
    vec2 q = p.xy + l.xy * u;
    sum += vec3(max(openAt(q, r * 0.42), past(q) * (1.0 - uWall) * (1.0 - uThrough)));
  }
  vec3 l = uLightPos[i] - save;
  vec3 c = uLightCol[i];
  if (uLightReach[i] > 0.0) { float k = uLightReach[i]; c *= k * k / (dot(l, l) + k * k * 0.25); }
  return c * sum / 6.0;
}

vec3 ground(vec3 p, vec3 d, float dist) {
  // Polished limestone slabs, each from another part of the block.
  vec2 size = vec2(4.2, 3.0);
  vec2 slab = p.xz / size;
  slab.x += step(1.0, mod(slab.y, 2.0)) * 0.5;
  vec2 id = floor(slab), fr = fract(slab);
  vec2 off = min(fr, 1.0 - fr) * size;
  float w = fwidth(p.x) + fwidth(p.z);
  float far = exp(-dist * 0.03);
  float rnd = fract(sin(dot(id, vec2(12.98, 78.23))) * 43758.5);
  float rnd2 = fract(rnd * 71.7);
  vec2 q = (rnd2 > 0.5 ? p.xz : p.zx) + rnd * 37.0;
  vec4 a = noise(q * 0.031);
  vec4 b = noise(q * 0.21);
  vec4 e = noise(q * 0.93);
  // The joint is a shallow worn valley, and chipped here and there.
  float chip = (b.a - 0.5) * 0.03 + (e.g - 0.5) * 0.02;
  float gap = min(off.x, off.y) + chip;
  float joint = 1.0 - smoothstep(0.012, 0.03 + w, gap);
  float worn = 1.0 - smoothstep(0.02, 0.14 + w, gap);
  // Veins: thin where the slow noise crosses its middle, broken up by the fast one.
  float v1 = abs(noise(q * 0.052 + (b.rg - 0.5) * 0.05).g - 0.5);
  float vein = (1.0 - smoothstep(0.0, 0.014 + w * 0.12, v1)) * smoothstep(0.36, 0.66, a.b) / (1.0 + w * 9.0);
  float shells = smoothstep(0.6, 0.72, e.a) * smoothstep(0.44, 0.6, a.b);
  float tone = 0.74 + 0.62 * (a.r - 0.5) + 0.42 * (b.g - 0.5) + 0.24 * (e.b - 0.5) * far + 0.17 * (rnd - 0.5);
  vec3 base = mix(vec3(0.5, 0.4, 0.29), vec3(0.44, 0.39, 0.33), rnd2) * tone;
  base = mix(base, base * vec3(1.1, 0.9, 0.7), smoothstep(0.5, 0.7, a.g) * 0.28); // iron stains
  base = mix(base, vec3(0.6, 0.53, 0.43), vein * 0.5);
  base = mix(base, vec3(0.6, 0.53, 0.42), shells * 0.07 * far);
  base *= 1.0 - joint * 0.78 * far;
  vec2 tilt = (vec2(b.b, b.r) - 0.5) * 0.035 + (vec2(e.r, e.g) - 0.5) * 0.022 * far;
  tilt += sign(fr - 0.5) * (off.x < off.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0)) * worn * 0.16 * far;
  tilt += (vec2(rnd, rnd2) - 0.5) * 0.008; // no two slabs lie quite level
  vec3 n = normalize(vec3(tilt.x, 1.0, tilt.y));
  float rough = clamp(0.3 + 0.5 * (b.r - 0.5) + 0.3 * (e.b - 0.5) + 0.12 * a.g + joint * 0.4 + worn * 0.1, 0.16, 0.9);
  vec3 v = -d;
  vec3 c = uAmbient * 1.4;
  vec3 sp = vec3(0.0);
  for (int i = 0; i < 2; i++) {
    if (dot(uLightCol[i], vec3(1.0)) <= 0.0) continue;
    vec3 l = normalize(uLightPos[i] - p);
    vec3 e2 = softLight(i, p, 0.6);
    c += e2 * max(dot(n, l), 0.0) / 3.14159;
    sp += e2 * ggx(n, v, l, calm(n, max(rough, 0.3))) * 0.6;
  }
  float open = p.z < 0.0 ? 1.0 : exp(-p.z * 0.16);
  c += (mix(uSkyLow, uSkyHigh, 0.5) * 0.3 + uDusk * 0.09) * open * uWall;
  sp /= 1.0 + dot(sp, vec3(0.3, 0.5, 0.2)) * 0.6; // a sheen, never a glitter
  vec3 col = base * c * (1.0 - 0.45 * worn * far) + sp;
  if (uMirrorOn > 0.5) {
    float fres = 0.05 + 0.8 * pow(1.0 - max(-d.y, 0.0), 4.0);
    vec2 uv = vUv + n.xz * vec2(0.4, 0.7);
    float lod = 0.8 + rough * 5.6 + joint * 1.5;
    vec3 m = textureLod(tMirror, uv, lod).rgb * 0.6 + textureLod(tMirror, uv, lod + 1.4).rgb * 0.4;
    m = m / max(1.0 - dot(m, vec3(0.3, 0.5, 0.2)) * 0.5, 0.05);
    col += m * fres * (1.0 - joint * 0.8);
  }
  return col;
}

// The moon with its dark plains, and high cloud lit by it. All of it takes its color from the sky, so it goes out with it.
vec3 heavens(vec3 d) {
  vec3 c = sky(d);
  vec3 s = normalize(uLightPos[0]);
  float a = max(dot(d, s), 0.0);
  if (d.y > 0.0 && d.z < 0.0) {
    vec4 k = textureLod(tCloud, vec2(atan(d.x, -d.z) / 3.14159265 + 0.5, sqrt(d.y)), 0.0);
    float low = exp(-d.y * 7.0);
    vec3 lit = uSunGlow * vec3(0.8, 0.95, 1.1) * (0.012 + 0.2 * pow(a, 7.0) + 0.9 * pow(a, 50.0)) * (0.15 + 1.1 * k.g);
    lit += mix(uSkyMid, uSkyLow, 0.25 + 0.5 * k.b) * (0.4 + 0.5 * k.b);
    lit += uDusk * vec3(1.0, 0.56, 0.3) * low * dusk(d) * (0.4 + 0.9 * k.b);
    c = mix(c, lit, k.r * 0.8);
  }
  const float R = 0.0215; // sine of the disc's radius
  vec3 t = normalize(cross(vec3(0.0, 1.0, 0.0), s));
  vec2 m = vec2(dot(d, t), dot(d, cross(s, t))) / R;
  float rr = dot(m, m), w = fwidth(m.x) + fwidth(m.y);
  if (a > 0.9 && rr < 1.3) {
    vec2 g = m / sqrt(1.0 + max(1.0 - rr, 0.0)); // wrapped on a ball
    float seas = smoothstep(0.42, 0.6, noise(g * 0.085 + 0.31).r * 0.65 + noise(g * 0.16 + 0.7).g * 0.35);
    float spots = noise(g * 0.42).b;
    vec3 face = uSunGlow * vec3(1.16, 1.06, 0.94) * (1.62 - 0.72 * seas + 0.5 * (spots - 0.5)) * (0.86 + 0.14 * sqrt(max(1.0 - rr, 0.0)));
    c = mix(c, face, 1.0 - smoothstep(1.0 - w, 1.0 + w, rr));
  }
  return c;
}

// Calm open water: it mirrors the sky, the last light and the moon's path, and shows its own deep colour below.
vec3 water(vec3 p, vec3 d, float dist) {
  vec4 a = noise(p.xz * vec2(0.012, 0.02));
  vec4 b = noise(p.xz * vec2(0.05, 0.085) + 0.3);
  vec4 e = noise(p.xz * vec2(0.21, 0.34) + 0.7);
  float near = exp(-dist * 0.012);
  vec2 tilt = ((a.gb - 0.5) * 0.09 + (b.gb - 0.5) * 0.13 + (e.gb - 0.5) * 0.14 * near) * (0.45 + 0.55 * near);
  vec3 n = normalize(vec3(tilt.x, 1.0, tilt.y));
  vec3 r = reflect(d, n);
  r.y = abs(r.y) + 0.012;
  float nv = max(dot(n, -d), 0.0);
  float fres = 0.02 + 0.98 * pow(1.0 - nv, 5.0);
  vec3 deep = uSkyLow * vec3(0.05, 0.2, 0.25);
  vec3 c = mix(deep, sky(normalize(r)) * vec3(0.62, 0.68, 0.7), clamp(fres, 0.0, 0.86));
  // The moon's path: every ripple that leans the right way shows a piece of it.
  vec3 l = normalize(uLightPos[0]);
  vec3 h = normalize(l - d);
  vec2 lean = h.xz / h.y - tilt * 1.2, to = normalize(l.xz);
  float on = dot(lean, to), beside = dot(lean, vec2(-to.y, to.x));
  float crest = smoothstep(0.44, 0.6, b.b * 0.45 + e.g * 0.55);
  c += uSunGlow * exp(-beside * beside / 0.006 - on * on / 0.06) * (0.25 + 2.4 * crest);
  return c;
}

// The wall around the screen: dressed limestone in even courses.
vec3 masonry(vec3 q, vec3 v) {
  float course = 1.9;
  float row = floor(q.y / course);
  float len = 4.1;
  float x = q.x / len + fract(sin(row * 12.7) * 437.5);
  float id = fract(sin(dot(vec2(floor(x), row), vec2(41.3, 17.9))) * 43758.5);
  vec2 fr = vec2(fract(x), fract(q.y / course));
  vec2 off = min(fr, 1.0 - fr) * vec2(len, course);
  vec4 a = noise(q.xy * 0.06 + id * 5.0);
  vec4 b = noise(q.xy * 0.33 + id * 3.0);
  vec4 e = noise(q.xy * 1.3);
  float w = fwidth(q.x) + fwidth(q.y);
  float gap = min(off.x, off.y) + (b.a - 0.5) * 0.03;
  float joint = 1.0 - smoothstep(0.01, 0.03 + w, gap);
  float worn = 1.0 - smoothstep(0.02, 0.12 + w, gap);
  vec2 tilt = (b.gb - 0.5) * 0.3 + (e.gb - 0.5) * 0.4 * exp(-w * 20.0);
  tilt += sign(fr - 0.5) * (off.x < off.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0)) * worn * 0.45;
  vec3 n = normalize(vec3(tilt, 1.0));
  vec3 base = mix(vec3(0.52, 0.42, 0.3), vec3(0.46, 0.4, 0.33), id) * (0.5 + 0.4 * (a.r - 0.5) + 0.3 * (b.r - 0.5) + 0.14 * (id - 0.5));
  base *= 1.0 - joint * 0.45;
  float reveal = exp(-max(abs(q.x) - ${f(EDGE)}, 0.0) * 0.1);
  // Moonlight thrown back up by the floor keeps the far end of the wall from going black.
  vec3 c = uAmbient * 5.0 + uBounce * vec3(1.0, 1.5, 2.3) * exp(-q.y * 0.085) * (0.35 + 0.65 * reveal);
  for (int i = 0; i < 2; i++) {
    if (uLightPos[i].z <= 0.0 || uLightReach[i] <= 0.0) continue;
    vec3 L = uLightPos[i] - q;
    float d2 = dot(L, L), k = uLightReach[i];
    c += uLightCol[i] * (1.0 - uThrough) * k * k / (d2 + k * k * 0.25) * max(dot(n, L / sqrt(d2)), 0.0) / 3.14159;
  }
  return base * c;
}

void main() {
  vec3 d = rayAt(vUv);
  vec3 eye = uEye;
  if (uMirror > 0.5) { eye.y = -eye.y; d.y = -d.y; }
  vec3 col;
  vec3 s = heavens(d);
  float tz = -eye.z / d.z;
  float ty = -eye.y / d.y;
  vec3 q = eye + d * tz;
  bool wall = uWall > 0.0 && tz > 0.0 && (abs(q.x) > ${f(EDGE)} || q.y > ${f(TOP)});
  if (uMirror < 0.5 && ty > 0.0 && (ty < tz || tz < 0.0 || !wall)) {
    vec3 p = eye + d * ty;
    vec3 sea = vec3(0.0);
    float out_ = uWall * smoothstep(0.0, -0.02 - fwidth(p.z), p.z - SHORE);
    if (out_ > 0.0) {
      float ts = (SEA - eye.y) / d.y;
      vec3 w = eye + d * ts;
      sea = mix(sky(normalize(vec3(d.x, 0.004, d.z))) * 0.8, water(w, d, ts), exp(-ts * 0.0016));
    }
    if (out_ < 1.0) {
      col = ground(p, d, ty);
      // Inside, the room falls into the dark.
      col = mix(s * (p.z < 0.0 ? 0.55 : 1.0 - uWall), col, exp(-ty * (p.z < 0.0 ? 0.006 : 0.022)));
    }
    col = mix(col, sea, out_);
  } else {
    col = s;
    if (wall) col = mix(col, masonry(q, -d), uWall);
  }
  col *= uFade;
  o = vec4(col / (1.0 + dot(col, vec3(0.3, 0.5, 0.2)) * 0.5), 1.0);
}`;

/* ------------------------------------------------------------------ light in the air */

export const airFrag = `${HEAD}${WORLD}${RAY}
in vec2 vUv;
uniform float uTime;
uniform float uDensity;
uniform float uSteps;
uniform float uFrame;
out vec4 o;
float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main() {
  vec3 d = rayAt(vUv);
  float tMax = 46.0;
  if (d.y < 0.0) tMax = min(tMax, -uEye.y / d.y);
  float tz = -uEye.z / d.z;
  if (tz > 0.0 && uWall > 0.5) tMax = min(tMax, tz);
  float dt = tMax / uSteps;
  float t = dt * ign(gl_FragCoord.xy + uFrame * 5.588);
  vec3 sum = vec3(0.0);
  float tr = 1.0;
  for (float i = 0.0; i < uSteps; i++) {
    vec3 p = uEye + d * t;
    float dens = uDensity * (0.55 + 0.45 * exp(-p.y * 0.1));
    vec2 w = p.xz * 0.02 + vec2(uTime * 0.004, p.y * 0.024 - uTime * 0.003);
    dens *= 0.45 + 1.1 * textureLod(tNoise, w, 1.0).r;
    vec3 L = vec3(0.0);
    for (int k = 0; k < 2; k++) {
      vec3 l = normalize(uLightPos[k] - p);
      float mu = dot(l, d);
      float g = 0.68;
      float ph = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * mu, 1.5) * 0.0796;
      L += lightAt(k, p, 0.03) * ph;
    }
    sum += L * dens * tr * dt;
    tr *= exp(-dens * dt * 0.35);
    t += dt;
  }
  o = vec4(sum, 1.0);
}`;

/** A small tent blur that hides the marching noise. */
export const softFrag = `${HEAD}
in vec2 vUv;
uniform sampler2D tIn;
uniform vec2 uStep;
out vec4 o;
void main() {
  vec3 c = texture(tIn, vUv).rgb * 0.2270270;
  c += (texture(tIn, vUv + uStep * 1.3846154).rgb + texture(tIn, vUv - uStep * 1.3846154).rgb) * 0.3162162;
  c += (texture(tIn, vUv + uStep * 3.2307692).rgb + texture(tIn, vUv - uStep * 3.2307692).rgb) * 0.0702703;
  o = vec4(c, 1.0);
}`;

/* ------------------------------------------------------------------ bloom and the final picture */

export const downFrag = `${HEAD}
in vec2 vUv;
uniform sampler2D tIn;
uniform vec2 uTexel;
uniform float uFirst;
out vec4 o;
vec3 s(vec2 k) {
  vec3 c = texture(tIn, vUv + k * uTexel).rgb;
  if (uFirst > 0.5) {
    c = c / max(1.0 - dot(c, vec3(0.3, 0.5, 0.2)) * 0.5, 0.05);
    c = max(c - 0.75, 0.0);
    c = min(c, vec3(14.0));
  }
  return c;
}
void main() {
  vec3 c = s(vec2(0.0)) * 0.25;
  c += (s(vec2(-1.0, -1.0)) + s(vec2(1.0, -1.0)) + s(vec2(-1.0, 1.0)) + s(vec2(1.0, 1.0))) * 0.1875;
  o = vec4(c, 1.0);
}`;

export const upFrag = `${HEAD}
in vec2 vUv;
uniform sampler2D tIn;
uniform vec2 uTexel;
out vec4 o;
void main() {
  vec3 c = texture(tIn, vUv).rgb * 4.0;
  c += (texture(tIn, vUv + uTexel * vec2(1, 0)).rgb + texture(tIn, vUv - uTexel * vec2(1, 0)).rgb + texture(tIn, vUv + uTexel * vec2(0, 1)).rgb + texture(tIn, vUv - uTexel * vec2(0, 1)).rgb) * 2.0;
  c += texture(tIn, vUv + uTexel).rgb + texture(tIn, vUv - uTexel).rgb + texture(tIn, vUv + uTexel * vec2(1, -1)).rgb + texture(tIn, vUv - uTexel * vec2(1, -1)).rgb;
  o = vec4(c / 16.0, 1.0);
}`;

export const finalFrag = `${HEAD}
in vec2 vUv;
uniform sampler2D tScene, tAir, tBloom;
uniform float uExposure, uBloom, uFrame;
uniform vec3 uSpot;      // the runner on screen: x, y, size
uniform vec3 uSpotCol;
uniform float uSpotOn;
uniform float uAspect;
out vec4 o;
// Khronos PBR Neutral: keeps hue and saturation, only rolls off the brightest light.
vec3 neutral(vec3 c) {
  float x = min(c.r, min(c.g, c.b));
  float off = x < 0.08 ? x - 6.25 * x * x : 0.04;
  c -= off;
  float p = max(c.r, max(c.g, c.b));
  const float start = 0.76;
  if (p < start) return c;
  float d = 1.0 - start;
  float np = 1.0 - d * d / (p + d - start);
  c *= np / p;
  float g = 1.0 - 1.0 / (0.15 * (p - np) + 1.0);
  return mix(c, vec3(np), g);
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + uFrame) * 43758.5453); }
void main() {
  vec3 c = texture(tScene, vUv).rgb;
  c = c / max(1.0 - dot(c, vec3(0.3, 0.5, 0.2)) * 0.5, 0.05);
  c += texture(tAir, vUv).rgb;
  c += texture(tBloom, vUv).rgb * uBloom;
  vec2 q = (vUv - uSpot.xy) * vec2(uAspect, 1.0) / max(uSpot.z, 1e-4);
  float r = dot(q, q);
  // The light in the maze: a small ember. Its middle is hotter, never white, so it stays red.
  c += uSpotCol * (0.5 * exp(-r * 1.1) + 0.16 * exp(-r * 0.22));
  c = mix(c, vec3(1.0, 0.3, 0.13) * uSpotOn, uSpotOn * smoothstep(0.55, 0.25, r));
  c += vec3(0.5, 0.34, 0.16) * uSpotOn * exp(-r * 14.0);
  c = neutral(max(c * uExposure, 0.0));
  c = mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  c += (hash(gl_FragCoord.xy) - 0.5) * (1.6 / 255.0);
  o = vec4(c, 1.0);
}`;
