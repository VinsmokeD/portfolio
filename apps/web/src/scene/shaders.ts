/** Shaders all three worlds share: the passes that turn a rendered frame into a finished picture. */

/** Even noise that never clumps, used to spread samples. After Jimenez (2014). */
export const GRAIN = /* glsl */ `
  float grain(vec2 p) {
    return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
  }
`;

/**
 * How much more a surface shines at a flat angle, 0 to 1. After Schlick (1994). The angle is clamped: two unit vectors can
 * give a little more than 1, and a power of a number below 0 is not a number, which would leave black holes in the picture.
 */
export const GRAZE = /* glsl */ `
  float graze(float c) {
    float k = 1.0 - clamp(c, 0.0, 1.0), q = k * k;
    return q * q * k;
  }
`;

/** AgX, a film-like tone curve with a firm contrast, and the final grade. */
export const FILM = /* glsl */ `
  vec3 agx(vec3 c) {
    const mat3 A = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992,
        0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104);
    const mat3 B = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368,
        1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
    c = A * max(c, 1e-10);
    c = clamp((log2(c) + 12.47393) / 16.5, 0.0, 1.0);
    vec3 x2 = c * c, x4 = x2 * x2;
    c = 15.5 * x4 * x2 - 40.14 * x4 * c + 31.96 * x4 - 6.868 * x2 * c + 0.4298 * x2 + 0.1191 * c - 0.00232;
    return max(B * c, 0.0);
  }

  vec3 grade(vec3 c, float contrast, float saturation) {
    c = pow(c, vec3(contrast));
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    return clamp(l + (c - l) * saturation, 0.0, 1.0);
  }
`;

/** For the bright worlds: clean colours stay clean and only the brightest part rolls off. Khronos PBR Neutral, then sRGB. */
export const NEUTRAL = /* glsl */ `
  vec3 neutral(vec3 c) {
    float x = min(c.r, min(c.g, c.b)), of = x < 0.08 ? x - 6.25 * x * x : 0.04;
    c -= of;
    float p = max(c.r, max(c.g, c.b));
    if (p > 0.76) {
      float d = 0.24, n = 1.0 - d * d / (p + d - 0.76);
      c *= n / p;
      float g = 1.0 - 1.0 / (0.15 * (p - n) + 1.0);
      c = mix(c, vec3(n), g);
    }
    return mix(c * 12.92, 1.055 * pow(max(c, 1e-6), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  }
`;

/** One triangle that covers the screen. */
export const SCREEN = /* glsl */ `
  precision highp float;
  out vec2 uv;

  void main() {
    uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
    gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0);
  }
`;

/** Starts every full-screen fragment shader. */
export const PASS = /* glsl */ `
  precision highp float;
  precision highp sampler2D;
  precision highp sampler3D;
  in vec2 uv;
  out vec4 color;
`;

/** Halves the picture and stores how blurred each point is: minus in front of the focus, plus behind it. */
export const MEASURE = /* glsl */ `
  uniform sampler2D image, depthMap;
  uniform vec2 texel;
  uniform vec4 lens;
  uniform float farBlur;

  float depthAt(vec2 u) {
    float z = textureLod(depthMap, u, 0.0).r * 2.0 - 1.0;
    return 2.0 * lens.z * lens.w / (lens.w + lens.z - z * (lens.w - lens.z));
  }

  void main() {
    vec3 s = vec3(0);
    float w = 0.0, c = 0.0;
    for (int i = 0; i < 4; i++) {
      vec2 u = uv + texel * (vec2(i & 1, i >> 1) - 0.5);
      float d = depthAt(u);
      float k = 1.0 - lens.x / d;
      k = k < 0.0 ? max(k * lens.y, -lens.y * 1.6) : k * farBlur;
      vec3 q = clamp(textureLod(image, u, 0.0).rgb, 0.0, 24.0);
      float a = 1.0 / (1.0 + max(q.r, max(q.g, q.b)) * 0.25);
      s += q * a;
      w += a;
      c += k;
    }
    color = vec4(s / w, c * 0.25);
  }
`;

/** Gathers the light of a round lens opening. */
export const BLUR = /* glsl */ `
  uniform sampler2D image;
  uniform vec2 texel;
  uniform float reach;
  ${GRAIN}
  // image.a is the signed blur radius as a share of the height: minus is nearer than the focus
  void main() {
    vec4 c = texture(image, uv);
    float H = 1.0 / texel.y;
    float own = c.a * H;
    float size = abs(own);
    vec3 col = c.rgb;
    float tot = 1.0;
    float near = 0.0;
    float rot = grain(gl_FragCoord.xy) * 6.2832;
    const float N = 56.0;
    for (float i = 1.0; i <= N; i++) {
      float r = sqrt((i - 0.5) / N) * reach;
      float a = i * 2.399963 + rot;
      vec2 u = uv + vec2(cos(a), sin(a)) * r * texel;
      vec4 s = textureLod(image, u, 0.0);
      float sc = s.a * H;
      float sz = abs(sc);
      if (sc > own + 0.5) sz = clamp(sz, 0.0, size * 1.5);
      float m = smoothstep(r - 0.75, r + 0.75, sz);
      col += mix(col / tot, s.rgb, m);
      tot += 1.0;
      if (sc < -0.5) near += m;
    }
    color = vec4(col / tot, clamp(max(smoothstep(0.35, 1.3, size), near / N * 3.2), 0.0, 1.0));
  }
`;

/** Smooths the grain the lens blur leaves. */
export const SOFTEN = /* glsl */ `
  uniform sampler2D image;
  uniform vec2 texel;

  void main() {
    vec4 s = texture(image, uv) * 4.0;
    s += texture(image, uv + texel * vec2(1, 0)) * 2.0 + texture(image, uv - texel * vec2(1, 0)) * 2.0
        + texture(image, uv + texel * vec2(0, 1)) * 2.0 + texture(image, uv - texel * vec2(0, 1)) * 2.0;
    s += texture(image, uv + texel) + texture(image, uv - texel) + texture(image, uv + texel * vec2(1, -1))
        + texture(image, uv + texel * vec2(-1, 1));
    color = s / 16.0;
  }
`;

/** Bloom, going down: keeps what is brighter than the threshold. */
export const SHRINK = /* glsl */ `
  uniform sampler2D image;
  uniform vec2 texel;
  uniform float threshold;

  void main() {
    vec3 a = texture(image, uv).rgb * 4.0 + texture(image, uv + texel).rgb + texture(image, uv - texel).rgb
        + texture(image, uv + texel * vec2(1, -1)).rgb + texture(image, uv - texel * vec2(1, -1)).rgb;
    a /= 8.0;
    if (threshold > 0.0) {
      float l = max(a.r, max(a.g, a.b));
      a *= max(0.0, l - threshold) / max(l, 1e-4);
    }
    color = vec4(a, 1.0);
  }
`;

/** Bloom, coming back up. */
export const GROW = /* glsl */ `
  uniform sampler2D image, below;
  uniform vec2 texel;

  void main() {
    vec3 s = texture(image, uv + texel * vec2(-1, 0) * 2.0).rgb
        + texture(image, uv + texel * vec2(1, 0) * 2.0).rgb + texture(image, uv + texel * vec2(0, 1) * 2.0).rgb
        + texture(image, uv - texel * vec2(0, 1) * 2.0).rgb
        + 2.0 * (texture(image, uv + texel).rgb + texture(image, uv - texel).rgb
        + texture(image, uv + texel * vec2(1, -1)).rgb + texture(image, uv + texel * vec2(-1, 1)).rgb);
    color = vec4(s / 12.0 + texture(below, uv).rgb, 1.0);
  }
`;

/** For the shadow map: only depth matters. */
export const DEPTH = /* glsl */ `
  precision highp float;
  out vec4 color;

  void main() {
    color = vec4(1);
  }
`;

/** The last pass: sharpens a little, adds lens blur and glow, then the tone curve, the veil behind text and fine grain. */
export const develop = (curve: "agx" | "neutral", finish: string) => /* glsl */ `
  uniform sampler2D image, blurred, glow;
  uniform vec2 texel;
  uniform vec4 grading;
  uniform vec4 veil;
  uniform float vignette, seed, aspect;
  ${FILM}
  ${NEUTRAL}
  ${GRAIN}
  ${finish}

  vec3 lightAt(float x, float y) {
    return max(texture(image, uv + texel * vec2(x, y)).rgb, 0.0);
  }

  void main() {
    vec3 c = lightAt(0.0, 0.0);
    vec3 around = lightAt(1.0, 0.0) + lightAt(-1.0, 0.0) + lightAt(0.0, 1.0) + lightAt(0.0, -1.0);
    vec3 sharp = c + (c - around * 0.25) * 0.35;
    c = clamp(sharp, min(c, around * 0.2), max(c, around * 0.3) + 0.02);
    vec4 f = texture(blurred, uv);
    c = mix(c, f.rgb, f.a);
    c += texture(glow, uv).rgb * grading.w;
    c = finish(c, uv);
    vec2 q = (uv - 0.5) * vec2(min(aspect, 1.6) / 1.6, 1.0);
    c *= 1.0 - vignette * smoothstep(0.25, 1.0, dot(q, q) * 2.4);
    c = grade(${curve}(max(c * grading.z, 0.0)), grading.x, grading.y);
    c = mix(c, veil.rgb, veil.a);
    c += (grain(gl_FragCoord.xy + seed) - 0.5) / 255.0;
    color = vec4(c, 1.0);
  }
`;
