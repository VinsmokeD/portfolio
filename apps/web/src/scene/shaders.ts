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

vec3 sky(vec3 d) {
  float h = max(d.y, 0.0);
  // Horizon colour, then pale air, then the open sky. Blending the first and last directly would turn purple.
  vec3 c = mix(uSkyMid, uSkyHigh, 1.0 - exp(-h * uSkyFall));
  c = mix(uSkyLow, c, 1.0 - exp(-h * uSkyFall * 3.2));
  vec3 s = normalize(uLightPos[0]);
  float a = max(dot(d, s), 0.0);
  c = mix(c, uSunGlow, clamp(pow(a, 5.0) * 0.55 + pow(a, 30.0) * 0.45, 0.0, 1.0) * uSunHaze);
  return c + uSunGlow * uSunHaze * (pow(a, 90.0) * 1.2 + pow(a, 1200.0) * 16.0);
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
`;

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
void main() {
  vec3 n = normalize(vNor);
  vec3 v = normalize(uEye - vPos);
  float ao = 1.0;
  float along, around;
  if (vInfo.w > 1.5) {
    vec3 e = vSize * 0.5 - abs(vLocal);
    float bevel = 0.05;
    vec3 s = sign(vLocal);
    vec3 r = s * smoothstep(bevel, 0.0, e);
    n = normalize(n + r * 0.9);
    along = vInfo.x < 0.5 ? vLocal.x : vLocal.y;
    around = vInfo.x < 0.5 ? vLocal.y + vLocal.z * 0.7 : vLocal.x + vLocal.z * 0.7;
  } else {
    along = vLocal.y;
    around = atan(vLocal.x, vLocal.z) * 0.16;
    if (vInfo.w < 0.5) {
      float d = min(vLocal.y, 1.0 - vLocal.y);
      ao = mix(0.4, 1.0, smoothstep(0.08, 0.26, d));
      float deep = vInfo.y > 0.5 ? smoothstep(0.112, 0.142, length(vLocal.xz)) : smoothstep(0.042, 0.07, length(vLocal.xz));
      ao *= 0.5 + 0.5 * deep; // the turned grooves
    } else {
      ao = 0.8;
    }
  }
  // Wood: long fibres along the piece, slow colour drift across it.
  vec2 g = vec2(along * 0.09 + vInfo.z * 7.3, around * 1.25 + vInfo.z * 3.1);
  vec4 n1 = noise(g);
  vec4 n2 = noise(g * vec2(2.0, 5.0) + 0.37);
  float grain = n1.r * 0.65 + n2.g * 0.35;
  vec3 walnut = mix(vec3(0.085, 0.036, 0.017), vec3(0.34, 0.158, 0.068), smoothstep(0.25, 0.78, grain));
  walnut *= 0.72 + 0.56 * fract(vInfo.z * 13.7);
  vec3 bone = mix(vec3(0.62, 0.55, 0.44), vec3(0.88, 0.83, 0.73), smoothstep(0.2, 0.75, grain));
  vec3 base = mix(walnut, bone, vInfo.y);
  float rough = mix(0.36, 0.3, vInfo.y) + (n2.b - 0.5) * 0.18;
  n = normalize(n + (n2.rgb - 0.5) * 0.12 * uDetail);

  vec3 c = vec3(0.0), sp = vec3(0.0);
  for (int i = 0; i < 2; i++) {
    vec3 L = uLightPos[i] - vPos;
    float d2 = dot(L, L);
    vec3 l = L / sqrt(d2);
    vec3 e = uLightCol[i];
    if (uLightReach[i] > 0.0) { float k = uLightReach[i]; e *= k * k / (d2 + k * k * 0.25); }
    c += e * max(dot(n, l), 0.0) / 3.14159;
    sp += e * ggx(n, v, l, rough);
  }
  // The sky through the back, the floor's bounce from below, the room everywhere.
  float back = 0.5 - 0.5 * n.z;
  c += mix(uSkyLow, uSkyHigh, 0.35) * back * back * 0.42 * uWall;
  c += uBounce * (0.5 - 0.5 * n.y) * exp(-vPos.y * 0.12) * (0.4 + 0.6 * smoothstep(-0.4, 0.8, n.z));
  c += uAmbient;
  c += uFill * max(dot(n, uFillDir), 0.0);
  sp += uFill * 3.1 * ggx(n, v, uFillDir, rough);
  // Grazing light wraps the edges of round wood: the bright line you see on any backlit rail.
  vec3 r = reflect(-v, n);
  float fres = 0.04 + 0.96 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
  sp += sky(vec3(r.x, abs(r.y), r.z)) * fres * smoothstep(0.1, -0.5, r.z) * 0.5 * uWall;

  vec3 R = uRun - vPos;
  float rd = dot(R, R);
  vec3 rl = R / sqrt(rd + 1e-4);
  vec3 re = uRunCol / (0.12 + rd * rd * 0.55 + rd * 0.5);
  c += re * (max(dot(n, rl), 0.0) * 0.8 + 0.1);
  sp += re * 2.2 * ggx(n, v, rl, rough);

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

vec3 ground(vec3 p, vec3 d, float dist) {
  // Honed limestone slabs.
  vec2 slab = p.xz / vec2(4.2, 3.0);
  slab.x += step(1.0, mod(slab.y, 2.0)) * 0.5;
  vec2 id = floor(slab), fr = fract(slab);
  vec2 e = min(fr, 1.0 - fr) * vec2(4.2, 3.0);
  float w = fwidth(p.x) + fwidth(p.z) + 0.018;
  float joint = 1.0 - smoothstep(0.012, 0.012 + w, min(e.x, e.y));
  float rnd = fract(sin(dot(id, vec2(12.98, 78.23))) * 43758.5);
  vec4 a = noise(p.xz * 0.043 + rnd * 3.0);
  vec4 b = noise(p.xz * 0.31 + rnd);
  float far = exp(-dist * 0.03);
  float tone = 0.62 + 0.5 * (a.r - 0.5) + 0.34 * (b.g - 0.5) * far + 0.18 * (rnd - 0.5);
  vec3 base = vec3(0.47, 0.42, 0.36) * tone;
  base *= 1.0 - joint * 0.62 * far;
  vec3 n = normalize(vec3((b.b - 0.5) * 0.05 * far, 1.0, (b.a - 0.5) * 0.05 * far));
  float rough = 0.34 + 0.24 * (b.r - 0.5) + 0.1 * a.g + joint * 0.3;
  vec3 v = -d;
  vec3 c = uAmbient * 1.4;
  vec3 sp = vec3(0.0);
  for (int i = 0; i < 2; i++) {
    vec3 l = normalize(uLightPos[i] - p);
    vec3 e2 = lightAt(i, p, 0.0);
    c += e2 * max(l.y, 0.0) / 3.14159;
    sp += e2 * ggx(n, v, l, rough) * 0.55;
  }
  float open = p.z < 0.0 ? 1.0 : exp(-p.z * 0.16);
  c += mix(uSkyLow, uSkyHigh, 0.5) * 0.3 * open * uWall;
  vec3 col = base * c + sp;
  if (uMirrorOn > 0.5) {
    float fres = 0.035 + 0.75 * pow(1.0 - max(d.y * -1.0, 0.0), 5.0);
    vec2 uv = gl_FragCoord.xy / vec2(textureSize(tMirror, 0)) * 0.5;
    uv = vUv + n.xz * vec2(0.35, 0.6);
    float lod = 1.6 + rough * 5.0 + joint * 1.5;
    vec3 m = textureLod(tMirror, uv, lod).rgb * 0.6 + textureLod(tMirror, uv, lod + 1.4).rgb * 0.4;
    m = m / max(1.0 - dot(m, vec3(0.3, 0.5, 0.2)) * 0.5, 0.05);
    col += m * fres * (1.0 - joint * 0.7);
  }
  return col;
}

// The moon's disc, and thin high cloud that brightens near it. Both take their color from the sky, so they go out with it.
vec3 heavens(vec3 d) {
  vec3 c = sky(d);
  float a = max(dot(d, normalize(uLightPos[0])), 0.0);
  if (d.y > 0.004) {
    vec2 q = d.xz / (d.y + 0.16);
    vec2 warp = noise(q * 0.021).rg - 0.5;
    float big = noise(q * vec2(0.035, 0.06) + warp * 0.16).r;
    float fine = noise(q * vec2(0.13, 0.24) + warp * 0.5).g;
    float veil = smoothstep(0.44, 0.86, big * 0.72 + fine * 0.34) * smoothstep(0.02, 0.2, d.y);
    vec3 lit = mix(uSkyLow, uSkyMid, 0.45) * 0.55 + uSunGlow * (pow(a, 9.0) * 0.34 + pow(a, 60.0) * 0.4);
    c = mix(c, lit, veil * 0.62);
  }
  float disc = smoothstep(0.99972, 0.99982, a);
  return mix(c, uSunGlow * (1.5 + 0.7 * noise(d.xy * 1.9).r), disc);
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
    col = ground(p, d, ty);
    // Outside, the plain runs to a clean horizon; inside, the room falls into the dark.
    col = mix(s * (p.z < 0.0 ? 0.55 : 1.0 - uWall), col, exp(-ty * (p.z < 0.0 ? 0.012 : 0.022)));
  } else {
    col = s;
    if (wall) {
      vec4 a = noise(q.xy * 0.05);
      vec3 plaster = vec3(0.3, 0.27, 0.24) * (0.8 + 0.4 * a.r);
      vec3 w = plaster * (uAmbient * 1.3 + uBounce * 0.5 * exp(-q.y * 0.11) * exp(-max(abs(q.x) - ${f(EDGE)}, 0.0) * 0.1));
      col = mix(col, w, uWall);
    }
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
  c = mix(c, uSpotCol, 0.55 * exp(-r * 1.2)) + uSpotCol * exp(-r * 6.0) * 2.4;
  c = neutral(max(c * uExposure, 0.0));
  c = mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  c += (hash(gl_FragCoord.xy) - 0.5) * (1.6 / 255.0);
  o = vec4(c, 1.0);
}`;
