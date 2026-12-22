/** The shaders of the daylight world. Metres, z is up. The walls face -y, the sea lies behind them. */
import { GRAIN } from "../shaders.ts";

/** Light on everything in the street: the sun with soft shadows, the sky, and light that bounced off the paving and the painted walls. */
export const SUN = /* glsl */ `
  precision highp float;
  precision highp int;
  precision highp sampler2DShadow;
  out vec4 color;
  uniform vec3 eye, sunDir, sunColor;
  uniform float dusk, time;
  uniform vec4 wallColor[9];
  uniform float wallEdge[10];
  uniform highp sampler2DShadow shadowMap;
  uniform mat4 shadowMatrix;
  uniform float softness;
  ${GRAIN}

  vec3 sky(vec3 d) {
    float z = max(d.z, 0.0);
    vec3 a = mix(vec3(0.38, 0.66, 0.93), vec3(0.125, 0.45, 0.95), smoothstep(0.0, 0.20, z));
    a = mix(a, vec3(0.040, 0.30, 0.86), smoothstep(0.12, 0.55, z));
    a = mix(a, vec3(0.015, 0.16, 0.60), smoothstep(0.5, 1.0, z));
    vec3 b = mix(vec3(1.0, 0.50, 0.20), vec3(1.0, 0.62, 0.40), smoothstep(0.0, 0.07, z));
    b = mix(b, vec3(0.36, 0.52, 0.84), smoothstep(0.05, 0.20, z));
    b = mix(b, vec3(0.050, 0.22, 0.66), smoothstep(0.17, 0.46, z));
    b = mix(b, vec3(0.03, 0.12, 0.46), smoothstep(0.45, 1.0, z));
    return mix(a, b, dusk);
  }

  vec4 wallAt(float x) {
    for (int i = 0; i < 9; i++) if (x < wallEdge[i + 1]) return wallColor[i];
    return wallColor[8];
  }

  float shadow(vec3 p, float r) {
    vec4 q = shadowMatrix * vec4(p, 1.0);
    vec3 s = q.xyz * 0.5 + 0.5;
    if (s.x < 0.004 || s.x > 0.996 || s.y < 0.004 || s.y > 0.996) return 1.0;
    float a = grain(gl_FragCoord.xy) * 6.2832, t = 0.0;
    for (float i = 0.0; i < 14.0; i++) {
      float k = sqrt((i + 0.5) / 14.0) * r * softness, b = i * 2.399963 + a;
      t += textureLod(shadowMap, vec3(s.xy + vec2(cos(b), sin(b)) * k, s.z - 0.0006), 0.0);
    }
    return t / 14.0;
  }

  vec3 fromSky() {
    return mix(vec3(0.20, 0.42, 0.86), vec3(0.34, 0.40, 0.62), dusk);
  }

  vec3 floorLit() {
    return vec3(0.60, 0.545, 0.47) * (sunColor * max(sunDir.z, 0.0) + vec3(0.22, 0.30, 0.44));
  }

  // light that arrives after bouncing: blue from the sky, warm from the paving, coloured from the wall behind
  vec3 around(vec3 p, vec3 n) {
    float up = 0.5 + 0.5 * n.z;
    vec3 c = fromSky() * up * 0.92 + floorLit() * (1.0 - up) * 0.95;
    vec4 w = wallAt(p.x);
    float k = max(n.y * 0.5 + 0.5, 0.0);
    k *= k * 0.55 * smoothstep(-3.5, -0.2, p.y) * step(p.z, w.a + 0.4);
    return c * (1.0 - k * 0.5) + w.rgb * (sunColor * max(-sunDir.y, 0.0) + vec3(0.30, 0.36, 0.46)) * k;
  }

  // what a shiny surface sees
  vec3 mirror(vec3 p, vec3 d) {
    vec3 c = sky(d);
    if (d.y > 0.001) {
      float t = -p.y / d.y;
      vec3 h = p + d * t;
      vec4 w = wallAt(h.x);
      if (h.z > 0.0 && h.z < w.a) return w.rgb
          * (sunColor * max(-sunDir.y, 0.0) * shadow(h - vec3(0.0, 0.02, 0.0), 0.004) + vec3(0.30, 0.36, 0.46));
    }
    if (d.z < -0.001) {
      vec3 h = p - d * (p.z / d.z);
      return floorLit() * mix(0.45, 1.0, shadow(h + vec3(0.0, 0.0, 0.02), 0.004));
    }
    return c;
  }

  float ggx(float nh, float a) {
    float d = nh * nh * (a * a - 1.0) + 1.0;
    return a * a / (3.14159 * d * d);
  }

  vec3 spec(vec3 n, vec3 e, float a) {
    vec3 h = normalize(e + sunDir);
    float f = 0.04 + 0.96 * pow(1.0 - max(dot(e, h), 0.0), 5.0);
    return sunColor * ggx(max(dot(n, h), 0.0), a) * f * 0.25 * max(dot(n, sunDir),
        0.0) / max(max(dot(n, e), dot(n, sunDir)), 0.08);
  }

  uniform vec4 contacts[16];

  float touch(vec2 p) {
    float a = 1.0;
    for (int i = 0; i < 16; i++) {
      vec4 c = contacts[i];
      if (c.z > 0.0) {
        float d = length((p - c.xy) * vec2(1.0, 1.0)) / c.z;
        a *= mix(0.30, 1.0, smoothstep(0.80, 2.1, d));
      }
    }
    return a;
  }
`;

/** Starts every vertex shader. With SHADOW defined, the same shape is drawn into the shadow map instead. */
export const VERTEX = /* glsl */ `
  precision highp float;
  precision highp int;
#ifdef SHADOW
  uniform mat4 shadowMatrix;
#define VIEW shadowMatrix
#else
  uniform mat4 viewMatrix, projectionMatrix;
#define VIEW projectionMatrix * viewMatrix
#endif
  uniform float time;

  vec3 rotate(vec4 q, vec3 v) {
    return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v);
  }
`;

/** Puts a point of the tree model in its pot, and moves it in the wind. The crown is a little flat, so no leaf grows into the wall. */
export const TREE = /* glsl */ `
  const float FLAT = 0.68;
  uniform vec4 spot;
  uniform vec2 spin;

  vec3 stand(vec3 p) {
    p.xy = vec2(p.x * spin.x - p.y * spin.y, p.x * spin.y + p.y * spin.x);
    p.y *= FLAT;
    return p * spot.w + spot.xyz;
  }

  vec3 turn(vec3 n) {
    n.xy = vec2(n.x * spin.x - n.y * spin.y, n.x * spin.y + n.y * spin.x);
    n.y /= FLAT;
    return n;
  }

  vec3 sway(vec3 p) {
    float k = max(p.z - 0.5, 0.0);
    k *= k * 0.0042;
    return vec3(sin(time * 0.9 + spot.x) + 0.5 * sin(time * 2.1 + p.x * 2.0 + spot.x),
        0.6 * sin(time * 1.15 + 1.0 + spot.x), 0.0) * k;
  }
`;

/** Trowelled plaster in the colour alb. */
export const PLASTER = /* glsl */ `
  uniform sampler2D plasterMap;

  vec3 plaster(vec3 alb) {
    vec3 N = normalize(facing);
    vec3 an = abs(N);
    vec2 q = an.y > 0.6 ? world.xz : an.x > 0.6 ? world.yz : world.xy;
    vec3 a = texture(plasterMap, q * 0.31).rgb, b = texture(plasterMap, q.yx * 0.93 + 0.37).rgb;
    vec2 k = (a.xy - 0.502) * 1.0 + (b.xy - 0.502) * 0.45;
    float tn = (a.b - 0.5) * 0.75 + (b.b - 0.5) * 0.35;
    vec3 M = an.y > 0.6 ? vec3(k.x, 0.0, k.y) : an.x > 0.6 ? vec3(0.0, k.x, k.y) : vec3(k.x, k.y, 0.0);
    N = normalize(N + M * 0.62);
    alb *= 1.0 + tn * 0.16;
    float s = shadow(world + facing * 0.012, 0.0011);
    float ao = 1.0 - 0.34 * exp(-max(world.z, 0.0) * 7.0);
    vec3 c = alb * (sunColor * max(dot(N, sunDir), 0.0) * s + around(world, N) * vec3(1.0) * ao);
    c += spec(N, normalize(eye - world), 0.55) * s * 0.25;
    return c;
  }
`;

/** A wall, or words painted on one. */
export const WALL_VERTEX = /* glsl */ `
  in vec3 position, normal;
#ifdef WORDS
  in vec2 uv;
  out vec2 st;
#endif
  out vec3 world, facing;

  void main() {
    world = position;
    facing = normal;
#ifdef WORDS
    st = uv;
#endif
    gl_Position = VIEW * vec4(world, 1.0);
  }
`;

/** One painted wall. */
export const WALL = /* glsl */ `
  in vec3 world, facing;
  uniform vec3 paint;
  ${PLASTER}

  void main() {
    color = vec4(plaster(paint), 1.0);
  }
`;

/** Words are a picture laid on the plaster. The paint is thinner where the plaster stands out. */
export const WORDS = /* glsl */ `
  in vec3 world, facing;
  in vec2 st;
  uniform vec3 paint;
  uniform sampler2D wordsMap;
  ${PLASTER}

  void main() {
    float cover = texture(wordsMap, st, -0.4).r;
    if (cover < 0.004) discard;
    float wear = texture(plasterMap, world.xz * 0.31).b * 0.6
        + texture(plasterMap, world.zx * 0.93 + 0.37).b * 0.4;
    cover *= mix(0.90, 1.0, smoothstep(0.20, 0.42, wear));
    color = vec4(plaster(paint * (0.92 + 0.16 * wear)), cover);
  }
`;

/** Honed limestone in the colour alb, with a faint reflection of the wall. */
export const PAVING = /* glsl */ `
  vec3 paving(vec3 alb, vec3 N) {
    vec3 E = normalize(eye - world);
    float s = shadow(world + vec3(0.0, 0.0, 0.012), 0.0011);
    float ao = (1.0 - 0.36 * exp(world.y * 6.0)) * touch(world.xy);
    vec4 wl = wallAt(world.x);
    vec3 near = wl.rgb * (sunColor * max(-sunDir.y, 0.0) + 0.35) * 0.42 * exp(world.y * 0.75);
    vec3 c = alb * (sunColor * max(dot(N, sunDir), 0.0) * s
        + (fromSky() * 0.78 + vec3(0.10, 0.09, 0.075) + near) * ao);
    float f = 0.04 + 0.96 * pow(1.0 - max(dot(N, E), 0.0), 5.0);
    vec3 rd = reflect(-E, N);
    c += mirror(world, vec3(rd.x, rd.y, abs(rd.z) + 0.02)) * f * 0.30 * ao + spec(N, E, 0.42) * s * 0.6;
    return c;
  }
`;

/** One paving stone. place = corner and size, tilt = height, a random number and how uneven it lies. */
export const SLAB_VERTEX = /* glsl */ `
  in vec3 position;
  in vec4 place, tilt;
  out vec3 world;
  out vec2 inside;
  flat out vec4 slab, traits;

  void main() {
    inside = position.xy * place.zw;
    slab = place;
    traits = tilt;
    world = vec3(place.xy + inside, tilt.x + (position.x - 0.5) * tilt.z + (position.y - 0.5) * tilt.w);
    gl_Position = VIEW * vec4(world, 1.0);
  }
`;

/** One paving stone with worn edges. */
export const SLAB = /* glsl */ `
  in vec3 world;
  in vec2 inside;
  flat in vec4 slab, traits;
  uniform sampler2D stoneMap;
  ${PAVING}

  void main() {
    vec3 t = texture(stoneMap, world.xy * 0.55 + traits.y * vec2(7.3, 3.1)).rgb,
        t2 = texture(stoneMap, world.yx * 1.7 + traits.y).rgb;
    vec2 e = min(inside, slab.zw - inside);
    float bev = 0.010;
    vec2 g = vec2(inside.x < slab.z * 0.5 ? -1.0 : 1.0,
        inside.y < slab.w * 0.5 ? -1.0 : 1.0) * (1.0
        - smoothstep(vec2(0.0), vec2(bev), e + (t2.b - 0.5) * 0.012));
    vec3 alb = mix(vec3(0.545, 0.485, 0.405), vec3(0.70, 0.655, 0.575),
        clamp(t.b * 1.25 - 0.12, 0.0, 1.0)) * (0.88 + 0.20 * traits.y) * (0.94 + 0.12 * t2.b) * (1.0
        - 0.35 * max(abs(g.x), abs(g.y)));
    color = vec4(paving(alb, normalize(vec3((t.xy - 0.502) * 0.9 + (t2.xy - 0.502) * 0.5 + g * 0.75, 1.0))), 1.0);
  }
`;

/** The bed under the slabs, and the sea. */
export const JOINT_VERTEX = /* glsl */ `
  in vec3 position;
  out vec3 world;

  void main() {
    world = position;
    gl_Position = VIEW * vec4(world, 1.0);
  }
`;

/** What shows between the slabs. */
export const JOINT = /* glsl */ `
  in vec3 world;
  ${PAVING}

  void main() {
    color = vec4(paving(vec3(0.30, 0.265, 0.22), vec3(0.0, 0.0, 1.0)), 1.0);
  }
`;

/** One leaf. place = foot and size, pose = quaternion, traits = open sky above it, open sky all around, a random number. */
export const LEAF_VERTEX = /* glsl */ `
  in vec3 position, normal, traits;
  in vec2 uv;
  in vec4 place, pose;
  out vec3 world, facing;
  out vec2 st;
  flat out vec3 trait, across, along;
  ${TREE}

  void main() {
    vec4 q = pose;
    vec3 at = position;
    float fl = sin(time * (2.6 + 3.0 * traits.z) + traits.z * 40.0) * 0.10
        + sin(time * 0.9 + traits.z * 9.0) * 0.06;
    at.z += at.y * fl * 1.6;
    at.x += at.y * fl * 0.5;
    vec3 p = rotate(q, at * vec3(1.05, 1.0, 1.0) * place.w) + place.xyz;
    p = stand(p);
    p += sway(p) * spot.w;
    world = p;
    facing = turn(rotate(q, normal));
    across = turn(rotate(q, vec3(1.0, 0.0, 0.0)));
    along = turn(rotate(q, vec3(0.0, 1.0, 0.0)));
    st = uv;
    trait = traits;
    gl_Position = VIEW * vec4(p, 1.0);
  }
`;

/** Waxy leaves: side veins, a pale middle rib, light through the leaf from behind and a reflection of the sky. */
export const LEAF = /* glsl */ `
  in vec3 world, facing;
  in vec2 st;
  flat in vec3 trait, across, along;
  uniform sampler2D stoneMap;

  void main() {
    vec3 N = normalize(facing) * (gl_FrontFacing ? 1.0 : -1.0), E = normalize(eye - world);
    float m = abs(st.x - 0.5) * 2.0;
    float rib = 1.0 - smoothstep(0.02, 0.09, m);
    float px = max(fwidth(st.y), 1e-5), det = 1.0 - smoothstep(0.03, 0.09, px);
    float vp = st.y * 8.5 - m * m * 1.1 - m * 0.9 + (st.x > 0.5 ? 0.5 : 0.0);
    float vf = fract(vp), vd = min(vf, 1.0 - vf);
    float side = (1.0 - smoothstep(0.03, 0.10 + px * 6.0, vd)) * (1.0 - rib) * (1.0 - smoothstep(0.72, 0.97, m))
        * det;
    vec3 t = texture(stoneMap, st * vec2(0.35, 0.8) + trait.zz * vec2(7.0, 3.0)).rgb;
    vec3 c = trait.z < 0.55 ? mix(vec3(0.018, 0.080, 0.010), vec3(0.040, 0.140, 0.013), trait.z / 0.55)
        : trait.z < 0.85 ? mix(vec3(0.040, 0.140, 0.013), vec3(0.090, 0.215, 0.018), (trait.z - 0.55) / 0.3)
        : mix(vec3(0.090, 0.215, 0.018), vec3(0.20, 0.33, 0.028), (trait.z - 0.85) / 0.15);
    c *= 0.80 + 0.40 * t.b;
    c *= 1.0 + 0.12 * (smoothstep(0.0, 0.5, vd) - 0.5) * det;
    c = mix(c, c * 1.55 + vec3(0.055, 0.075, 0.018), rib * 0.75);
    c = mix(c, c * 1.4 + vec3(0.01, 0.02, 0.004), side * 0.38);
    c = mix(c, c * 1.5 + vec3(0.02, 0.03, 0.0), smoothstep(0.93, 1.0, m) * 0.5);
    if (!gl_FrontFacing) c = mix(c, vec3(0.13, 0.21, 0.075), 0.45);
    float sg = st.x > 0.5 ? 1.0 : -1.0, sl = sin(vf * 6.2832) * 0.07 * det,
        flat2 = 1.0 - smoothstep(0.02, 0.07, px), ed = sg * exp(-m * 9.0) * 0.55 * flat2;
    vec3 g2 = along * (sl * 0.9) - across * (sg * sl * 0.55 * (m + 0.4)) - across * ed;
    N = normalize(N + g2 * (gl_FrontFacing ? 1.0 : -1.0));
    float s = shadow(world + N * 0.004, 0.0007), nl = dot(N, sunDir);
    float ao = mix(0.22, 1.0, clamp(trait.x * 1.5, 0.0, 1.0));
    vec3 amb = around(world, N) * ao;
    vec3 q = c * (sunColor * max(nl, 0.0) * s * 1.05 + amb)
        + c * vec3(1.9, 1.75, 0.55) * (sunColor * max(-nl, 0.0) * s * 0.62 + around(world, -N) * ao * 0.30);
    float nv = max(dot(N, E), 0.0), f = 0.04 + 0.96 * pow(1.0 - nv, 5.0);
    q += mirror(world, reflect(-E, N)) * f * 0.55 * ao + spec(N, E, 0.20) * s * 1.1;
    color = vec4(q, 1.0);
  }
`;

/** A fruit on the tree, or one that has FALLEN on the paving. */
export const FRUIT_VERTEX = /* glsl */ `
  in vec3 position, traits;
  in vec4 place, pose;
  out vec3 world, facing, local;
  flat out vec3 trait;
#ifndef FALLEN
  ${TREE}
#endif

  void main() {
#ifdef FALLEN
    world = place.xyz + rotate(pose, position * vec3(1.0, 1.0, 0.95)) * place.w;
#else
    vec3 p = stand(place.xyz);
    world = p + rotate(pose, position * vec3(1.0, 1.0, 0.95)) * place.w * spot.w + sway(p) * spot.w;
#endif
    local = position;
    facing = rotate(pose, position / 0.04);
    trait = traits;
    gl_Position = VIEW * vec4(world, 1.0);
  }
`;

/** Citrus skin with pores. The light wraps a little around it. */
export const FRUIT = /* glsl */ `
  in vec3 world, facing, local;
  flat in vec3 trait;
  uniform vec3 fruitColor;

  float hash(vec3 p) {
    p = fract(p * 0.3183 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 x) {
    vec3 i = floor(x), f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x),
        mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
        mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x),
        mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }

  void main() {
    vec3 N = normalize(facing), E = normalize(eye - world);
    float px = length(fwidth(local)) * 420.0;
    float g = noise(local * 420.0), fade = 1.0 - smoothstep(0.6, 1.6, px);
    vec3 gr = vec3(dFdx(g), dFdy(g), 0.0);
    vec3 X = dFdx(world), Y = dFdy(world);
    N = normalize(N - (X * gr.x + Y * gr.y) / (dot(X, X) + dot(Y, Y) + 1e-9) * 0.0009 * fade);
    vec3 c = fruitColor * mix(0.86, 1.08, trait.z) * (0.93 + 0.14 * noise(local * 60.0));
    float cal = length(local.xy);
    if (local.z > 0.0) c = mix(vec3(0.09, 0.15, 0.03), c, smoothstep(0.0045, 0.0075, cal));
    float nl = dot(N, sunDir), s = shadow(world + N * 0.01, 0.0009);
    float ao = mix(0.30, 1.0, clamp(trait.x * 1.4, 0.0, 1.0));
    vec3 wrap = max((nl + vec3(0.34, 0.16, 0.05)) / (1.0 + vec3(0.34, 0.16, 0.05)), 0.0);
    vec3 q = c * (sunColor * wrap * mix(s, 1.0, 0.06) + around(world, N) * ao);
    float f = 0.04 + 0.96 * pow(1.0 - max(dot(N, E), 0.0), 5.0);
    q += mirror(world, reflect(-E, N)) * f * 0.7 * ao + spec(N, E, 0.20) * s;
    color = vec4(q, 1.0);
  }
`;

/** Trunk and branches. */
export const BRANCH_VERTEX = /* glsl */ `
  in vec3 position, normal;
  out vec3 world, facing, local;
  ${TREE}

  void main() {
    vec3 p = stand(position);
    p += sway(p) * spot.w;
    local = position;
    world = p;
    facing = turn(normal);
    gl_Position = VIEW * vec4(p, 1.0);
  }
`;

/** Grey-brown bark. */
export const BRANCH = /* glsl */ `
  in vec3 world, facing, local;
  uniform sampler2D stoneMap;

  void main() {
    vec3 N = normalize(facing);
    vec3 t = texture(stoneMap, vec2(atan(N.y, N.x) * 0.5, local.z * 0.9)).rgb,
        t2 = texture(stoneMap, vec2(atan(N.y, N.x) * 1.3, local.z * 2.2)).rgb;
    N = normalize(N + vec3((t.x - 0.5) * 1.6 + (t2.x - 0.5) * 1.4, (t.y - 0.5) * 1.2, (t2.y - 0.5) * 0.6));
    vec3 c = mix(vec3(0.13, 0.10, 0.07), vec3(0.34, 0.285, 0.215),
        clamp(t.b * 0.9 + t2.b * 0.7 - 0.35, 0.0, 1.0));
    float s = shadow(world + N * 0.006, 0.0007);
    float ao = mix(0.42, 1.0, smoothstep(2.2, 1.0, local.z)) * mix(0.5, 1.0, smoothstep(0.44, 0.62, local.z));
    color = vec4(c * (sunColor * max(dot(N, sunDir), 0.0) * s + around(world, N) * ao), 1.0);
  }
`;

/** A turned pot. */
export const POT_VERTEX = /* glsl */ `
  uniform vec4 spot;
  uniform float potScale;
  in vec3 position, normal;
  out vec3 world, facing, local;

  void main() {
    local = position;
    world = position * potScale + vec3(spot.xy, 0.0);
    facing = normal;
    gl_Position = VIEW * vec4(world, 1.0);
  }
`;

/** Glazed clay with soil in it. */
export const POT = /* glsl */ `
  in vec3 world, facing, local;
  uniform vec3 potColor;
  uniform sampler2D stoneMap;

  void main() {
    vec3 N = normalize(facing), E = normalize(eye - world);
    if (!gl_FrontFacing) N = -N;
    float an = atan(local.y, local.x);
    vec3 t = texture(stoneMap, vec2(an * 0.32, local.z * 0.8)).rgb;
    float rad = length(local.xy);
    bool soil = local.z > 0.42 && rad < 0.2945;
    float s = shadow(world + N * 0.008, 0.0009);
    float ao = mix(0.42, 1.0, smoothstep(0.0, 0.14, local.z));
    if (rad < 0.333 && rad > 0.30 && local.z > 0.436 && local.z < 0.4615) {
      s = 0.0;
      ao *= 0.55;
    }
    if (soil) {
      vec3 q = vec3(0.10, 0.065, 0.042) * (0.6 + 0.9 * t.b);
      color = vec4(q * (sunColor * max(dot(vec3(0.0, 0.0, 1.0), sunDir), 0.0) * s + around(world, N) * 0.55),
          1.0);
      return;
    }
    float ring = sin(local.z * 150.0) * 0.012;
    N = normalize(N + vec3((t.xy - 0.5) * 0.16, ring));
    vec3 c = potColor * (0.84 + 0.32 * t.b);
    c = mix(c, c * 0.72, smoothstep(0.60, 0.75, t.b));
    vec3 q = c * (sunColor * max(dot(N, sunDir), 0.0) * s + around(world, N) * ao);
    float f = 0.045 + 0.955 * pow(1.0 - max(dot(N, E), 0.0), 5.0);
    q += mirror(world, reflect(-E, N)) * f * ao + spec(N, E, 0.10) * s * 1.1;
    color = vec4(q, 1.0);
  }
`;

/** Calm water that takes the colour of the sky. */
export const SEA = /* glsl */ `
  in vec3 world;
  uniform sampler2D plasterMap;

  void main() {
    vec3 v = world - eye;
    float l = length(v);
    vec3 E = -v / l;
    float fade = 1.0 / (1.0 + l * 0.0022);
    vec2 a = (texture(plasterMap, world.xy * vec2(0.010, 0.030) + time * vec2(0.0016, 0.004)).xy - 0.5)
        + (texture(plasterMap, world.yx * vec2(0.055, 0.021) - time * vec2(0.006, 0.002)).xy - 0.5) * 0.8;
    vec3 N = normalize(vec3(a * 0.55 * (fade * 0.8 + 0.2), 1.0));
    float f = 0.02 + 0.98 * pow(1.0 - max(dot(N, E), 0.0), 5.0);
    vec3 rd = reflect(-E, N);
    rd.z = abs(rd.z);
    vec3 deep = mix(vec3(0.004, 0.150, 0.40), vec3(0.05, 0.13, 0.27), dusk);
    vec3 c = mix(deep, sky(normalize(rd + vec3(0.0, 0.0, 0.12))) * 0.80, min(f, 0.62));
    c *= 0.90 + 0.5 * (a.x + a.y);
    c = mix(c, sky(vec3(0.0, 1.0, 0.01)), smoothstep(2500.0, 11000.0, l) * 0.35);
    color = vec4(c, 1.0);
  }
`;

/** The sky, behind everything. */
export const SKY_VERTEX = /* glsl */ `
  in vec3 position;
  uniform mat4 inverseView;
  uniform vec3 eye;
  out vec3 direction;

  void main() {
    vec4 q = inverseView * vec4(position.xy, 1.0, 1.0);
    direction = q.xyz / q.w - eye;
    gl_Position = vec4(position.xy, 0.9999999, 1.0);
  }
`;

/** A clear sky. */
export const SKY = /* glsl */ `
  in vec3 direction;

  void main() {
    color = vec4(sky(normalize(direction)), 1.0);
  }
`;
