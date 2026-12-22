// Real equirectangular surface maps remain attached to each rotating globe.
// Textures are uploaded in sRGB, so samples here are already linear.
export const planetVertex = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vLocal, vNormal, vView;
  void main() {
    vUv = uv;
    vLocal = position;
    vNormal = normalize(normalMatrix * normal);
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    vView = -view.xyz;
    gl_Position = projectionMatrix * view;
  }
`
const colorSpace = /* glsl */ `
  uniform vec3 uTint;
  uniform float uNight;
  vec3 spaceColor(vec3 target) {
    // Invert NightGrade's desaturation and moonlight tint together. Dividing
    // by tint alone turns neutral rocks pink after its luminance mixing.
    // Solve its small piecewise-linear system; cap energy before bloom.
    vec3 encoded = target / uTint;
    const vec3 weights = vec3(.2126, .7152, .0722);
    vec3 grey = .45 * uTint;
    for (int i = 0; i < 3; i++) {
      vec3 highlights = step(vec3(1.0), encoded);
      vec3 diagonal = .55 * uTint + .55 * highlights;
      vec3 rhs = target + .55 * highlights;
      float luma = dot(weights, rhs / diagonal) / (1.0 + dot(weights, grey / diagonal));
      encoded = max(vec3(0.0), (rhs - grey * luma) / diagonal);
    }
    return mix(target, min(encoded, vec3(1.65)), uNight);
  }
`
export const planetFragment = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vLocal, vNormal, vView;
  uniform mat3 normalMatrix;
  uniform sampler2D uMap, uCloudMap;
  uniform float uOpacity, uSurface, uTime;
  ${colorSpace}
  void main() {
    vec3 albedo = texture2D(uMap, vUv).rgb;
    vec3 n = normalize(vNormal);
    vec3 view = normalize(vView);
    vec3 light = normalize(vec3(-.75, .48, .55));
    float ndl = dot(n, light);
    float day = smoothstep(-.075, .14, ndl);
    float diffuse = pow(max(ndl, 0.0), .78);
    float shade = .035 + .965 * diffuse * day;
    float water = 0.0;
    if (uSurface < .5) {
      // The real Earth map supplies continents and oceans, without a tint.
      // Its blue-dominant ocean pixels alone receive a small water highlight.
      water = smoothstep(.012, .075, albedo.b - max(albedo.r, albedo.g));
      vec2 cloudUv = vec2(fract(vUv.x + uTime * .00025), vUv.y);
      float cloud = dot(texture2D(uCloudMap, cloudUv).rgb, vec3(.2126,.7152,.0722));
      float cloudShadow = dot(texture2D(uCloudMap,
        vec2(fract(cloudUv.x - .002), clamp(cloudUv.y + .001, 0.0, 1.0))).rgb,
        vec3(.2126,.7152,.0722));
      float cloudOpacity = smoothstep(.075, .80, cloud) * .93;
      albedo *= 1.0 - cloudShadow * .12 * (1.0 - cloudOpacity);
      albedo = mix(albedo, vec3(.81,.85,.90), cloudOpacity);
      water *= 1.0 - cloudOpacity;
    }
    // Moderate exposure leaves texture detail in the lit hemisphere and a
    // readable soft terminator. Mars, Saturn and Moon retain their map colours.
    vec3 lit = albedo * .48 * shade;
    lit += albedo * vec3(.006,.008,.012) * (1.0 - day);
    if (uSurface < .5) {
      vec3 halfVector = normalize(light + view);
      float reflection = pow(max(dot(n, halfVector), 0.0), 64.0);
      lit += vec3(.048,.053,.060) * reflection * water * day;
      float rim = pow(1.0 - clamp(dot(n, view), 0.0, 1.0), 4.5);
      lit += vec3(.003,.010,.021) * rim * max(ndl, 0.0);
    }
    gl_FragColor = vec4(spaceColor(lit), uOpacity);
  }
`
export const atmosphereFragment = /* glsl */ `
  varying vec3 vNormal, vView;
  uniform vec3 uColor;
  uniform float uOpacity;
  ${colorSpace}
  void main() {
    vec3 n = normalize(vNormal);
    float facing = clamp(dot(n, normalize(vView)), 0.0, 1.0);
    float rim = pow(1.0 - facing, 4.5);
    float sun = smoothstep(-.10, .75, dot(n, normalize(vec3(-.75,.48,.55))));
    float a = rim * (.012 + .12 * sun) * uOpacity;
    if (a < .001) discard;
    gl_FragColor = vec4(spaceColor(uColor * (.55 + sun * .45)), a);
  }
`
export const ringFragment = /* glsl */ `
  varying vec2 vUv;
  uniform vec3 uColor;
  uniform float uOpacity;
  ${colorSpace}
  void main() {
    vec2 p = (vUv - .5) * 2.0;
    float r = length(p), a = atan(p.y, p.x);
    float bands = .60 + .14 * sin(r * 170.0) + .11 * sin(r * 390.0) + .06 * sin(r * 910.0);
    float gap = smoothstep(.014, .024, abs(r - .865));
    gap *= smoothstep(.003, .009, abs(r - .947));
    float edge = smoothstep(.756, .774, r) * (1.0 - smoothstep(.987, 1.0, r));
    float grain = fract(sin(a * 873.2 + floor(r * 1400.0) * 72.7) * 43758.5);
    float sun = .56 + .44 * (.5 + .5 * cos(a - 2.25));
    vec3 c = uColor * (sun + bands * .16);
    float alpha = bands * gap * edge * (.86 + grain * .14) * uOpacity;
    if (alpha < .002) discard;
    gl_FragColor = vec4(spaceColor(c), alpha);
  }
`
export const flowerFragment = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormal, vView;
  uniform vec3 uColor, uSecond;
  uniform float uOpacity;
  ${colorSpace}
  void main() {
    vec3 n = normalize(vNormal);
    if (!gl_FrontFacing) n = -n;
    vec3 light = normalize(vec3(-.6,.8,1.0));
    float ndl = dot(n, light);
    float shade = .24 + .76 * smoothstep(-.20, .93, ndl);
    float vein = pow(abs(sin(vUv.x * 25.0 + vUv.y * 2.0)), 12.0) * .035;
    vec3 c = mix(uColor, uSecond, smoothstep(.1, .95, vUv.y));
    c *= shade * (1.0 - vein);
    c += uSecond * pow(max(-ndl, 0.0), 2.0) * .13;
    c += vec3(.024,.014,.020) * pow(1.0 - clamp(dot(n, normalize(vView)), 0.0, 1.0), 3.0);
    gl_FragColor = vec4(spaceColor(c), uOpacity);
  }
`

// The photo atlas contains the real rose head and its small leaves/stem. Its
// deep reds need a little signed colour correction before NightGrade's blue
// luminance mix; the composer uses a floating-point colour buffer. This keeps
// the final image red without adding emissive energy or bleaching its detail.
export const rosePhotoFragment = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D uMap;
  uniform vec4 uRect;
  uniform float uOpacity, uNight;
  uniform vec3 uTint;
  vec3 roseColor(vec3 target) {
    vec3 encoded = target / uTint;
    const vec3 weights = vec3(.2126, .7152, .0722);
    vec3 grey = .45 * uTint;
    for (int i = 0; i < 3; i++) {
      vec3 highlights = step(vec3(1.0), encoded);
      vec3 diagonal = .55 * uTint + .55 * highlights;
      vec3 rhs = target + .55 * highlights;
      float luma = dot(weights, rhs / diagonal) / (1.0 + dot(weights, grey / diagonal));
      encoded = max(vec3(-.12), (rhs - grey * luma) / diagonal);
    }
    return mix(target, min(encoded, vec3(1.45)), uNight);
  }
  void main() {
    vec4 photo = texture2D(uMap, uRect.xy + vUv * uRect.zw);
    float aa = max(fwidth(photo.a), .008);
    float mask = smoothstep(.08 - aa, .08 + aa, photo.a);
    float alpha = photo.a * mask * uOpacity;
    if (alpha < .002) discard;
    // The source photograph already contains the soft petal illumination.
    gl_FragColor = vec4(roseColor(photo.rgb * .46), alpha);
  }
`
