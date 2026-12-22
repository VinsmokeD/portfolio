/** The shaders of the rope: 84 red and 84 blue threads, laid into one rope that lies along x. */
import { GRAIN, GRAZE } from "../shaders.ts";

/** Where a thread runs. s is -1 for red and 1 for blue, X the place along the rope. */
export const STRAND = /* glsl */ `
  precision highp float;
#ifdef SHADOW
  uniform mat4 shadowMatrix;
#define VIEW shadowMatrix
#else
  uniform mat4 viewMatrix, projectionMatrix;
#define VIEW projectionMatrix * viewMatrix
#endif
  uniform float laid, turn, time;
  // The whole pattern repeats after five turns of the rope, 5.6 metres: PATTERN in scene/still.ts.
  const float LAY = 1.12, PLY = 0.150, TAU = 6.2831853;

  float soft(float a, float b, float x) {
    x = clamp((x - a) / (b - a), 0.0, 1.0);
    return x * x * (3.0 - 2.0 * x);
  }

  vec2 rot(vec2 v) {
    float c = cos(turn), s = sin(turn);
    return vec2(v.x * c - v.y * s, v.x * s + v.y * c);
  }

  vec2 plyAt(float s, float X) {
    float th = TAU * X / LAY + (s < 0.0 ? 0.0 : 3.14159265);
    return rot(vec2(cos(th), sin(th)) * PLY * 0.98);
  }

  float sag(float X) {
    return 0.035 * sin(X * 1.12199);
  }

  vec3 strand(float s, float i, vec4 j, float X, out float inn) {
    float x = -s * X, k = i + 0.5, rho = PLY * sqrt(k / 84.0) * 0.95, ph = k * 2.39996;
    inn = soft(-laid - 1.55 + j.x, -laid + 0.45, x);
    float end = soft(laid - 0.35, laid + 0.62, x), q = rho * (1.0 - 0.93 * end), pr = 1.0 - 0.9 * end;
    float own = ph + TAU * X / (LAY * 0.625);
    float th = TAU * X / LAY + (s < 0.0 ? 0.0 : 3.14159265);
    vec2 R = rot(PLY * 0.98 * pr * vec2(cos(th), sin(th)) + q * vec2(cos(own), sin(own)));
    float f = k / 84.0 * 2.0 - 1.0, d = max(0.0, -x - laid + 0.1), m = min(1.0, d);
    float zF = (f * 0.34 + j.y) * pow(d, 1.12) * 0.95 - 0.05 * pow(d, 1.5)
        + 0.05 * sin(x * 1.4 + i * 0.35 + time * 0.35) * m;
    float yF = (sin(i * 2.1) * 0.24 + 0.10 * cos(i * 0.7)) * pow(d, 1.1) - 0.16 * pow(d, 1.4)
        + 0.03 * sin(x * 2.0 + i + time * 0.28) * m;
    vec2 p = mix(vec2(yF, zF), R, inn);
    return vec3(X, p.x, p.y + sag(X));
  }
`;

/** A tube along one thread. */
export const THREAD_VERTEX = /* glsl */ `
  in vec3 position;
  in vec2 thread;
  in vec4 jitter;
  uniform vec2 span;
  out vec3 world;
#ifndef SHADOW
  out vec3 facing, tangent;
  out vec2 st;
  flat out float side, number;
  out float twisted;
  out vec2 centre;
#endif

  void main() {
    float s = thread.x, X = mix(span.x, span.y, position.x), stop = laid + 0.70 - 0.25 * jitter.z;
    float x = -s * X;
    if (x > stop) X = -s * stop;
    float q, e = 0.004;
    vec3 p = strand(s, thread.y, jitter, X, q),
        t = normalize(strand(s, thread.y, jitter, X + e, q) - strand(s, thread.y, jitter, X - e, q));
    strand(s, thread.y, jitter, X, q);
    vec3 a = normalize(cross(t, vec3(0.0, 0.0, 1.0))), c = cross(t, a);
    float r = 0.0142 * jitter.w * (x > stop - 0.0001 ? 0.0 : 1.0);
    vec3 N = a * position.y + c * position.z;
    world = p + N * r;
#ifndef SHADOW
    facing = N;
    tangent = t;
    side = s;
    number = thread.y;
    twisted = q;
    centre = plyAt(s, X) + vec2(0.0, sag(X));
    st = vec2(atan(position.z, position.y) * 0.1591549, X * 1.9);
#endif
    gl_Position = VIEW * vec4(world, 1.0);
  }
`;

/** The lamps and their shadows. In the bright room the sun is the only lamp. */
export const LAMPS = /* glsl */ `
  precision highp float;
  precision highp sampler2D;
  precision highp sampler2DShadow;
#ifdef BRIGHT
#define COUNT 1
#else
#define COUNT 4
#endif
  out vec4 color;
  uniform vec3 eye;
  uniform vec3 lampPos[COUNT], lampColor[COUNT];
  uniform float lampSize[COUNT];
  uniform highp sampler2DShadow shadow0, shadow1, shadow2;
  uniform mat4 matrix0, matrix1, matrix2;
  uniform vec3 fillPos, fillColor, ambient, bounce;
  ${GRAIN}
  ${GRAZE}

  float pcf(highp sampler2DShadow t, mat4 m, vec3 p, float r) {
    vec4 q = m * vec4(p, 1.0);
    vec3 s = q.xyz / q.w * 0.5 + 0.5;
    if (any(lessThan(s, vec3(0.005))) || any(greaterThan(s, vec3(0.995)))) return 1.0;
    float a = grain(gl_FragCoord.xy) * 6.2832, v = 0.0;
    for (float i = 0.0; i < 12.0; i++) {
      float k = sqrt((i + 0.5) / 12.0) * r, b = i * 2.399963 + a;
      v += textureLod(t, vec3(s.xy + vec2(cos(b), sin(b)) * k, s.z - 0.0011), 0.0);
    }
    return v / 12.0;
  }

  float ggx(float nh, float a) {
    float d = nh * nh * (a * a - 1.0) + 1.0;
    return a * a / (3.14159 * d * d);
  }
`;

/** Spun yarn: fine ridges that wind around each thread, and light that gets lost between the threads and between the two halves of the rope. */
export const THREAD = /* glsl */ `
  in vec3 world, facing, tangent;
  in vec2 st;
  flat in float side, number;
  in float twisted;
  in vec2 centre;
  /** Where a signal runs along the red and the blue half, and how strong it is. */
  uniform vec2 attack, detect;

  float h1(float x) {
    return fract(sin(x * 91.7) * 4375.5);
  }

  float vn(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = dot(i, vec2(1.0, 57.0));
    return mix(mix(h1(a), h1(a + 1.0), f.x), mix(h1(a + 57.0), h1(a + 58.0), f.x), f.y);
  }

  float sagc(float X) {
    return 0.035 * sin(X * 1.12199);
  }

  void main() {
    vec3 N = normalize(facing), T = normalize(tangent), B = cross(N, T), E = normalize(eye - world);
    // the thread itself is spun: fine ridges that wind around it, faded out where they are smaller than a pixel
    float ph = st.y * 430.0 + st.x * 6.28318 * 3.0, fw = fwidth(ph);
    if (fw > 3.0) fw = mod(fw, 6.28318 * 3.0);
    float fade = 1.0 - smoothstep(0.9, 2.6, fw);
    float ridge = sin(ph), slope = cos(ph) * fade;
    float fine = vn(vec2(st.x * 40.0 + st.y * 160.0, st.y * 34.0 + number));
    N = normalize(N - T * slope * 0.34 + B * slope * 0.10 + B * (fine - 0.5) * 0.22 * fade);
    vec3 base = side < 0.0 ? vec3(0.72, 0.012, 0.018) : vec3(0.012, 0.085, 0.62);
    base *= 0.80 + 0.34 * h1(number * 3.1 + side);
    vec3 alb = base * mix(1.0, 0.66 + 0.44 * ridge, fade * 0.75) * (0.86 + 0.28 * fine);
    // light lost between the threads and between the two halves of the rope
    vec2 c = world.yz - centre;
    float lc = length(c);
    float face = dot(normalize(vec3(0.0, c)), N);
    float ao = mix(1.0, smoothstep(-0.55, 0.62, face) * smoothstep(0.095, 0.152, lc), twisted);
    vec2 other = vec2(-centre.x, 2.0 * sagc(world.x) - centre.y);
    float gap = length(world.yz - other) - 0.150;
    float ao2 = mix(1.0, smoothstep(-0.005, 0.115, gap), twisted);
    float occ = mix(0.10, 1.0, ao) * mix(0.16, 1.0, ao2);
    vec3 q = vec3(0.0);
    float a0 = 0.145;
    float nv = clamp(dot(N, E), 0.02, 1.0), rim = (1.0 - nv) * (1.0 - nv);
    for (int i = 0; i < COUNT; i++) {
      vec3 l = lampPos[i] - world;
      float d = length(l);
      l /= d;
#ifdef BRIGHT
      float s = pcf(shadow0, matrix0, world, 0.003);
#else
      float s = i == 0 ? pcf(shadow0, matrix0, world, 0.010) : i == 1 ? pcf(shadow1, matrix1, world, 0.010)
          : i == 2 ? pcf(shadow2, matrix2, world, 0.018) : ao2 * ao;
#endif
      float nl = dot(N, l), wr = max((nl + 0.18) / 1.18, 0.0);
      vec3 E0 = lampColor[i] / (d * d) * s;
      q += alb * 0.3183 * wr * E0 * mix(0.35, 1.0, occ);
      vec3 H = normalize(l + E);
      float a = min(a0 + lampSize[i] / (3.4 * d), 1.0);
      float D = ggx(max(dot(N, H), 0.0), a0) * pow(a0 / a, 1.1);
      float F = 0.045 + 0.955 * graze(dot(E, H));
      float vis = 0.25 / (mix(nv, 1.0, a0 * 0.5) * mix(max(nl, 0.02), 1.0, a0 * 0.5));
      q += E0 * D * F * vis * max(nl, 0.0) * mix(0.2, 1.0, occ);
      q += E0 * alb * rim * rim * max(nl + 0.3, 0.0) * 0.16 * occ;
    }
    // soft light from the camera side, held back in the gaps
    {
      vec3 l = normalize(fillPos - world);
      float nl = max(dot(N, l) * 0.75 + 0.25, 0.0);
      vec3 H = normalize(l + E);
      float D = ggx(max(dot(N, H), 0.0), 0.30);
      q += fillColor * (alb * 0.3183 * nl + D * 0.045 * 0.4 * max(nl, 0.0)) * occ * occ;
    }
    // light from all around, and a little of the other colour where the two halves meet
#ifdef BRIGHT
    q += alb * (ambient * (0.62 + 0.38 * N.z) + bounce * max(N.y * 0.6 + 0.4, 0.0)) * occ;
#else
    q += alb * ambient * occ;
#endif
    q += (side < 0.0 ? vec3(0.0, 0.004, 0.03) : vec3(0.03, 0.001, 0.001)) * (1.0 - ao2) * 0.25 * twisted;
    vec2 signal = side < 0.0 ? attack : detect;
    float away = (world.x - signal.x) * 4.2;
    q += base * signal.y * exp(-away * away) * mix(0.35, 1.0, occ);
    color = vec4(q, 1.0);
  }
`;

/** Loose fibres that stand off the threads. */
export const FIBRE_VERTEX = /* glsl */ `
  in vec3 position;
  in vec4 seed, seed2;
  uniform vec2 span;
  uniform vec3 eye;
  uniform float pixel;
  out vec3 world, tangent;
  flat out float side;
  out float cover;

  vec3 at(float t) {
    float W = min(span.y - span.x, 6.0), c = (span.x + span.y) * 0.5, X0 = c - W * 0.5 + mod(seed.x * W - c, W),
        s = seed2.z;
    // where the threads come loose there is no yarn for a fibre to stand off from
    float on = step(abs(X0), laid - 0.05), l = (0.025 + 0.085 * seed.z * seed.z) * on, an = seed.y * TAU;
    vec2 pc = plyAt(s, X0), dir = vec2(cos(an), sin(an));
    dir = rot(dir);
    float bend = (seed2.x - 0.5) * 3.0;
    float g = t * l;
    vec2 d2 = vec2(dir.x * cos(bend * t) - dir.y * sin(bend * t), dir.x * sin(bend * t) + dir.y * cos(bend * t));
    return vec3(X0 + (seed2.y - 0.5) * 1.7 * g + sin(t * 5.0 + seed.w * 9.0) * 0.006 * t * on,
        pc + dir * 0.148 + d2 * g) + vec3(0.0, 0.0, sag(X0));
  }

  void main() {
    float t = position.y;
    world = at(t);
    tangent = normalize(at(t + 0.05) - at(t - 0.05));
    vec3 e = normalize(eye - world);
    float wd = 0.00055 * (1.0 - 0.6 * t), mn = length(eye - world) * pixel * 0.5;
    float k = max(wd, mn);
    cover = clamp(wd / k * 1.2, 0.12, 1.0);
    side = seed2.z;
    world += normalize(cross(tangent, e)) * position.x * k;
    gl_Position = VIEW * vec4(world, 1.0);
  }
`;

/** Fine fibres catch the light along their length. */
export const FIBRE = /* glsl */ `
  in vec3 world, tangent;
  flat in float side;
  in float cover;

  void main() {
    vec3 T = normalize(tangent), E = normalize(eye - world);
    vec3 alb = side < 0.0 ? vec3(0.8, 0.03, 0.03) : vec3(0.03, 0.14, 0.85), q = vec3(0.0);
    for (int i = 0; i < COUNT; i++) {
      vec3 l = lampPos[i] - world;
      float d = length(l);
      l /= d;
      float a = dot(T, l), b = dot(T, E), sa = sqrt(max(0.0, 1.0 - a * a)), sb = sqrt(max(0.0, 1.0 - b * b));
      q += lampColor[i] / (d * d) * (alb * 0.22 * sa + pow(max(sa * sb - a * b, 0.0), 24.0) * 0.06);
    }
#ifdef BRIGHT
    q += alb * ambient * 0.8;
#endif
    color = vec4(q, cover);
  }
`;

/** The bright room: a sunny plaster wall behind the rope. */
export const PLASTER_VERTEX = /* glsl */ `
  in vec3 position;
  out vec3 world;

  void main() {
    world = position;
    gl_Position = VIEW * vec4(world, 1.0);
  }
`;

export const PLASTER = /* glsl */ `
  in vec3 world;
  uniform sampler2D plasterMap;
  uniform float laid;

  void main() {
    vec2 q = world.xz;
    vec3 a = texture(plasterMap, q * 0.31).rgb, b = texture(plasterMap, q.yx * 0.93 + 0.37).rgb;
    vec2 k = (a.xy - 0.502) + (b.xy - 0.502) * 0.45;
    float tone = (a.b - 0.5) * 0.75 + (b.b - 0.5) * 0.35;
    vec3 N = normalize(vec3(k.x * 0.62, -1.0, k.y * 0.62));
    vec3 l = lampPos[0] - world;
    float d = length(l);
    l /= d;
    // the rope keeps some of the light from all around away from the wall
    float z = world.z - 0.035 * sin(world.x * 1.12199);
    float near = 0.30 * world.y / (world.y * world.y + z * z) * (1.0 - smoothstep(laid - 0.4, laid + 0.9, abs(world.x)));
    vec3 light = lampColor[0] / (d * d) * 0.3183 * max(dot(N, l), 0.0) * pcf(shadow0, matrix0, world, 0.0055)
        + ambient * 1.25 * (1.0 - near);
    color = vec4(vec3(0.83, 0.82, 0.79) * (1.0 + tone * 0.16) * light, 1.0);
  }
`;

/** The room, behind everything. */
export const ROOM_VERTEX = /* glsl */ `
  precision highp float;
  in vec3 position;
  out vec2 uv;

  void main() {
    uv = position.xy * 0.5 + 0.5;
    gl_Position = vec4(position.xy, 0.9999999, 1.0);
  }
`;

/** A dark room with a little of each colour on its side. */
export const ROOM = /* glsl */ `
  precision highp float;
  in vec2 uv;
  out vec4 color;
  uniform vec4 glow;

  void main() {
    vec2 d = (uv - glow.xy) * vec2(1.1, 1.0);
    float r = length(d);
    vec3 c = mix(vec3(0.030, 0.037, 0.058), vec3(0.010, 0.013, 0.024), smoothstep(0.0, 0.38, r));
    c = mix(c, vec3(0.0035, 0.0045, 0.010), smoothstep(0.30, 0.85, r));
    c += vec3(0.012, 0.0012, 0.002) * exp(-dot(uv - vec2(-0.05, 0.25), uv - vec2(-0.05, 0.25)) * 7.0) * glow.z
        + vec3(0.0008, 0.0045, 0.018) * exp(-dot(uv - vec2(1.05, 0.45), uv - vec2(1.05, 0.45)) * 7.0) * glow.z;
    color = vec4(c, 1.0);
  }
`;
