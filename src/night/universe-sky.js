/** Quiet nebulae and two layers of stars, kept behind the sung words. */
export const universeSkyFragment = /* glsl */ `
  varying vec2 vUv;
  uniform float uOpacity, uTime, uAspect, uNight, uReturn, uTilt, uMobile;
  uniform vec3 uTint;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.0-2.0*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
               mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
  }
  float cloud(vec2 p) {
    return noise(p)*.57 + noise(p*2.08+13.7)*.28 + noise(p*4.17-5.3)*.15;
  }
  vec3 stars(vec2 uv, float cells, float threshold) {
    vec2 grid=uv*vec2(cells*uAspect,cells), cell=floor(grid);
    float seed=hash(cell+cells);
    vec2 offset=vec2(hash(cell+3.1),hash(cell+19.7))*.7+.15;
    vec2 d=fract(grid)-offset;
    float core=exp(-dot(d,d)*750.);
    if(uMobile>.5){
      // Integrate a tiny star over the pixel footprint instead of undersampling
      // a subpixel point. Preserve its energy as resolution/aspect changes.
      vec2 variance=vec2(1./1500.)+pow(fwidth(grid),vec2(2.))/12.;
      core=exp(-.5*dot(d*d,1./variance))*(1./1500.)/sqrt(variance.x*variance.y);
    }
    float halo=exp(-dot(d,d)*50.)*.06;
    float rays=exp(-abs(d.x)*220.)*exp(-abs(d.y)*24.)
              +exp(-abs(d.y)*220.)*exp(-abs(d.x)*24.);
    float twinkle=.75+.25*sin(uTime*.55+seed*60.);
    vec3 tint=mix(vec3(.15,.21,.32),vec3(.32,.22,.19),hash(cell+41.));
    return tint*(core+halo+rays*.1)*step(threshold,seed)*twinkle;
  }
  void main() {
    vec2 skyUv=vUv-vec2(0.,uTilt*.35);
    vec2 p=(skyUv-.5)*vec2(uAspect,1.);
    vec2 drift=vec2(sin(uTime*.02),cos(uTime*.017))*.012;
    vec2 q=p+drift;
    float cloudTexture=cloud(q*5.1);
    // An oblique mist ribbon with a dark centre for the calligraphy.
    float ribbonDistance=q.y+.20+sin(q.x*1.8)*.14;
    float ribbon=exp(-ribbonDistance*ribbonDistance*22.);
    float wisps=smoothstep(.24,.82,cloudTexture)*ribbon;
    float dust=smoothstep(.43,.66,cloud(q*9.3+4.))*ribbon;
    float blue=exp(-dot(q-vec2(.24,-.26),q-vec2(.24,-.26))*3.8);
    float rose=exp(-dot(q+vec2(.42,.20),q+vec2(.42,.20))*5.);
    vec3 c=vec3(.002,.004,.013);
    c+=vec3(.008,.018,.053)*blue*(.22+wisps);
    c+=vec3(.038,.009,.045)*rose*wisps;
    c+=vec3(.010,.018,.023)*dust*.36;
    c+=stars(skyUv,88.,.979)+stars(skyUv+vec2(.17,.23),31.,.989);
    if(uMobile>.5){
      // Stable screen-space dither breaks visible bands in the near-black sky.
      // It stays below one display step; it does not animate when paused.
      float grain=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
      c=max(vec3(0.),c+grain/2048.);
    }
    // Preserve the garden's existing night grade rather than adding HDR bloom.
    float horizon=mix(-.15,1.15,uReturn);
    float skyMask=smoothstep(horizon-.12,horizon+.12,vUv.y);
    gl_FragColor=vec4(mix(c,min(c/uTint,vec3(1.5)),uNight),uOpacity*skyMask);
  }
`
