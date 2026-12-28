import { WATER_PLANE } from './WaterWake';
import { MAX_WAVES } from './WaterWaves';

const createVertex = (declare = '', pass = '') => `
in vec2 aPosition;
out vec2 vPlace;
${declare}
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;

void main(void) {
  mat3 toScreen = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((toScreen * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
  vPlace = aPosition;
  ${pass}
}
`;

export const WATER_VERTEX = createVertex(
  'in float aDeep; out float vDeep;',
  'vDeep = aDeep;',
);

export const SHORE_VERTEX = createVertex(
  'in vec2 aSky; out vec2 vSky;',
  'vSky = aSky;',
);

const LIGHT = `
uniform sampler2D uPicture;
uniform sampler2D uOldPicture;
uniform float uOldShare;

uniform vec4 uLand;    // light over the shore; a: how grey everything is
uniform vec4 uZenith;  // light of the sky overhead; a: how overcast it is
uniform vec4 uHorizon; // light of the sky at the shore; a: where the sky ends
uniform vec3 uOldLand;
uniform vec3 uOldZenith;
uniform vec3 uOldHorizon;
uniform vec4 uGlow;    // the low sun; a: its place
uniform vec4 uHaze;    // veil over the far shore; a: its thickness
uniform vec2 uPlace;   // where the water begins; 1 at night
uniform vec2 uShadow;  // how deep the shadows of the clouds are, their way

const vec3 EYE = vec3(0.299, 0.587, 0.114);
const vec3 STAR = vec3(0.005, 0.007, 0.0); // sizes of the biggest ones

// How much of a lamp the last taken place of the picture is.
float lamp = 0.0;

// up: 0 at the shore, 1 at the edge of the picture. Dark things are the
// shore itself and its reflection, bright ones are the sky.
vec3 getPicture(vec2 uv, float up, float sky) {
  vec3 color = texture(uPicture, uv).rgb;
  float isSky = sky * smoothstep(0.14, 0.42, dot(color, EYE));
  // The lamps of a town shine in any weather.
  float warm = color.r - color.b;
  lamp = uPlace.y * max(smoothstep(0.1, 0.35, warm),
    smoothstep(-0.02, 0.12, warm) * smoothstep(0.2, 0.45, dot(color, EYE)));
  // Thick clouds need it only at the trees, where they are not drawn.
  if (uPlace.y > 0.0 && uZenith.a > 0.0 && (uZenith.a < 0.75 || sky < 0.99)) {
    // Thin clouds are lit by the moon, but they hide the stars: small spots
    // that are brighter than all that is on both sides of them.
    vec3 aside = max(
      texture(uPicture, uv - STAR.xz).rgb, texture(uPicture, uv + STAR.xz).rgb);
    vec3 over = max(
      texture(uPicture, uv - STAR.zy).rgb, texture(uPicture, uv + STAR.zy).rgb);
    color = mix(color, min(color, min(aside, over)),
      smoothstep(0.0, 0.2, sky) * smoothstep(0.14, 0.3, dot(color, EYE)) *
      (1.0 - lamp) * smoothstep(0.0, 0.3, uZenith.a));
  }
  vec3 lit = color * mix(uLand.rgb, mix(uHorizon.rgb, uZenith.rgb, up), isSky);
  // Shadows of clouds glide over the shore, and over the shore in the water.
  float shadow = sin(uv.x * 5.3 - uShadow.y) + 0.7 * sin(uv.x * 11.7 - uShadow.y * 1.7) +
    0.4 * sin(uv.x * 23.0 - uShadow.y * 0.6);
  lit *= 1.0 - uShadow.x * smoothstep(-0.5, 1.2, shadow) * (1.0 - isSky);
  lit = mix(lit, vec3(dot(lit, EYE)), uLand.a);
  color = mix(lit, color, lamp);
  if (uOldShare > 0.0) {
    vec3 old = texture(uOldPicture, uv).rgb;
    isSky = sky * smoothstep(0.14, 0.42, dot(old, EYE));
    old *= mix(uOldLand, mix(uOldHorizon, uOldZenith, up), isSky);
    color = mix(color, old, uOldShare);
  }
  return color;
}

vec3 getGlow(float x, float away) {
  float aside = (x - uGlow.a) * 2.1;
  return uGlow.rgb * exp(-abs(away) * 6.0) *
    (0.3 + 0.7 * exp(-aside * aside));
}
`;

export const SHORE_FRAGMENT = `
in vec2 vPlace;
in vec2 vSky;
out vec4 finalColor;
${LIGHT}
uniform sampler2D uRipples;
uniform vec4 uClouds; // where the wind has them, way of their billows, freedom
uniform vec2 uOvercast; // way of the low clouds
uniform vec2 uBeams;    // how bright the morning beams are, time
uniform vec2 uRainbow;  // how bright it is, how much wider than high the screen is

void main(void) {
  float height = uHorizon.a - vPlace.y;
  float up = smoothstep(0.0, uHorizon.a, height);

  vec2 place = vPlace;
  float freedom = vSky.x * uClouds.w;
  if (freedom > 0.0) {
    // The clouds sway in the wind and billow, each in its own way.
    float billow = texture(
      uRipples, vPlace * vec2(0.5, 0.7) + uClouds.yz, 4.0).a - 0.5;
    place += vec2(uClouds.x + billow * 0.07, billow * 0.016) *
      freedom * (0.35 + 0.65 * up);
    place.x = 1.0 - abs(1.0 - abs(place.x));
  }
  vec3 color = getPicture(place, up, vSky.y);

  float bright = dot(color, EYE);
  if (uZenith.a > 0.0) {
    vec2 above = vec2(
      (vPlace.x - 0.5) / (up + 0.35), 0.5 / (up + 0.25));
    float cloud = texture(uRipples, above * 0.35 + uOvercast).a;
    vec3 grey = uHaze.rgb * (0.62 + 0.76 * cloud);
    // By day trees are darker than the sky between them.
    float isSky = vSky.y * max(uPlace.y, smoothstep(0.1, 0.35, bright)) *
      (1.0 - lamp);
    // At night the stars would shine through.
    color = mix(color, grey, min(uZenith.a * (1.0 + 0.24 * uPlace.y), 1.0) * isSky);
  }

  if (uRainbow.x > 0.0) {
    // From the inner violet to the outer red.
    float across = (length(vec2(
      (vPlace.x - 0.68) * uRainbow.y, vPlace.y - uPlace.x - 0.12)) - 0.6) / 0.05;
    vec3 hues = 1.0 - smoothstep(
      0.0, 0.42, abs(across - vec3(0.8, 0.5, 0.2)));
    // It is brightest at its foot and melts on the way up.
    color += hues * uRainbow.x * vSky.y * smoothstep(0.1, 0.4, bright) *
      (1.0 - 0.65 * up);
  }

  vec3 glow = getGlow(vPlace.x, height) * smoothstep(0.1, 0.5, bright);
  color = 1.0 - (1.0 - color) * (1.0 - glow);

  float away = abs(vPlace.y - uPlace.x);
  color = mix(color, uHaze.rgb, uHaze.a * exp(-away * 4.0));

  if (uBeams.x > 0.0) {
    // The early sun comes through the crowns and is seen in the mist.
    float turn = (vPlace.x - uGlow.a + 0.42) / (vPlace.y + 0.22);
    float beam = texture(uRipples, vec2(turn * 0.2, uBeams.y * 0.0035)).a +
      0.35 * texture(uRipples, vec2(turn * 0.71, 0.4 + uBeams.y * 0.006)).a;
    float inWood = smoothstep(-0.02, 0.1, -height) *
      smoothstep(0.0, 0.12, uPlace.x - vPlace.y);
    color += vec3(1.0, 0.86, 0.6) * smoothstep(0.7, 1.02, beam) * inWood *
      uBeams.x;
  }
  finalColor = vec4(color, 1.0);
}
`;

export const WATER_FRAGMENT = `
in vec2 vPlace;
in float vDeep; // 0 at the shore, 1 where the water is free
out vec4 finalColor;
${LIGHT}
uniform sampler2D uRipples;
uniform sampler2D uMirror;

uniform vec4 uWater;   // top, height, width of the water, scale of the screen
uniform vec4 uMotion;  // height of the waves, how many of them, sparkles, mirror
uniform vec4 uDrift;   // ways of the big waves and of the small ones
uniform vec2 uGust;    // way of the breaths of wind
uniform vec3 uShine;   // colour of the light on the water
uniform float uSeaGlow; // the sea shines where it is touched, 0–1
uniform float uFoam;    // white crests of a windy sea, 0–1
uniform vec4 uWaves[${MAX_WAVES}];     // place, age, power
uniform vec4 uWaveKinds[${MAX_WAVES}]; // size, turn, reach

const float TAU = 6.2831853;
// How deep the rings are; how far they run does not depend on it.
const float RING_DEPTH = 0.55;

// The rings around one splash: their slope, and how far they move what the
// water mirrors, px. On deep water long waves run faster than short ones, so
// the train stretches on its way: a wide ring leads, finer and finer ones
// follow it, and in the middle the water is calm again.
vec4 rings(vec2 spot, vec4 splash, vec4 kind) {
  float mid = clamp(
    ((spot.y + splash.y) * 0.5 - uWater.x) / uWater.y, 0.0, 1.0);
  vec2 size = uWater.w * kind.x * (0.58 + 0.42 * mid) *
    vec2(1.0, 0.32 + 0.15 * mid);
  vec2 way = (spot - splash.xy) / size;
  float away = length(way);
  float time = splash.z * inversesqrt(kind.x);
  if (away > time * 56.0 + 8.0 || away < time * 18.0) return vec4(0.0);

  float dist = max(away - 3.0, 0.5);
  float phase = 600.0 * time * time / dist;
  float k = phase / dist;
  float train = smoothstep(0.20, 0.34, k) * (1.0 - smoothstep(0.50, 1.20, k));

  // Rings finer than the pixels are left out.
  vec2 dir = way / max(away, 0.001);
  float wide = TAU / k * mix(size.x, size.y, abs(dir.y));
  float seen = smoothstep(1.2, 3.0, wide);
  // Nothing falls into the water evenly on all sides.
  float even = 0.78 + 0.22 * sin(dot(dir, vec2(2.3, 3.4)) + kind.y);

  vec2 slope = dir * sin(phase) * train * seen * even * splash.w * RING_DEPTH /
    (1.0 + away * 0.008);
  // A tilted water mirrors another height of the shore, but the same place. A
  // short wave moves it less than its own length, or the picture falls apart.
  return vec4(slope, slope * vec2(0.3, 1.0) * min(wide, 15.0 * uWater.w));
}

#ifdef HAS_WAKE
uniform highp sampler2D uWake; // heights of the waves behind a boat
${WATER_PLANE}

// Their slope along x and y, and how far it moves what is mirrored.
vec4 getWake(vec2 spot) {
  vec2 at = vec2(spot.x / uWater.z, (spot.y - uWater.x) / uWater.y);
  vec2 cell = 1.0 / WAKE_GRID;
  vec2 plane = getPlane(clamp(at.y, 0.0, 1.0));
  // In the units of the wake: a thousand of them is the width of the view.
  vec2 units = 2.0 * cell * uWater.zy * 1000.0 / uWater.z / plane;
  vec2 slope = vec2(
    texture(uWake, at + vec2(cell.x, 0.0)).x -
      texture(uWake, at - vec2(cell.x, 0.0)).x,
    texture(uWake, at + vec2(0.0, cell.y)).x -
      texture(uWake, at - vec2(0.0, cell.y)).x) / units;
  slope /= 1.0 + 0.6 * length(slope);
  slope *= mix(0.5, 1.0, clamp(at.y * 1.6, 0.0, 1.0));
  return vec4(slope, slope * vec2(0.3, 1.0) * uWater.z * 0.007 * plane.x);
}
#endif

void main(void) {
  vec2 screen = vec2(uWater.z, uWater.x + uWater.y);
  vec2 pos = vPlace * screen;

  // 0 at the horizon, 1 at the shore; then the place on the water as it is
  // seen from above. The eye is low over it, so all the waves lie flat.
  float near = clamp((pos.y - uWater.x) / uWater.y, 0.0, 1.0);
  float dist = 1.0 / (near + 0.22);
  vec2 place = vec2(
    (pos.x - uWater.z * 0.5) / uWater.y * dist * 0.67, dist * 3.0);

  vec4 big = texture(uRipples, place * 0.45 * uMotion.y + uDrift.xy, -0.5);
  vec4 small = texture(uRipples, vec2(
    place.x * 0.83 - place.y * 0.56, place.x * 0.56 + place.y * 0.83) *
    1.3 * uMotion.y + uDrift.zw, -0.5);
  // Breaths of wind: rippled patches wander over calmer water.
  float gust = texture(uRipples, place * vec2(0.09, 0.05) + uGust).a;
  gust = clamp(1.0 + (gust - 0.5) * 4.0, 0.3, 2.0);

  vec2 slope = ((big.xy - 0.5) * 2.2 + (small.xy - 0.5) * 1.8) * gust;
  vec2 bend = slope * vec2(0.5, 1.0) * uMotion.x * uWater.w * (0.12 + 0.88 * near);
  float shade = clamp(
    slope.y * 0.05 * uMotion.x * (0.4 + 0.6 * abs(slope.y)), -0.32, 0.4);

  // By the shore the water is still and lit like the shore, so there is no
  // edge between them; the waves lick at it here more, there less.
  float free = smoothstep(0.0, 1.0,
    vDeep * clamp(1.0 + slope.y * 0.35 + (big.a - 0.5) * 2.4, 0.4, 1.8));

  // The rings ride on the waves, so they are never drawn with compasses.
  vec2 spot = pos + bend * 0.8;
  vec4 ring = vec4(0.0);
  for (int i = 0; i < ${MAX_WAVES}; i++) {
    if (uWaves[i].w <= 0.0) break;
    vec2 away = abs(spot - uWaves[i].xy);
    float reach = uWaveKinds[i].z * uWater.w;
    if (away.x > reach || away.y > reach * 0.47) continue;
    ring += rings(spot, uWaves[i], uWaveKinds[i]);
  }
#ifdef HAS_WAKE
  ring += getWake(spot);
#endif
  ring *= free;
  bend = bend * free + ring.zw;
  shade *= free;

  // Past the edge of the picture the water mirrors itself: no smears there.
  vec2 uv = vPlace + bend / screen;
  uv.x = abs(uv.x);
  uv = 1.0 - abs(1.0 - uv);
  float top = uWater.x / screen.y;
  uv.y = top + abs(uv.y - top);

  // The sky in the water begins under the reflection of the shore.
  float depth = vPlace.y - (2.0 * top - uHorizon.a);
  vec3 color = getPicture(uv, smoothstep(0.0, uHorizon.a, depth) * 0.8, free);
  if (uMotion.w > 0.0) {
    vec4 seen = texture(uMirror, vec2(uv.x, (uv.y - top) / (1.0 - top)));
    color = color * (1.0 - seen.a) + seen.rgb;
  }
  if (uPlace.y * uZenith.a > 0.0) {
    // Under the clouds there are no stars to mirror, only lamps.
    float isLamp = max(lamp, smoothstep(0.1, 0.35, color.r - color.b));
    float most = 1.0 - uZenith.a * 1.09;
    float dim = min(1.0, most / max(dot(color, EYE), 0.01));
    vec3 dull = color * dim;
    vec3 grey = uHaze.rgb * dot(dull, EYE) / max(dot(uHaze.rgb, EYE), 0.01);
    color = mix(mix(dull, grey, uZenith.a), color, isLamp);
  }
  float haze = mix(exp(-(vPlace.y - top) * 4.0), exp(-near * 3.5), free);
  color = mix(color, uHaze.rgb, uHaze.a * haze);
  float bright = dot(color, EYE);

  float gate = smoothstep(0.08, 0.5, bright);
  float aside = (vPlace.x - uGlow.a) / (0.1 + near * 0.22);
  float path = exp(-aside * aside) * free;
  vec3 glow = getGlow(vPlace.x, depth) + uGlow.rgb * path * (0.35 + slope.y * 0.3);
  color = 1.0 - (1.0 - color) * (1.0 - max(glow, 0.0) * gate);

  // The far side of a ring mirrors the bright sky at the horizon, the near one
  // lets the eye into the depth.
  color *= 1.0 + shade * vec3(1.15, 1.0, 0.8) + ring.y * 0.75;

  // The sun plays where fine ripples cross on the back of a big wave, and only
  // where the water already mirrors something bright.
  float fine = (small.b - 0.5) * 6.4 + (big.b - 0.5) * 4.5 + slope.y;
  float low = clamp(uGlow.r * 3.0, 0.0, 1.0);
  float need = mix(4.6, mix(5.0, 1.2, path), low);
  float spark = smoothstep(need, need + 2.0, fine) * uMotion.z * free;
  // At night the lamps and the moonlit clouds keep their own colour.
  color = uPlace.y > 0.0
    ? color * (1.0 + 1.4 * spark * gate)
    : mix(color, uShine, spark * mix(gate, sqrt(gate), low));

  if (uFoam > 0.0) {
    // The wind breaks the steepest crests: each one is white for a moment.
    float crest = slope.y * 0.55 + (big.b - 0.5) * 1.6 + gust * 0.45;
    float lace = smoothstep(0.42, 0.7, small.b * 0.55 + small.a * 0.55);
    float foam = smoothstep(1.2, 1.95, crest) * lace * smoothstep(0.03, 0.3, near);
    vec3 white = vec3(0.92, 0.97, 1.0) * dot(uShine, EYE);
    color = mix(color, white, foam * uFoam * free);
  }

  // On dark water it is the near side that catches the sky above the trees.
  float dark = 1.0 - bright;
  float sky = max(-ring.y, 0.0) + abs(ring.x) * 0.3 + max(-slope.y, 0.0) * 0.04;
  color += uShine * sky * dark * dark * 1.1 * free;

  if (uSeaGlow > 0.0) {
    float grains = smoothstep(0.42, 0.72, small.b * 0.6 + small.a * 0.5);
    float touched = min(dot(ring.xy, ring.xy) * 5.0, 1.0) * (0.25 + 0.75 * grains);
    float crest = smoothstep(1.5, 2.6, fine) * near * 0.12;
    color += vec3(0.01, 0.27, 0.36) * (touched + crest) * uSeaGlow;
  }

  finalColor = vec4(color, 1.0);
}
`;
