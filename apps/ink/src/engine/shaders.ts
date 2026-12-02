/*
 * Every painting texture is addressed in painting pixels with y pointing down: row 0 is the top of the painting.
 * Wet pigment is stored as absorbance (red, green, blue) times amount, with the amount in alpha. Wet state is
 * water, paint thickness, oil fraction. Dry paint is `surface = paper × multiplier + added`.
 */

export const docVertex = `#version 300 es
uniform vec4 u_rect;
uniform vec2 u_size;
out vec2 v_pos;
out vec2 v_uv;
void main() {
  vec2 corner = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1));
  vec2 p = mix(u_rect.xy, u_rect.zw, corner);
  v_pos = p;
  v_uv = p / u_size;
  gl_Position = vec4(v_uv * 2.0 - 1.0, 0.0, 1.0);
}`;

export const screenVertex = `#version 300 es
uniform vec2 u_size;
out vec2 v_pos;
out vec2 v_uv;
void main() {
  vec2 corner = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1));
  v_uv = vec2(corner.x, 1.0 - corner.y);
  v_pos = v_uv * u_size;
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

const common = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
in vec2 v_pos;
in vec2 v_uv;
uniform vec2 u_size;
uniform sampler2D u_paper;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float hash11(float p) {
  p = fract(p * 0.1031);
  p *= p + 33.33;
  p *= p + p;
  return fract(p);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x), u.y);
}
float vnoise1(float x) {
  float i = floor(x);
  float f = fract(x);
  return mix(hash11(i), hash11(i + 1.0), f * f * (3.0 - 2.0 * f));
}
vec4 paperAt(vec2 pos) {
  return texture(u_paper, pos / 512.0);
}
`;

const segment = `
uniform vec2 u_p0;
uniform vec2 u_p1;
uniform vec2 u_r;
uniform vec2 u_a;
uniform float u_seed;

struct Seg {
  float c;
  float n;
  float r;
  float a;
  float len;
  vec2 dir;
};

// How long the texel stays under the moving round footprint, as a fraction of its diameter. Adding these up
// along a stroke gives the same paint for any spacing of input points.
Seg segment(vec2 p) {
  Seg s;
  vec2 d = u_p1 - u_p0;
  s.len = length(d);
  s.dir = s.len > 1e-4 ? d / s.len : vec2(1.0, 0.0);
  vec2 q = p - u_p0;
  float along = dot(q, s.dir);
  float across = dot(q, vec2(-s.dir.y, s.dir.x));
  float t = s.len > 1e-4 ? clamp(along / s.len, 0.0, 1.0) : 0.0;
  s.r = max(mix(u_r.x, u_r.y, t), 0.6);
  s.a = mix(u_a.x, u_a.y, t);
  if (s.len <= 1e-4) {
    s.n = length(q) / s.r;
    s.c = sqrt(max(0.0, 1.0 - s.n * s.n));
    return s;
  }
  s.n = across / s.r;
  float h2 = s.r * s.r - across * across;
  if (h2 <= 0.0) {
    s.c = 0.0;
    return s;
  }
  float h = sqrt(h2);
  float overlap = clamp(along + h, 0.0, s.len) - clamp(along - h, 0.0, s.len);
  s.c = overlap / (2.0 * s.r);
  return s;
}
`;

export const wetBrushFragment = `${common}${segment}
uniform sampler2D u_pig;
uniform sampler2D u_state;
uniform sampler2D u_load;
uniform vec3 u_k;
uniform int u_tool;
layout(location = 0) out vec4 o_pig;
layout(location = 1) out vec4 o_state;

void main() {
  ivec2 ip = ivec2(v_pos);
  vec4 pig = texelFetch(u_pig, ip, 0);
  vec4 st = texelFetch(u_state, ip, 0);
  Seg s = segment(v_pos);
  if (s.c <= 0.0) {
    o_pig = pig;
    o_state = st;
    return;
  }
  if (u_tool == 0) {
    // Oil: bristles leave streaks, push the wet paint ahead of them and lay down what the brush carries.
    float bn = vnoise1(s.n * 7.0 + u_seed * 17.0) * 0.5 + vnoise1(s.n * 19.0 + u_seed * 5.0) * 0.3 + vnoise1(s.n * 41.0 + u_seed) * 0.2;
    float bristle = smoothstep(0.25, 0.75, bn);
    float edge = 1.0 - smoothstep(0.72, 1.0, abs(s.n) + (vnoise1(s.n * 31.0 + u_seed * 3.0) - 0.5) * 0.12);
    float k = s.c * edge;
    vec2 back = v_pos - s.dir * s.len;
    vec4 pb = texture(u_pig, back / u_size);
    vec4 sb = texture(u_state, back / u_size);
    float push = (1.0 - pow(0.7, k)) * smoothstep(0.0, 0.2, sb.x) * step(1e-3, pb.a);
    pig = mix(pig, pb, push);
    st.y = mix(st.y, sb.y, push);
    st.z = mix(st.z, sb.z, push);
    vec4 load = texture(u_load, vec2(0.5));
    float add = k * (0.55 + 0.45 * bristle) * s.a * 1.6;
    float before = pig.a;
    pig += vec4(load.rgb, 1.0) * add;
    float limit = 2.6;
    if (pig.a > limit) pig *= limit / pig.a;
    st.z = clamp((st.z * before + add) / max(before + add, 1e-4), 0.0, 1.0);
    st.x = max(st.x, min(1.0, add * 40.0));
    st.y = min(st.y + k * s.a * (0.45 + 0.45 * bristle) * 0.6, 3.0);
  } else if (u_tool == 1) {
    // Watercolor: mostly water with a little pigment; the simulation spreads it.
    float soft = 1.0 - smoothstep(0.4, 1.0, abs(s.n));
    float k = s.c * soft;
    st.x = min(st.x + k * (0.8 + 0.5 * s.a), 1.25);
    float add = k * s.a * 0.85;
    float before = pig.a;
    pig += vec4(u_k, 1.0) * add;
    st.z = clamp(st.z * before / max(before + add, 1e-4), 0.0, 1.0);
    st.y *= 1.0 - 0.4 * min(k, 1.0);
  } else if (u_tool == 2) {
    // Palette knife: drags the paint from behind the blade along the stroke and flattens it.
    float k = s.c * (1.0 - smoothstep(0.82, 1.0, abs(s.n)));
    vec2 back = v_pos - s.dir * max(s.len, s.r * 0.35);
    vec4 pb = texture(u_pig, back / u_size);
    vec4 sb = texture(u_state, back / u_size);
    float f = (1.0 - pow(0.3, k)) * step(1e-3, pb.a + sb.x);
    pig = mix(pig, pb, f);
    st = mix(st, sb, f);
    st.y *= 1.0 - 0.3 * min(k, 1.0);
  } else {
    float k = s.c * (1.0 - smoothstep(0.6, 1.0, abs(s.n)));
    float f = 1.0 - pow(0.04, k * s.a);
    pig *= 1.0 - f;
    st.xy *= 1.0 - f;
  }
  o_pig = max(pig, vec4(0.0));
  o_state = max(st, vec4(0.0));
}`;

export const dryBrushFragment = `${common}${segment}
uniform sampler2D u_m;
uniform sampler2D u_b;
uniform vec3 u_color;
uniform int u_tool;
uniform float u_tilt;
layout(location = 0) out vec4 o_m;
layout(location = 1) out vec4 o_b;

void main() {
  ivec2 ip = ivec2(v_pos);
  vec4 m = texelFetch(u_m, ip, 0);
  vec4 b = texelFetch(u_b, ip, 0);
  Seg s = segment(v_pos);
  if (s.c <= 0.0) {
    o_m = m;
    o_b = b;
    return;
  }
  float tooth = paperAt(v_pos).r * 0.75 + clamp(m.a, 0.0, 1.0) * 0.25;
  if (u_tool == 0) {
    // Pastel catches the tops of the tooth; pressing harder fills the valleys.
    float rough = vnoise(v_pos * 0.22 + u_seed * 13.0);
    float edge = 1.0 - smoothstep(0.5 + 0.35 * rough, 1.0, abs(s.n));
    float threshold = 0.98 - s.a * 0.72 - u_tilt * 0.08;
    float grain = smoothstep(threshold - 0.1, threshold + 0.1, tooth + (vnoise(v_pos * 1.7) - 0.5) * 0.22);
    float al = (1.0 - pow(0.06, s.c * edge)) * grain;
    m.rgb *= 1.0 - al;
    b.rgb = b.rgb * (1.0 - al) + u_color * al;
  } else if (u_tool == 1) {
    // Pencil: a fine line that skips the valleys at light pressure and shades on its side.
    float edge = 1.0 - smoothstep(0.25, 1.0, abs(s.n));
    float threshold = 0.82 - s.a * 0.55;
    float grain = smoothstep(threshold - 0.25, threshold + 0.25, tooth + (hash12(v_pos) - 0.5) * 0.18);
    float al = (1.0 - pow(1.0 - 0.8 * s.a, s.c * edge)) * grain;
    m.rgb *= 1.0 - al;
    b.rgb = b.rgb * (1.0 - al) + u_color * al;
  } else if (u_tool == 2) {
    float k = s.c * (1.0 - smoothstep(0.82, 1.0, abs(s.n)));
    vec2 back = v_pos - s.dir * s.len;
    vec4 mb = texture(u_m, back / u_size);
    vec4 bb = texture(u_b, back / u_size);
    float f = 1.0 - pow(0.4, k);
    m = mix(m, mb, f);
    b = mix(b, bb, f);
    m.a *= 1.0 - 0.25 * min(k, 1.0);
  } else {
    float k = s.c * (1.0 - smoothstep(0.6, 1.0, abs(s.n)));
    float f = 1.0 - pow(0.03, k * s.a);
    m = mix(m, vec4(1.0, 1.0, 1.0, 0.0), f);
    b = mix(b, vec4(0.0), f);
  }
  o_m = m;
  o_b = b;
}`;

export const loadFragment = `${common}
uniform sampler2D u_load;
uniform sampler2D u_pig;
uniform sampler2D u_state;
uniform vec2 u_center;
uniform float u_radius;
uniform vec3 u_k;
uniform float u_reset;
uniform float u_pickup;
uniform float u_refill;
out vec4 o_load;

void main() {
  vec4 load = texture(u_load, vec2(0.5));
  if (u_reset > 0.5) {
    o_load = vec4(u_k, 1.0);
    return;
  }
  vec4 acc = vec4(0.0);
  for (int i = 0; i < 12; i++) {
    float angle = float(i) * 2.399963;
    float radius = u_radius * 0.7 * sqrt((float(i) + 0.5) / 12.0);
    vec2 p = u_center + vec2(cos(angle), sin(angle)) * radius;
    vec4 pg = texture(u_pig, p / u_size);
    vec4 st = texture(u_state, p / u_size);
    float weight = smoothstep(0.02, 0.25, st.x) * min(pg.a, 1.0);
    if (pg.a > 1e-3) acc += vec4(pg.rgb / pg.a, 1.0) * weight;
  }
  vec3 k = load.rgb;
  if (acc.a > 1e-4) k = mix(k, acc.rgb / acc.a, u_pickup * acc.a / 12.0);
  k = mix(k, u_k, u_refill);
  o_load = vec4(k, 1.0);
}`;

export const simulateFragment = `${common}
uniform sampler2D u_pig;
uniform sampler2D u_state;
uniform float u_evaporate;
uniform ivec2 u_max;
layout(location = 0) out vec4 o_pig;
layout(location = 1) out vec4 o_state;

float mobility(vec4 st) {
  return smoothstep(0.02, 0.45, st.x) * (1.0 - clamp(st.z, 0.0, 1.0));
}

void main() {
  ivec2 ip = ivec2(v_pos);
  vec4 pig = texelFetch(u_pig, ip, 0);
  vec4 st = texelFetch(u_state, ip, 0);
  if (st.x <= 1e-4) {
    // Dry: the commit pass has already moved any paint here into the dry layer.
    o_pig = vec4(0.0);
    o_state = vec4(0.0);
    float inflow = 0.0;
    for (int i = 0; i < 4; i++) {
      ivec2 q = clamp(ip + ivec2(i == 0 ? 1 : i == 1 ? -1 : 0, i == 2 ? 1 : i == 3 ? -1 : 0), ivec2(0), u_max);
      vec4 sn = texelFetch(u_state, q, 0);
      if (sn.x > 0.4) inflow += (sn.x - 0.4) * 0.3 * paperAt(v_pos).g * (1.0 - clamp(sn.z, 0.0, 1.0));
    }
    o_state.x = inflow;
    return;
  }
  float w = st.x;
  float mob = mobility(st);
  float dw = 0.0;
  vec4 dp = vec4(0.0);
  float dry = 0.0;
  float outflow = 0.0;
  for (int i = 0; i < 4; i++) {
    ivec2 dir = ivec2(i == 0 ? 1 : i == 1 ? -1 : 0, i == 2 ? 1 : i == 3 ? -1 : 0);
    ivec2 q = clamp(ip + dir, ivec2(0), u_max);
    vec4 pn = texelFetch(u_pig, q, 0);
    vec4 sn = texelFetch(u_state, q, 0);
    float wn = sn.x;
    float fluid = 1.0 - max(clamp(st.z, 0.0, 1.0), clamp(sn.z, 0.0, 1.0));
    if (wn > 1e-4) {
      dw += (wn - w) * 0.2 * fluid;
      float mn = mobility(sn);
      dp += 0.1 * (pn * mn - pig * mob);
      // Pigment rides the water toward the drier rim, where it stays and darkens the edge.
      dp += 0.9 * max(wn - w, 0.0) * pn * mn;
      outflow += 0.9 * max(w - wn, 0.0) * mob;
    } else {
      dry += 1.0;
      if (w > 0.4) dw -= (w - 0.4) * 0.3 * texture(u_paper, (vec2(q) + 0.5) / 512.0).g * fluid;
    }
    vec4 far = texelFetch(u_state, clamp(ip + dir * 3, ivec2(0), u_max), 0);
    if (far.x <= 1e-4) dry += 0.6;
  }
  dp -= pig * min(outflow, 0.5);
  float edge = dry / 6.4;
  float rate = u_evaporate * mix(1.0, 0.12, clamp(st.z, 0.0, 1.0)) * (1.0 + 2.5 * edge);
  st.x = max(w + dw - rate, 0.0);
  o_pig = max(pig + dp, vec4(0.0));
  o_state = st;
}`;

export const commitFragment = `${common}
uniform sampler2D u_m;
uniform sampler2D u_b;
uniform sampler2D u_pig;
uniform sampler2D u_state;
uniform float u_force;
layout(location = 0) out vec4 o_m;
layout(location = 1) out vec4 o_b;

void main() {
  ivec2 ip = ivec2(v_pos);
  vec4 m = texelFetch(u_m, ip, 0);
  vec4 b = texelFetch(u_b, ip, 0);
  vec4 pig = texelFetch(u_pig, ip, 0);
  vec4 st = texelFetch(u_state, ip, 0);
  bool content = pig.a > 1e-4 || st.y > 1e-4;
  if (!content || (st.x > 1e-4 && u_force < 0.5)) {
    o_m = m;
    o_b = b;
    return;
  }
  float tooth = paperAt(v_pos).r;
  float o = clamp(st.z, 0.0, 1.0);
  // Granulation: pigment settles into the valleys of the paper as it dries.
  float gran = 1.0 + (0.5 - tooth) * 1.3 * (1.0 - o) + (vnoise(v_pos * 0.3) - 0.5) * 0.3 * (1.0 - o);
  vec3 glaze = exp(-pig.rgb * max(gran, 0.15) * (1.0 - o));
  float cover = (1.0 - exp(-2.5 * pig.a)) * o;
  vec3 body = exp(-pig.rgb / max(pig.a, 1e-4));
  m.rgb = m.rgb * glaze * (1.0 - cover);
  b.rgb = b.rgb * glaze * (1.0 - cover) + cover * body;
  m.a = min(m.a * (1.0 - cover * 0.5) + st.y * 0.75, 3.0);
  o_m = m;
  o_b = b;
}`;

export const displayFragment = `${common}
uniform sampler2D u_m;
uniform sampler2D u_b;
uniform sampler2D u_pig;
uniform sampler2D u_state;
uniform sampler2D u_line;
uniform vec3 u_paperColor;
uniform float u_relief;
uniform float u_hasLine;
out vec4 o_color;

float heightAt(vec2 uv) {
  return texture(u_m, uv).a + texture(u_state, uv).y;
}

void main() {
  vec2 pos = v_pos;
  vec2 uv = v_uv;
  vec3 light = normalize(vec3(-0.55, -0.65, 0.75));
  vec4 pp = paperAt(pos);
  float hl = paperAt(pos - vec2(1.0, 0.0)).r;
  float hr = paperAt(pos + vec2(1.0, 0.0)).r;
  float hu = paperAt(pos - vec2(0.0, 1.0)).r;
  float hd = paperAt(pos + vec2(0.0, 1.0)).r;
  vec3 np = normalize(vec3((hl - hr) * u_relief, (hu - hd) * u_relief, 1.0));
  float tooth = clamp(dot(np, light) / light.z, 0.55, 1.35);
  vec3 paper = u_paperColor * mix(1.0, tooth, 0.32) * (0.975 + 0.04 * pp.b);

  vec4 m = texture(u_m, uv);
  vec4 b = texture(u_b, uv);
  vec4 pig = texture(u_pig, uv);
  vec4 st = texture(u_state, uv);
  vec3 surface = paper * m.rgb + b.rgb;

  vec2 e = 1.0 / u_size;
  float dx = heightAt(uv - vec2(e.x, 0.0)) - heightAt(uv + vec2(e.x, 0.0));
  float dy = heightAt(uv - vec2(0.0, e.y)) - heightAt(uv + vec2(0.0, e.y));
  vec3 nh = normalize(vec3(dx * 0.9, dy * 0.9, 1.0));
  float relief = dot(nh, light) / light.z;

  float o = clamp(st.z, 0.0, 1.0);
  vec3 water = surface * exp(-pig.rgb * 1.12) * (1.0 - 0.07 * clamp(st.x, 0.0, 1.0) * (1.0 - o));
  float cover = 1.0 - exp(-2.5 * pig.a);
  vec3 body = exp(-pig.rgb / max(pig.a, 1e-4));
  vec3 color = mix(water, mix(surface, body, cover), o);
  color *= mix(1.0, relief, 0.45) * mix(1.0, tooth, 0.1);
  vec3 h = normalize(light + vec3(0.0, 0.0, 1.0));
  float gloss = pow(max(dot(nh, h), 0.0), 40.0);
  color += gloss * 0.28 * smoothstep(0.0, 0.3, st.x) * o * smoothstep(0.02, 0.2, length(vec2(dx, dy)));
  if (u_hasLine > 0.5) color *= 1.0 - 0.9 * texture(u_line, uv).a;
  o_color = vec4(clamp(color, 0.0, 1.0), 1.0);
}`;

export const packFragment = `${common}
uniform sampler2D u_m;
uniform sampler2D u_b;
uniform sampler2D u_pig;
uniform sampler2D u_state;
layout(location = 0) out vec4 o_0;
layout(location = 1) out vec4 o_1;
layout(location = 2) out vec4 o_2;
layout(location = 3) out vec4 o_3;

void main() {
  ivec2 ip = ivec2(v_pos);
  vec4 m = texelFetch(u_m, ip, 0);
  vec4 b = texelFetch(u_b, ip, 0);
  vec4 pig = texelFetch(u_pig, ip, 0);
  vec4 st = texelFetch(u_state, ip, 0);
  o_0 = vec4(m.rgb, m.a / 3.0);
  o_1 = vec4(b.rgb, 1.0);
  o_2 = vec4(pig.rgb / 8.0, pig.a / 3.0);
  o_3 = vec4(st.x / 1.25, st.y / 3.0, st.z, 1.0);
}`;

export const unpackFragment = `${common}
uniform sampler2D u_0;
uniform sampler2D u_1;
uniform int u_part;
layout(location = 0) out vec4 o_0;
layout(location = 1) out vec4 o_1;

void main() {
  ivec2 ip = ivec2(v_pos);
  vec4 a = texelFetch(u_0, ip, 0);
  vec4 c = texelFetch(u_1, ip, 0);
  if (u_part == 0) {
    o_0 = vec4(a.rgb, a.a * 3.0);
    o_1 = vec4(c.rgb, 0.0);
  } else {
    o_0 = vec4(a.rgb * 8.0, a.a * 3.0);
    o_1 = vec4(c.x * 1.25, c.y * 3.0, c.z, 0.0);
  }
}`;

export const photoFragment = `${common}
uniform sampler2D u_photo;
layout(location = 0) out vec4 o_m;
layout(location = 1) out vec4 o_b;

void main() {
  vec3 photo = texelFetch(u_photo, ivec2(v_pos), 0).rgb;
  o_m = vec4(vec3(0.08), 0.0);
  o_b = vec4(photo * 0.92, 0.0);
}`;
