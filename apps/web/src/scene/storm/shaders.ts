/** The shaders of the storm world. Metres, z is up, the storm stands in the direction of +y. */
import { GRAIN } from "../shaders.ts";

/** Colour of the open sky, by how high the eye looks. */
export const SKY = /* glsl */ `
  vec3 skyColor(float z) {
    vec3 c = vec3(0.02, 0.026, 0.03);
    c = mix(c, vec3(1.0, 0.90, 0.80), smoothstep(-0.004, 0.0005, z));
    c = mix(c, vec3(0.88, 0.86, 0.82), smoothstep(0.0, 0.016, z));
    c = mix(c, vec3(0.40, 0.60, 0.67), smoothstep(0.012, 0.055, z));
    c = mix(c, vec3(0.085, 0.27, 0.39), smoothstep(0.045, 0.12, z));
    c = mix(c, vec3(0.018, 0.09, 0.18), smoothstep(0.10, 0.25, z));
    c = mix(c, vec3(0.006, 0.028, 0.075), smoothstep(0.22, 0.5, z));
    return mix(c, vec3(0.002, 0.012, 0.04), smoothstep(0.45, 1.0, z));
  }
`;

/** Value noise for wind and small variation. */
export const NOISE = /* glsl */ `
  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x),
        f.y);
  }
`;

/** Slow gusts with a quick flutter on top. */
export const WIND = /* glsl */ `
  vec2 wind(vec2 p, float ph) {
    float g = noise(p * 0.16 - vec2(time * 0.55, time * 0.12)), q = noise(p * 0.9 - vec2(time * 1.3, 0.0) + 7.0);
    float w = 0.10 + 0.55 * g * g + 0.16 * (q - 0.5);
    return vec2(w, 0.18 * w) + vec2(sin(time * 2.3 + ph), cos(time * 1.9 + ph * 1.7)) * 0.028;
  }
`;

/** Height of the ground. The same formula as hill() in ground.ts. */
export const HILL = /* glsl */ `
  float hill(vec2 p) {
    float r = length(vec2(p.x, (p.y - 9.0) * 0.8)), a = clamp(p.y / 6.0, 0.0, 1.0),
        b = clamp(p.y / 30.0, 0.0, 1.0);
    return 0.2 * exp(-(r / 3.2) * (r / 3.2)) + 0.1 * sin(p.x * 0.35 + 1.0) * sin(p.y * 0.22 + 0.4) * a
        + 0.35 * sin(p.x * 0.045 + 0.8) * sin(p.y * 0.05) * b;
  }
`;

/** Light on everything that stands on the ground: the key light inside the storm, the low sun, the sky, shadows and haze. */
export const LIGHT = /* glsl */ `
  precision highp float;
  precision highp int;
  precision highp sampler2D;
  precision highp sampler2DShadow;
  out vec4 color;
  uniform vec3 keyDir, keyColor, warmDir, warmColor, coolDir, coolColor, fillDir, fillColor, eye;
  uniform vec3 ambient[9];
  uniform highp sampler2DShadow shadowMap;
  uniform mat4 shadowMatrix;
  uniform float flash, time;

  vec3 skylight(vec3 n) {
    return max(vec3(0), ambient[0] + ambient[1] * n.y + ambient[2] * n.z + ambient[3] * n.x
        + ambient[4] * n.x * n.y + ambient[5] * n.y * n.z + ambient[6] * (3.0 * n.z * n.z - 1.0)
        + ambient[7] * n.x * n.z + ambient[8] * (n.x * n.x - n.y * n.y));
  }

  ${GRAIN}

  float shadow(vec3 p, float r) {
    vec4 q = shadowMatrix * vec4(p, 1.0);
    vec3 s = q.xyz * 0.5 + 0.5;
    if (s.x < 0.01 || s.x > 0.99 || s.y < 0.01 || s.y > 0.99) return 1.0;
    float a = grain(gl_FragCoord.xy) * 6.2832, t = 0.0;
    for (float i = 0.0; i < 10.0; i++) {
      float k = sqrt((i + 0.5) / 10.0) * r, b = i * 2.399963 + a;
      t += textureLod(shadowMap, vec3(s.xy + vec2(cos(b), sin(b)) * k, s.z - 0.0012), 0.0);
    }
    vec2 e = 1.0 - smoothstep(0.42, 0.5, abs(s.xy - 0.5));
    return mix(1.0, t / 10.0, e.x * e.y);
  }

  ${SKY}

  vec3 air(vec3 c, vec3 p) {
    vec3 d = p - eye;
    float l = length(d);
    d /= l;
    float f = 1.0 - exp(-pow(max(l - 14.0, 0.0) / 125.0, 1.3));
    vec3 h = mix(vec3(0.42, 0.52, 0.56), vec3(0.86, 0.84, 0.80), smoothstep(60.0, 420.0, l));
    return mix(c, h * (0.75 + 0.25 * d.y), f * 0.94);
  }

  // front light plus light through thin leaves
  vec3 leafLight(vec3 p, vec3 n, vec3 alb, vec3 tr, float ao, float sr) {
    float s = shadow(p, sr);
    vec3 k = keyColor * (1.0 + flash * 2.0) * s;
    vec3 f = k * max(dot(n, keyDir), 0.0) + warmColor * max(dot(n, warmDir), 0.0)
        + coolColor * max(dot(n, coolDir), 0.0) + fillColor * max(dot(n, fillDir), 0.0);
    vec3 b = k * max(-dot(n, keyDir), 0.0) + warmColor * max(-dot(n, warmDir), 0.0)
        + coolColor * max(-dot(n, coolDir), 0.0) + fillColor * max(-dot(n, fillDir), 0.0);
    return alb * (f * mix(0.45, 1.0, ao) + skylight(n) * ao) + tr * (b * mix(0.45, 1.0, ao) + skylight(-n) * ao);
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
  uniform mat4 modelMatrix;
  uniform vec3 eye;
  uniform float time, pixel;
  ${NOISE}
  ${WIND}
`;

/** How much cloud there is at a point: the baked shape, worn away by noise that is drawn out along the turn of the storm. */
export const CLOUD = /* glsl */ `
  uniform sampler3D shapeMap, noiseMap;
  uniform float turn, time;
  const vec3 CENTRE = vec3(0.0, 150.0, 5.0);
  const vec3 SIZE = vec3(125.0, 125.0, 80.0);
  const float THICKNESS = 0.052;

  vec3 inBox(vec3 p) {
    vec3 q = (p - CENTRE) / SIZE;
    float c = cos(turn), s = sin(turn);
    return vec3(mat2(c, -s, s, c) * q.xy * 0.5 + 0.5, q.z);
  }

  float shape(vec3 p) {
    vec3 u = inBox(p);
    return any(greaterThan(abs(u - 0.5), vec3(0.5))) ? 0.0 : textureLod(shapeMap, u, 0.0).r;
  }

  float cloud(vec3 p) {
    vec3 u = inBox(p);
    if (any(greaterThan(abs(u - 0.5), vec3(0.5)))) return 0.0;
    float b = textureLod(shapeMap, u, 0.0).r;
    if (b < 0.012) return 0.0;
    vec2 q = u.xy * 2.0 - 1.0;
    float rr = length(q), th = atan(q.y, q.x) * 0.1591549;
    float m = time * 0.0022;
    // noise drawn out along the turn of the storm, so the detail reads as streaks and not as cotton
    vec4 n = textureLod(noiseMap, vec3(rr * 2.6, th * 4.0 + rr * 0.9, u.z * 2.3 + m), 0.0),
        k = textureLod(noiseMap, vec3(rr * 8.5 + n.g * 0.10, th * 9.0 + rr * 3.0, u.z * 8.0 - m * 2.0), 0.0);
    float e = (n.r - 0.42) * 0.58 + (k.g - 0.5) * 0.30 * (1.0 - b * 0.4);
    return max(b - e, 0.0) * mix(0.55, 1.0, b) * smoothstep(0.012, 0.10, b);
  }
`;

/** Light that reaches each point of the cloud. Red from its glowing core, green from the sun behind, blue from the open sky. */
export const CLOUD_LIGHT = /* glsl */ `
  uniform float slice;
  const vec3 CORE = vec3(-26.0, 122.0, 33.0), CORE2 = vec3(34.0, 143.0, 44.0);

  float depthTo(vec3 p, vec3 d, float len, float n) {
    float s = 0.0, h = len / n;
    for (float i = 0.5; i < n; i++) s += cloud(p + d * h * i);
    return s * h * THICKNESS * 2.6;
  }

  float scatter(float t) {
    return exp(-t) + 0.42 * exp(-t * 0.38) + 0.12 * exp(-t * 0.12);
  }

  void main() {
    vec3 p = CENTRE + (vec3(uv * 2.0 - 1.0, slice)) * SIZE;
    vec3 a = CORE - p, b = CORE2 - p;
    float la = length(a), lb = length(b);
    float R = scatter(depthTo(p, a / la, la, 14.0)) * 1500.0 / (la * la + 240.0)
        + scatter(depthTo(p, b / lb, lb, 14.0)) * 420.0 / (lb * lb + 200.0);
    vec3 s1 = normalize(vec3(-320.0, 270.0, 42.0)), s2 = normalize(vec3(260.0, 230.0, 34.0));
    float G = scatter(depthTo(p, s1, 110.0, 14.0)) * 0.62 + scatter(depthTo(p, s2, 110.0, 12.0)) * 0.30;
    float B = scatter(depthTo(p, normalize(vec3(0.2, -0.86, 0.46)), 80.0, 10.0)) * 0.6
        + scatter(depthTo(p, vec3(0.0, -0.6, -0.8), 40.0, 6.0)) * 0.4;
    color = vec4(R, G, B, 1.0);
  }
`;

/** Walks through the cloud along each line of sight, then mixes in the last frame so few steps are enough. */
export const CLOUD_MARCH = /* glsl */ `
  ${GRAIN}
  uniform sampler3D lightMap;
  uniform sampler2D lastFrame;
  uniform mat4 inverseView, lastView;
  uniform vec3 eye;
  uniform vec2 size;
  uniform float seed, steps, keep, flash;
  uniform vec4 flashAt;
  uniform vec3 strength;

  float phase(float c, float g) {
    return (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * c, 1.5);
  }

  void main() {
    vec4 q = inverseView * vec4(uv * 2.0 - 1.0, 1.0, 1.0);
    vec3 d = normalize(q.xyz / q.w - eye);
    vec3 lo = CENTRE - SIZE * vec3(1, 1, 0), hi = CENTRE + SIZE;
    vec3 t0 = (lo - eye) / d, t1 = (hi - eye) / d;
    vec3 a = min(t0, t1), b = max(t0, t1);
    float n = max(max(a.x, a.y), max(a.z, 0.0)), f = min(b.x, min(b.y, b.z));
    vec3 L = vec3(0);
    float Tr = 1.0;
    float mean = 0.0, mw = 0.0;
    if (f > n && d.z > -0.02) {
      float h = (f - n) / steps;
      h = min(h, 4.6);
      float j = fract(grain(gl_FragCoord.xy) + seed * 0.61803);
      float t = n + h * j;
      vec3 s1 = normalize(vec3(-320.0, 270.0, 42.0)), s2 = normalize(vec3(260.0, 230.0, 34.0));
      float ph1 = phase(dot(d, s1), 0.45) * 0.55 + 0.35, ph2 = phase(dot(d, s2), 0.45) * 0.55 + 0.35;
      for (int i = 0; i < 110; i++) {
        if (t > f || Tr < 0.012) break;
        vec3 p = eye + d * t;
        float bb = shape(p);
        if (bb < 0.01) {
          t += h * 1.7;
          continue;
        }
        float x = cloud(p);
        if (x > 0.002) {
          float sg = x * THICKNESS * 2.6;
          vec3 l = textureLod(lightMap, (p - CENTRE) / SIZE * vec3(0.5, 0.5, 1.0) + vec3(0.5, 0.5, 0.0), 0.0).rgb;
          vec3 dl = normalize(vec3(-26.0, 122.0, 33.0) - p);
          float x2 = cloud(p + dl * 5.0);
          float det = clamp(1.0 + (x - x2) * 2.1, 0.30, 2.1);
          float under = exp(-max(0.0, (x2 - 0.15)) * 1.4);
          vec3 c = vec3(0.90, 0.955, 1.0) * l.r * det * strength.x
              + (vec3(1.0, 0.76, 0.58) * ph1 * 0.62 + vec3(0.70, 0.85, 1.0) * ph2 * 0.34) * l.g * strength.y
              * mix(0.6, 1.0, under) + vec3(0.20, 0.34, 0.50) * 0.115 * l.b * strength.z * (0.7 + 0.3 * det)
              + vec3(0.010, 0.015, 0.022);
          vec3 fd = p - flashAt.xyz;
          c += vec3(0.80, 0.88, 1.0) * flash * flashAt.w * 900.0 / (dot(fd, fd) + 160.0) * det * exp(-x * 1.2);
          float st = exp(-sg * h);
          L += Tr * c * (1.0 - st);
          mean += t * Tr * (1.0 - st);
          mw += Tr * (1.0 - st);
          Tr *= st;
        }
        t += h;
      }
    }
    vec4 now = vec4(L, Tr);
    float dist = mw > 0.02 ? mean / mw : 150.0;
    vec4 h4 = lastView * vec4(eye + d * dist, 1.0);
    vec2 u = h4.xy / h4.w * 0.5 + 0.5;
    if (keep > 0.0 && all(greaterThan(u, vec2(0.0))) && all(lessThan(u, vec2(1.0)))) {
      vec4 old = textureLod(lastFrame, u, 0.0);
      float k = keep * (1.0 - clamp(length((u - uv) * size) * 0.012, 0.0, 0.5));
      now = mix(now, old, k);
    }
    color = now;
  }
`;

/** The backdrop, behind everything. */
export const BACKDROP_VERTEX = /* glsl */ `
  precision highp float;
  in vec3 position;
  out vec2 uv;

  void main() {
    uv = position.xy * 0.5 + 0.5;
    gl_Position = vec4(position.xy, 0.9999999, 1.0);
  }
`;

/** Sky with the cloud in front of it. The cloud is drawn small and enlarged with a smooth (cubic) filter. */
export const BACKDROP = /* glsl */ `
  precision highp float;
  precision highp sampler2D;
  in vec2 uv;
  out vec4 color;
  uniform sampler2D cloudMap;
  uniform mat4 inverseView;
  uniform vec3 eye;
  uniform vec2 cloudSize;
  ${SKY}

  vec4 cubic(sampler2D s, vec2 u) {
    vec2 p = u * cloudSize - 0.5, f = fract(p);
    p -= f;
    vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f),
        w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f), w12 = w1 + w2, o2 = w2 / w12;
    vec2 a = (p - 0.5) / cloudSize, b = (p + 0.5 + o2) / cloudSize, c = (p + 2.5) / cloudSize;
    vec4 r = textureLod(s, vec2(b.x, a.y), 0.0) * w12.x * w0.y + textureLod(s, vec2(a.x, b.y), 0.0) * w0.x * w12.y
        + textureLod(s, b, 0.0) * w12.x * w12.y + textureLod(s, vec2(c.x, b.y), 0.0) * w3.x * w12.y
        + textureLod(s, vec2(b.x, c.y), 0.0) * w12.x * w3.y;
    float t = w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y;
    return max(r / t, 0.0);
  }

  void main() {
    vec4 q = inverseView * vec4(uv * 2.0 - 1.0, 1.0, 1.0);
    vec3 d = normalize(q.xyz / q.w - eye);
    vec4 c = cubic(cloudMap, uv);
    vec3 s = skyColor(d.z);
    float az = d.x * 0.8;
    s *= 1.0 - 0.16 * smoothstep(0.0, 0.9, abs(az));
    color = vec4(s * c.a + c.rgb, 1.0);
  }
`;

/** The hills, as a mesh that gets coarser with distance. */
export const GROUND_VERTEX = /* glsl */ `
  in vec3 position, normal;
  out vec3 world, facing;

  void main() {
    world = position;
    facing = normal;
    gl_Position = VIEW * vec4(position, 1.0);
  }
`;

/** Dark soil near the eye; far away it takes the colour of the flowers that stand on it. */
export const GROUND = /* glsl */ `
  in vec3 world, facing;
  ${NOISE}

  void main() {
    float l = length(world - eye);
    float a = noise(world.xy * 3.0) * 0.6 + noise(world.xy * 11.0) * 0.4;
    vec3 c = mix(vec3(0.006, 0.010, 0.005), vec3(0.022, 0.030, 0.012), a);
    float d = smoothstep(0.42, 0.75, noise(world.xy * vec2(0.33, 0.22) + 3.0) * 0.6
        + noise(world.xy * vec2(1.1, 0.8)) * 0.4);
    vec3 far = mix(vec3(0.030, 0.052, 0.020), vec3(0.26, 0.010, 0.012), d * 0.75);
    c = mix(c, far, smoothstep(14.0, 70.0, l));
    // what grows here stands upright, so it catches the light of the storm in front more than the light from above
    vec3 nn = normalize(vec3(0.0, 0.45, 0.9) - facing);
    color = vec4(air(c * (skylight(nn) + keyColor * 0.30 * shadow(world, 0.006) + warmColor * 0.12
        + coolColor * 0.1), world), 1.0);
  }
`;

/** One flower: turned, tilted, and bent by the wind. place = position and size, pose = turn, two tilts and a random number. */
export const FLOWER_VERTEX = /* glsl */ `
  in vec3 position, normal;
  in vec2 uv;
  in float part;
  in vec4 place, pose;
  uniform float tall;
  out vec3 world, facing;
  out vec2 st;
  out float above;
  flat out float kind, chance;

  void main() {
    float ca = cos(pose.x), sa = sin(pose.x);
    mat3 Z = mat3(ca, sa, 0.0, -sa, ca, 0.0, 0.0, 0.0, 1.0);
    float cx = cos(pose.y), sx = sin(pose.y), cy = cos(pose.z), sy = sin(pose.z);
    mat3 X = mat3(1.0, 0.0, 0.0, 0.0, cx, sx, 0.0, -sx, cx) * mat3(cy, 0.0, -sy, 0.0, 1.0, 0.0, sy, 0.0, cy);
    vec3 p = X * Z * (position * place.w);
    vec3 N = X * Z * normal;
    float k = clamp(position.z / tall, 0.0, 1.3);
    vec2 W = wind(place.xy, pose.w * 40.0);
    float b = k * k * 0.26 * place.w * tall / 0.5;
    p.xy += W * b;
    p.z -= dot(W, W) * b * 0.5;
    N.xy -= W * N.z * k * 0.7;
    world = p + place.xyz;
    facing = N;
    st = uv;
    kind = part;
    chance = pose.w;
    gl_Position = VIEW * vec4(world, 1.0);
    above = position.z * place.w;
  }
`;

/** Petals with fine veins and a dark heart. Light shines through them from behind. */
export const FLOWER = /* glsl */ `
  in vec3 world, facing;
  in vec2 st;
  in float above;
  flat in float kind, chance;
  ${NOISE}

  void main() {
    vec3 N = normalize(facing) * (gl_FrontFacing ? 1.0 : -1.0);
    vec3 E = normalize(eye - world);
    vec3 alb, tr;
    float ao = 1.0, sp = 0.0;
    if (kind > 1.5) {
      alb = vec3(0.02, 0.014, 0.025);
      tr = vec3(0.0);
      sp = 0.05;
    } else if (kind < 0.5) {
      alb = vec3(0.07, 0.11, 0.035) * (0.6 + 0.7 * chance);
      tr = alb * 0.35;
      sp = 0.05;
      ao = 0.75;
    } else {
      float vein = noise(vec2(st.x * 34.0, st.y * 2.2 + chance * 9.0)) * 0.6
          + noise(vec2(st.x * 71.0, st.y * 3.0 + chance * 5.0)) * 0.4;
      vec3 b = vec3(0.62, 0.005, 0.014);
      b = mix(b, vec3(0.60, 0.030, 0.006), smoothstep(0.62, 1.0, chance));
      b *= 0.78 + 0.44 * fract(chance * 7.3);
      alb = mix(vec3(0.012, 0.004, 0.006), b * 0.55, smoothstep(0.15, 0.31, st.y));
      alb = mix(alb, b, smoothstep(0.28, 0.62, st.y));
      alb = mix(alb, min(b * 1.25 + 0.01, 1.0), smoothstep(0.62, 1.0, st.y));
      float fold = noise(vec2(st.x * 6.0 + chance * 31.0, st.y * 1.6 + chance * 7.0));
      alb = mix(alb, b * 0.22, vein * 0.62 * smoothstep(0.15, 0.3, st.y));
      alb *= 0.62 + 0.62 * fold;
      tr = alb * vec3(1.5, 1.05, 0.7) * (0.75 + 0.9 * smoothstep(0.55, 1.0, st.y));
      ao = mix(0.10, 1.0, smoothstep(0.08, 0.95, st.y + 0.18 * (fold - 0.5)));
      sp = 0.10;
      float e = dFdx(vein) * 1.5, f = dFdy(vein) * 1.5;
      vec3 X = dFdx(world), Y = dFdy(world);
      float ln = max(length(X), length(Y)) + 1e-6;
      N = normalize(N - clamp((X * e + Y * f) / ln * 0.16, -0.4,
          0.4) * (1.0 - smoothstep(1.5, 5.0, length(eye - world))));
    }
    vec3 c = leafLight(world, N, alb * 0.42, tr * 0.46, ao, 0.0035);
    float fr = 1.0 - min(abs(dot(N, E)), 1.0);
    c += (warmColor * max(dot(N, warmDir), 0.0) + coolColor * max(dot(N, coolDir), 0.0)
        + keyColor * 0.35 * max(dot(N, keyDir), 0.0)) * sp * fr * fr * fr * 4.0 * ao;
    c *= mix(0.45, 1.0, smoothstep(0.02, 0.30, above));
    color = vec4(air(c, world), 1.0);
  }
`;

/**
 * One blade. Blades keep their place in the world while the patch they belong to moves along with the camera. Within
 * reach of the lens they stay short, or a single one would cross the whole picture.
 */
export const GRASS_VERTEX = /* glsl */ `
  in vec3 position;
  in vec4 seed;
  in vec2 seed2;
  uniform float span, nearest, farthest, joints;
  uniform vec2 origin;
  uniform vec3 forward;
  out vec3 world, facing;
  out vec2 st;
  out float cover;
  flat out float chance;
  ${HILL}

  void main() {
    vec2 q = origin + mod(seed.xy * span - origin, span);
    vec2 rel = q - eye.xy;
    float d0 = length(rel);
    float keep = smoothstep(nearest, nearest * 1.25 + 0.02,
        d0) * (1.0 - smoothstep(farthest * 0.8, farthest, d0));
    if (keep <= 0.0 || dot(rel, forward.xy) < forward.z * d0 - 0.6) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      world = facing = vec3(0);
      st = vec2(0);
      cover = chance = 0.0;
      return;
    }
    float cl = noise(q * 1.9), big = noise(q * 0.35 + 40.0);
    float h = TALL * (0.30 + 0.55 * seed2.x + 0.42 * cl * seed2.y + 0.30 * big * seed2.x) * keep
        * smoothstep(0.10, 1.10, d0);
    float stalk = step(0.965, seed2.y);
    h *= 1.0 + stalk * 0.55;
    vec3 root = vec3(q, hill(q) - 0.012);
    float t = position.y / joints, s = position.x;
    float bend = (0.12 + 0.75 * seed2.x * seed2.x) * (1.0 - 0.6 * stalk);
    vec2 dir = vec2(cos(seed.z), sin(seed.z)), sd = vec2(-dir.y, dir.x);
    vec2 gust = wind(q, seed.w * 40.0);
    vec3 c = root + h * vec3((dir * bend + gust * 0.62) * t * t,
        t - (0.26 * bend + dot(gust, gust) * 0.25) * t * t);
    vec3 along = normalize(vec3((dir * 2.0 * bend + gust * 1.24) * t, 1.0 - 0.52 * bend * t));
    float dist = length(c - eye);
    float prof = mix(pow(max(1.0 - t, 0.0), 0.75), 0.35
        + 1.5 * smoothstep(0.72, 0.80, t) * (1.0 - smoothstep(0.90, 1.02, t)), stalk);
    float wd = (0.0013 + 0.0021 * seed2.y * (1.0 - stalk)) * WIDE * prof;
    float mn = dist * pixel * 0.55 * (1.0 - 0.7 * t);
    float ww = max(wd, mn);
    cover = mix(0.55, 1.0, clamp(wd / ww, 0.0, 1.0));
    vec3 e = normalize(eye - c);
    vec3 side = normalize(mix(vec3(sd, 0.0), normalize(cross(along, e)), smoothstep(2.0, 12.0, dist)));
    world = c + side * s * ww;
    facing = normalize(cross(side, along) + side * s * 0.6);
    st = vec2(s, t);
    chance = mix(seed.w * 0.92 + 0.02, 0.97, stalk);
    gl_Position = VIEW * vec4(world, 1.0);
  }
`;

/** Dark at the root, thin and bright at the tip, with a few dry stalks. */
export const GRASS = /* glsl */ `
  in vec3 world, facing;
  in vec2 st;
  in float cover;
  flat in float chance;

  void main() {
    vec3 N = normalize(facing) * (gl_FrontFacing ? 1.0 : -1.0);
    float a = mix(0.04, 1.0, smoothstep(0.0, 1.0, st.y * 0.9 + 0.1 * st.y));
    vec3 c = mix(vec3(0.026, 0.058, 0.030), vec3(0.070, 0.098, 0.036), chance);
    c = mix(c, vec3(0.17, 0.155, 0.095), step(0.90, chance) * 0.8);
    c *= (0.40 + 0.95 * fract(chance * 13.7));
    vec3 E = normalize(eye - world);
    vec3 q = leafLight(world, N, c * 0.8, c * mix(vec3(1.2, 1.25, 0.65), vec3(1.05, 1.05, 0.80),
        step(0.9, chance)) * 0.62, a, 0.0035);
    vec3 H1 = normalize(E + warmDir), H2 = normalize(E + coolDir), H3 = normalize(E + keyDir);
    q += (warmColor * pow(max(dot(N, H1), 0.0), 36.0) + coolColor * pow(max(dot(N, H2), 0.0), 36.0)
        + keyColor * 0.6 * pow(max(dot(N, H3), 0.0), 36.0)) * 0.13 * a;
    color = vec4(air(q * cover, world), 1.0);
  }
`;

/** The tail of the coat moves in the wind. */
export const PERSON_VERTEX = /* glsl */ `
  in vec3 position, normal;
  in float ao, part;
  out vec3 world, facing, body;
  out float open;
  flat out float kind;

  void main() {
    vec3 L = position;
    float dn = clamp((1.02 - L.z) / 0.62, 0.0, 1.0);
    dn = dn * dn * step(0.5, part) * step(part, 1.5);
    float g = 0.5 + noise(vec2(time * 0.45, 3.0)) * 1.0;
    L.x -= dn * (0.02 + 0.035 * g * sin(time * 1.7 + L.z * 5.0 + L.y * 6.0) + 0.05 * (g - 0.8));
    L.y += dn * 0.022 * sin(time * 2.3 + L.x * 14.0 + L.z * 4.0);
    world = (modelMatrix * vec4(L, 1.0)).xyz;
    facing = mat3(modelMatrix) * normal;
    open = ao;
    kind = part;
    body = position;
    gl_Position = VIEW * vec4(world, 1.0);
  }
`;

/** Skin, wool and leather. Light that grazes the cloth makes its edge soft. */
export const PERSON = /* glsl */ `
  in vec3 world, facing, body;
  in float open;
  flat in float kind;
  ${NOISE}

  void main() {
    vec3 N = normalize(facing), E = normalize(eye - world);
    vec3 c = kind < 0.5 ? vec3(0.30, 0.165, 0.105) : kind > 1.5 && kind < 2.5 ? vec3(0.011, 0.012, 0.017)
        : vec3(0.015, 0.017, 0.024);
    float ao = open;
    if (kind > 0.5) {
      float t = noise(body.xz * 420.0) + noise(body.zy * 420.0);
      float f = noise(vec2(body.x * 26.0 + body.y * 20.0, body.z * 5.0));
      N = normalize(N + (vec3(noise(body.xz * 300.0), noise(body.yz * 300.0 + 9.0), noise(body.xy * 300.0 + 4.0))
          - 0.5) * 0.30);
      c *= 0.75 + 0.175 * t + 0.25 * f;
    }
    float s = shadow(world, 0.004);
    float fr = 1.0 - clamp(dot(N, E), 0.0, 1.0);
    float sheen = pow(fr, 2.4) * (kind < 0.5 ? 0.10 : 0.34);
    vec3 k = keyColor * s * (1.0 + flash * 2.0);
    vec3 d = k * max(dot(N, keyDir), 0.0) + warmColor * max(dot(N, warmDir) * 0.8 + 0.2, 0.0)
        + coolColor * max(dot(N, coolDir) * 0.8 + 0.2, 0.0) + fillColor * max(dot(N, fillDir), 0.0);
    vec3 q = c * (d + skylight(N)) * ao
        + (k * max(dot(N, keyDir) * 0.6 + 0.4, 0.0) * 0.45 + warmColor * max(dot(N, warmDir) * 0.6 + 0.4, 0.0)
        + coolColor * max(dot(N, coolDir) * 0.6 + 0.4, 0.0) + skylight(N) * 0.4) * sheen * 0.055 * ao;
    q *= mix(0.25, 1.0, smoothstep(0.05, 0.5, body.z));
    color = vec4(air(q, world), 1.0);
  }
`;

/** One strand through five points, as a ribbon that faces the eye and is never thinner than a pixel. */
export const HAIR_VERTEX = /* glsl */ `
  in vec3 position, p0, p1, p2, p3, p4;
  out vec3 world, tangent;
  out float along;

  void main() {
    int k = int(position.y);
    vec3 P[5] = vec3[5](p0, p1, p2, p3, p4);
    vec3 c = P[k], T = normalize(P[min(k + 1, 4)] - P[max(k - 1, 0)]);
    float t = position.y / 4.0;
    c.xy += t * t * 0.006 * vec2(sin(time * 3.0 + c.z * 60.0), cos(time * 2.6 + c.x * 70.0));
    vec3 W = (modelMatrix * vec4(c, 1.0)).xyz;
    tangent = mat3(modelMatrix) * T;
    vec3 e = normalize(eye - W);
    vec3 S = normalize(cross(tangent, e));
    float ww = max(0.0006 * (1.0 - 0.75 * t), length(eye - W) * pixel * 0.42);
    world = W + S * position.x * ww;
    along = t;
    gl_Position = VIEW * vec4(world, 1.0);
  }
`;

/** Light along a strand, after Kajiya and Kay (1989). */
export const HAIR = /* glsl */ `
  in vec3 world, tangent;
  in float along;

  vec3 lit(vec3 T, vec3 E, vec3 D, vec3 c) {
    float a = dot(T, D), b = dot(T, E), sa = sqrt(max(0.0, 1.0 - a * a)), sb = sqrt(max(0.0, 1.0 - b * b));
    return c * sa * 0.5 + pow(max(sa * sb - a * b, 0.0), 80.0) * 0.0022
        + pow(max(sa * sb - a * b - 0.02, 0.0), 9.0) * c * 0.9;
  }

  void main() {
    vec3 T = normalize(tangent), E = normalize(eye - world);
    vec3 c = vec3(0.0060, 0.0046, 0.0040);
    vec3 q = c * skylight(-E) * 0.7;
    q += keyColor * (1.0 + flash * 2.0) * lit(T, E, keyDir, c) + warmColor * lit(T, E, warmDir, c)
        + coolColor * lit(T, E, coolDir, c);
    color = vec4(air(q * mix(0.35, 1.0, along), world), 1.0);
  }
`;

/** A petal carried by the wind. It shrinks to nothing close to the eye. */
export const LOOSE_VERTEX = /* glsl */ `
  in vec3 position, normal;
  in vec2 uv;
  in vec4 seed;
  out vec3 world, facing;
  out vec2 st;
  out float above;
  flat out float kind, chance;

  void main() {
    float T = time * (0.05 + 0.05 * seed.w) + seed.x;
    vec3 c = vec3(mix(-9.0, 9.0, fract(T)), mix(-0.5, 15.0, seed.y),
        0.25 + 2.6 * seed.z * seed.z + 0.35 * sin(T * 23.0 + seed.w * 6.0));
    c.y += sin(T * 9.0 + seed.x * 20.0) * 0.5;
    float a = time * (1.2 + 2.0 * seed.w) + seed.x * 30.0, b = time * (0.9 + 1.3 * seed.z) + seed.y * 20.0;
    mat3 A = mat3(cos(a), sin(a), 0.0, -sin(a), cos(a), 0.0, 0.0, 0.0, 1.0),
        B = mat3(1.0, 0.0, 0.0, 0.0, cos(b), sin(b), 0.0, -sin(b), cos(b));
    world = c + A * B * (position * 0.8 * smoothstep(1.1, 2.2, length(c - eye)));
    facing = A * B * normal;
    st = uv;
    kind = 1.0;
    chance = seed.w;
    above = 1.0;
    gl_Position = VIEW * vec4(world, 1.0);
  }
`;
