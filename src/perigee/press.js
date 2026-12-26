import { BLUE_NOISE } from "./grain.js";
import { range, rng, watch } from "./math.js";
import { board } from "./pen.js";

// ── the press ───────────────────────────────────────────────────────────────
// Everything on screen is printed in one ink.  A plain 2-D canvas (the "plate") carries
//   R  the figure, crisp   G  a drawn tone   B  lift: what stands out from the air behind it
// and the shaders print it as an aquatint: solid ink, and a stipple of blue noise for every tone.
export const Press = (() => {
  const VS = `#version 300 es
  void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.-1., 0., 1.); }`;

  const NOISE = `
  float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
  vec2 h22(vec2 p){ float n = h21(p); return vec2(n, h21(p+n+7.3)); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
    return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
  float fbm(vec2 p){ float a = .5, s = 0.; for(int i=0;i<5;i++){ s += a*vn(p); p = mat2(1.6,1.2,-1.2,1.6)*p + 3.1; a *= .5; } return s; }`;

  // Atmosphere, half resolution: sky, moon, sea, mist. Returns density of figure-coloured dots.
  const ENV = `#version 300 es
  precision highp float; out vec4 o;
  uniform vec2 uC; uniform float uS, uT, uPol; uniform vec4 uSky, uMoon, uMoonB, uSea, uSheet, uOrb;
  ${NOISE}
  float craters(vec2 p, float k){
    vec2 i = floor(p*k), f = fract(p*k); float s = 0.;
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g = vec2(x,y), r = h22(i+g); float R = .10 + .30*h21(i+g+3.7); R *= R*2.6;
      float d = length(g + r - f); float e = d/R;
      s += smoothstep(1.35,1.,e)*smoothstep(.72,1.,e)*.55 - smoothstep(1.,.5,e)*.30; }
    return s;
  }
  float moonLum(vec2 q, float phase){
    float r2 = dot(q,q); if(r2 >= 1.) return 0.;
    float z = sqrt(1.-r2); vec3 N = vec3(q, z); float a = phase*6.28318;
    float lit = smoothstep(-.06, .22, dot(N, vec3(sin(a), 0., -cos(a))));
    vec2 s = q/(0.62 + .38*z);
    float m = fbm(s*1.55 + vec2(4.1, 1.7)); float maria = smoothstep(.44, .60, m);
    float t = .97 - .40*maria*(1.-.35*fbm(s*6.)) + .55*craters(s, 5.) + .40*craters(s+9., 11.) - .16*(1.-z);
    float ray = pow(max(0., 1. - length(s - vec2(-.18,.62))*1.05), 2.) * vn(vec2(atan(s.y-.62, s.x+.18)*9., 1.)) ; t += ray*.35;
    return clamp(t, .12, 1.)*lit;
  }
  void main(){
    vec2 p = vec2(gl_FragCoord.x - uC.x, uC.y - gl_FragCoord.y)/uS;
    float hy = uSea.x; float up = clamp((p.y + 520.)/max(1., min(hy, 520.) + 520.), 0., 1.);
    float lum, vis = 1.; // vis: where stars may show
    vec2 fc = gl_FragCoord.xy; bool off = fc.x < uSheet.x || fc.y < uSheet.y || fc.x > uSheet.z || fc.y > uSheet.w;
    float cl = .45; if(off || uSky.z > 0.) cl = fbm(p*vec2(.0021,.0052) + vec2(uT*.006, 3.));
    vec2 mq = (p - uMoon.xy)/max(uMoon.z, 1.); float md = length(mq);
    float mA = uMoonB.x, mE = smoothstep(1., 1. - 1.6/(uMoon.z*uS), md);
    float halo = exp(-max(0., md-1.)*uMoon.z/ (60. + uMoon.z*.55));
    if(uPol > .5){
      lum = mix(uSky.x, uSky.y, up*up) + (cl-.45)*uSky.z;
      lum += halo*uMoonB.y*mA;
      float ml = moonLum(mq, uMoon.w);
      lum = mix(lum, ml + .015, mE*mA); vis *= 1. - mE*mA;
      vis *= 1. - smoothstep(.10,.3, lum);
    } else {
      float dk = mix(uSky.x, uSky.y, smoothstep(0.,1.,up)) + (cl-.45)*uSky.z;
      dk += uMoonB.y*exp(-pow(max(0., md-1.)*uMoon.z/(70.+uMoon.z*.8), 1.3))*mA; // dusk gathers round the day moon
      float ml = moonLum(mq, uMoon.w); dk = mix(dk, (1.-ml)*uMoonB.z, mE*mA);
      lum = 1. - max(dk, 0.); vis = 0.;
    }
    float s = p.y - hy;
    if(s > 0. && uSea.y > 0.){
      float v = log(1. + s*.045)*9.; float wd = 26. + s*1.05;
      float u = (p.x - uMoon.x)/wd*3.4;
      float n = .60*vn(vec2(u*1.1 + uT*.20, v*2.6 - uT*.55)) + .40*vn(vec2(u*2.7 - uT*.28 + 7., v*6.2 - uT*.30));
      float w = uMoon.z*.42 + 14. + s*uSea.w; float g = exp(-pow((p.x-uMoon.x)/w, 2.))*uSea.z*mA;
      float edge = smoothstep(0., 5., s);
      if(uPol > .5){
        float base = uSea.y*(.25 + 1.1*smoothstep(.50,.80,n));
        float gl = smoothstep(.66 - .34*g, .82 - .16*g, n)*g*1.35;
        lum = mix(lum, base + gl + g*.10, edge); vis = 0.;
      } else {
        // engraved water: long thin strokes that open up toward us
        float ln = vn(vec2(p.x*.0065*(1.+60./(s+22.)) + uT*.05, v*1.7 - uT*.16));
        float st = abs(fract(v*2.2 + ln*1.5 - uT*.05)-.5)*2.; float br = vn(vec2(p.x*.011*(1.+80./(s+20.)) - uT*.09, floor(v*2.2 + ln*1.5 - uT*.05)*7.3));
        float stroke = smoothstep(.30, .92, st)*smoothstep(.18,.66,br);
        float base = uSea.y*(.34 + 1.25*stroke)*(1. - .30*smoothstep(0., 330., s));
        base *= 1. - g*.85;
        lum = mix(lum, 1.-base, edge);
      }
    }
    float d = uPol > .5 ? lum : 1.-lum;
    // beyond the picture there is only night, and the moon in its ring
    if(off){ d = max(0., cl-.44)*.13; vis = 1.; }
    if(uOrb.z > 0. && (off || uPol > .5)){ vec2 oq = vec2(fc.x-uOrb.x, uOrb.y-fc.y)/uOrb.z; float od = length(oq), oE = smoothstep(1., 1.-1.6/uOrb.z, od);
      d += exp(-max(0., od-1.)*1.5)*(.05 + .26*sin(3.14159*uOrb.w)); d = mix(d, max(moonLum(oq, uOrb.w), .125)+.01, oE); vis *= 1.-oE; vis *= 1.-smoothstep(.12,.3,d); }
    o = vec4(clamp(d,0.,1.), vis, 0., 1.);
  }`;

  const BLUR = `#version 300 es
  precision highp float; out vec4 o; uniform sampler2D uT; uniform vec2 uD, uRes;
  void main(){ vec2 uv = gl_FragCoord.xy/uRes; vec4 s = vec4(0.); float w = 0.;
    for(int i=-6;i<=6;i++){ float f = float(i)/6.; float g = exp(-f*f*2.8); s += texture(uT, uv + uD*float(i))*g; w += g; } o = s/w; }`;
  // a quarter of the size: every point is the mean of 4 × 4
  const SMALL = `#version 300 es
  precision highp float; out vec4 o; uniform sampler2D uT; uniform vec2 uD, uRes;
  void main(){ vec2 uv = gl_FragCoord.xy/uRes; o = .25*(texture(uT, uv + uD) + texture(uT, uv - uD) + texture(uT, uv + uD*vec2(1.,-1.)) + texture(uT, uv + uD*vec2(-1.,1.))); }`;

  const PRINT = `#version 300 es
  precision highp float; out vec4 o;
  uniform sampler2D uPlate, uNear, uFar, uEnv, uMask, uMaskB, uGrain;
  uniform vec2 uRes, uLight; uniform float uDpr, uTime, uPol, uReveal, uDust, uStars, uCalm, uFlood;
  uniform vec4 uSheet; uniform vec3 uWave; uniform vec4 uRip[5]; uniform vec4 uBoxM;
  const vec3 INK = vec3(.042, .043, .047), PAPER = vec3(.925, .925, .915);
  ${NOISE}
  float cell(){ return uDpr >= 1.75 ? 1.5 : 1.; } // whole or half pixels only: anything else beats against the screen
  /** the grain. On fine screens it is stretched, so its dots blend and faint tones stay clean. A curve does the same on others. */
  float bn(vec2 p){ float n = texture(uGrain, p/128.).r, u = 2.*n - 1.; return uDpr >= 1.75 ? n : .5 + .18*(u + u*u*u); }
  float dots(float d, float n){ return smoothstep(n-.07, n+.07, d*1.07-.035); }
  // star field in css pixels; returns brightness
  float stars(vec2 p){ float s = 0.; for(int k=0;k<3;k++){ float c = 34. + 38.*float(k); vec2 q = p/c + float(k)*17.3, i = floor(q), f = fract(q); float m = h21(i+91.7);
      if(m > .60){ vec2 r = h22(i), d = (f - (.12 + .76*r))*c; float R = .42 + 1.05*pow((m-.60)/.40, 7.)*(1.+float(k)*.28); float tw = .72 + .28*sin(uTime*(.5+m*1.7) + m*90.); s = max(s, smoothstep(R+.55, R-.35, length(d))*tw*(.35 + .65*(m-.6)/.4)); } } return s; }
  /** how far inside the picture, in css pixels: a glass plate, cut straight */
  float inside(vec2 px){ vec2 d = abs(px - .5*(uSheet.xy + uSheet.zw)) - .5*(uSheet.zw - uSheet.xy) + 3.*uDpr; return 3. - (length(max(d, 0.)) + min(max(d.x, d.y), 0.))/uDpr; }
  void main(){
    vec2 px = gl_FragCoord.xy; vec2 css = px/uDpr; float sd = inside(px), inS = smoothstep(-.5, .5, sd), pol = inS > .5 ? uPol : 1.;
    vec2 gp = px/cell(); float n1 = bn(gp), n2 = bn(gp + vec2(61.,17.));
    // the print behaves like water: rings travel through it
    vec2 dis = vec2(0.); float ringTone = 0., inW = 0.;
    if(uRip[0].w > 0.) for(int i=0;i<5;i++){ vec4 r = uRip[i]; if(r.w <= 0.) break; vec2 v = px - r.xy; float d = length(v)/uDpr, R = r.z*330., a = r.w*exp(-r.z*2.3), g = exp(-pow((d-R)/34., 2.)); dis += v/max(1.,d*uDpr)*sin((d-R)/11.)*g*a*5.2*uDpr; ringTone += g*a*.16*(.5+.5*cos((d-R)/11.)); }
    if(uWave.z > 0.){ // the night runs over it
      float wd = distance(px, uWave.xy) + (vn(css*.018 + uTime*.35)-.5)*70.*uDpr + (vn(css*.09)-.5)*16.*uDpr;
      inW = smoothstep(-1.2*uDpr, 1.2*uDpr, uWave.z - wd);
      dis += normalize(px-uWave.xy+.01)*exp(-pow((wd-uWave.z)/(46.*uDpr), 2.))*16.*uDpr;
    }
    // hand-cut edge
    float fl = floor(uTime*5.)*uCalm; vec2 ew = (vec2(vn(css*.17 + fl*3.1), vn(css*.17 + 40. - fl*2.3))-.5)*1.25*uDpr;
    vec2 q = px + dis + ew;
    vec2 uv = q/uRes; vec4 T = texture(uPlate, uv)*step(0., sd*inside(q)); // nothing swims across the edge
    float gr = fwidth(T.r), edge = smoothstep(.03,.16,gr);
    float aa = .5*clamp(gr,.02,.5)+.04;
    float ink = mix(smoothstep(n1*.92, n1*.92+.10, T.r), smoothstep(.5-aa,.5+aa,T.r), edge);
    float farB = texture(uFar, uv).r, fig = ink;
    if(T.r >= .35){ // moonlight on the edges of things
      vec2 ld = uLight - px; ld = ld/max(1.,length(ld))*(pol>.5?-1.:1.);
      float inner = textureLod(uNear, (q + ld*11.*uDpr)/uRes, 0.).r;
      float rim = smoothstep(.96,.20,inner)*.62*(1.-smoothstep(.9,.98,T.b)); // what shines by itself has no dark side
      rim *= smoothstep(.3,.9, textureLod(uPlate, (q + ld*2.6*uDpr)/uRes, 0.).r)*step(.5, inS); // keep a line of solid ink at the very edge
      fig *= 1.-dots(rim, n2);
    }
    // the raised paper throws a stippled shadow (at night: a glow)
    vec2 so = pol>.5 ? vec2(0.) : vec2(5.,-9.)*uDpr; float sh = texture(uNear, (q + so*-1.)/uRes).b;
    float inB = smoothstep(.10,.22,T.b);
    vec4 E = texture(uEnv, (px+dis*1.6)/uRes);
    float tone = E.r;
    float bev = 1.-smoothstep(0., 30., sd); // light caught in the edge of the glass, and what it gives off
    if(inS <= .5) tone += (uPol<.5 ? .16 : .05)*exp(min(0., sd)/20.);
    else if(pol<.5) tone += .12*bev*bev + .025*vn(css*.02);
    else tone += .95*smoothstep(1.5, .5, abs(sd-.9)) + .30*exp(-sd/4.) + .08*bev*bev;
    tone += (pol>.5 ? .34 : .50)*pow(sh,1.15)*1.0 + farB*(pol>.5?.10:.055) + ringTone;
    tone = mix(tone, 0., inB*(1.-step(.5,T.r))*.92) + T.g; // a raised thing is clean paper, but keeps its own shading
    float st = pol>.5 ? E.g*mix(1., uStars, inS) : 0.; if(st > 0.) st *= stars(css + dis/uDpr);
    float D = max(max(fig, dots(tone, n1)*(1.-ink)), st*(1.-ink)*(1.-inB));
    vec3 figc = pol<.5 ? INK : PAPER, grd = pol<.5 ? PAPER : INK;
    vec2 vg = px/uRes-.5; float vig = dot(vg,vg);
    vec3 c = mix(grd, figc, D);
    // the night behind the picture, and the answer in it
    if(inS > 0. && (uReveal < 1. || inW > 0.)){
      float body = 0., answer = 0., Lb = 0.;
      if(uDust < 1.){
        float L = smoothstep(.42,.58, textureLod(uMask, uv, 0.).r); Lb = textureLod(uMaskB, uv, 0.).r;
        vec2 bm = (px - uBoxM.xy)/max(uBoxM.zw, vec2(1.)); // 0..1 across the answer
        float dl = .52*bm.x + .22*(1.-bm.y) + .24*vn(css*.03); body = uDust <= 0. ? L : L*(1.-smoothstep(dl-.02, dl+.05, uDust*1.12 + (n2-.5)*.10));
        vec2 lo = vec2(7.,-9.)*uDpr; float li = smoothstep(.98,.25, textureLod(uMaskB, (q + lo)/uRes, 0.).r)*smoothstep(.3,.9, textureLod(uMask, (q + lo*.22)/uRes, 0.).r);
        answer = body*(1.-dots(li*.46, n2));
      }
      float nt = Lb*.30*(1.-smoothstep(0.,.6,uDust)) + .022;
      vec3 night = mix(INK, PAPER, max(max(answer, dots(nt, n1)*(1.-body)), stars(css)*.8*(1.-smoothstep(.0,.4,Lb*(1.-uDust)))));
      // scenes condense out of the night, grain by grain
      float rv = uReveal*1.75 - length((px-.5*uRes)/uRes.y)*.55 - vn(css*.012)*.18;
      float vis = uReveal >= 1. ? 1. : uReveal <= 0. ? 0. : smoothstep(n2-.05, n2+.05, rv);
      c = mix(night, c, mix(1., vis*(1.-inW), inS));
    }
    c = mix(c, PAPER, uFlood);
    c -= (vig*vig*.35 + (n1-.5)*.012)*(1.-uFlood);
    o = vec4(c, 1.);
  }`;

  const DVS = `#version 300 es
  precision highp float; layout(location=0) in vec2 aP; layout(location=1) in vec4 aR;
  uniform vec2 uRes; uniform float uT, uDpr; uniform vec4 uTo, uBoxM; out float vA;
  void main(){
    vec2 b = (aP - uBoxM.xy)/uBoxM.zw; float d = (.52*b.x + .22*(1.-b.y) + .24*aR.x)/1.12; // keeps step with the answer's own dissolve
    float k = clamp((uT - d*.42)/.50, 0., 1.), e = k*k*k*(k*(6.*k-15.)+10.);
    vec2 m = vec2(0., (aR.z*2.-1.)*.96); m.x = sqrt(1.-m.y*m.y)*mix(uTo.w, .96, aR.y); // a place on the lit part of the moon
    vec2 p = mix(aP, uTo.xy + m*uTo.z, e);
    float a = aR.y*6.283 + k*(2.5+3.*aR.z), s = sin(k*3.14159); p += vec2(cos(a), sin(a))*s*(24. + 120.*aR.w*aR.w)*uDpr; p.y += s*s*90.*(aR.z-.25)*uDpr; p.x += s*(aR.x-.5)*220.*uDpr;
    vA = k <= 0. ? 0. : 1.; gl_Position = vec4(p/uRes*2.-1., 0., 1.); gl_PointSize = mix(2.1, 1.05, e)*uDpr*(.55+.9*aR.w);
  }`;
  const DFS = `#version 300 es
  precision highp float; in float vA; out vec4 o; void main(){ if(vA < .5 || length(gl_PointCoord-.5) > .5) discard; o = vec4(.925, .925, .915, 1.); }`;

  let gl,
    cv,
    prog = {},
    tex = {},
    fbo = {},
    W = 0,
    H = 0,
    plate,
    pk,
    pixels, // hand over the plate's pixels instead of the plate?
    dustVAO,
    dustP,
    dustR,
    dustN = 0,
    vao,
    lost = false,
    stale = true; // nothing on the graphics chip yet
  const DUST = 9000,
    air = watch(),
    rings = new Float32Array(20);
  const compile = (vs, fs) => {
    const p = gl.createProgram();
    for (const [t, s] of [
      [gl.VERTEX_SHADER, vs],
      [gl.FRAGMENT_SHADER, fs],
    ]) {
      const h = gl.createShader(t);
      gl.shaderSource(h, s);
      gl.compileShader(h);
      if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h));
      gl.attachShader(p, h);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const u = {},
      n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
    for (let i = 0; i < n; i++) {
      const a = gl.getActiveUniform(p, i),
        k = a.name.replace("[0]", "");
      u[k] = gl.getUniformLocation(p, a.name);
    }
    return { p, u };
  };
  const mkTex = (w, h, wrap = gl.CLAMP_TO_EDGE) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    if (w) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    return { t, w, h };
  };
  const target = (w, h) => {
    const T = mkTex(w, h),
      f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, T.t, 0);
    return { ...T, f };
  };
  const drop = (T) => {
    if (!T) return;
    gl.deleteTexture(T.t);
    if (T.f) gl.deleteFramebuffer(T.f);
  };
  const bindT = (unit, t) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
  };

  function boot() {
    prog = Object.fromEntries(
      Object.entries({
        env: [VS, ENV],
        small: [VS, SMALL],
        blur: [VS, BLUR],
        print: [VS, PRINT],
        dust: [DVS, DFS],
      }).map(([name, s]) => [name, compile(...s)]),
    );
    gl.useProgram(prog.print.p);
    LOOKS.forEach((n, i) => gl.uniform1i(prog.print.u[n], i));
    vao = gl.createVertexArray();
    const raw = atob(BLUE_NOISE),
      g = new Uint8Array(raw.length);
    for (let i = 0; i < g.length; i++) g[i] = raw.charCodeAt(i);
    tex.grain = mkTex(0, 0, gl.REPEAT);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 128, 128, 0, gl.RED, gl.UNSIGNED_BYTE, g);
    dustVAO = gl.createVertexArray();
    gl.bindVertexArray(dustVAO);
    dustP = gl.createBuffer();
    dustR = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, dustP);
    gl.bufferData(gl.ARRAY_BUFFER, DUST * 8, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const r = rng(7),
      R = new Float32Array(DUST * 4).map(() => r());
    gl.bindBuffer(gl.ARRAY_BUFFER, dustR);
    gl.bufferData(gl.ARRAY_BUFFER, R, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    size(W, H, true);
  }
  function size(w, h, force) {
    if (!force && w === W && h === H) return;
    W = w;
    H = h;
    if (!W) return;
    cv.width = plate.width = W;
    cv.height = plate.height = H;
    unmask();
    drop(tex.plate);
    tex.plate = mkTex(W, H);
    for (const k in fbo) drop(fbo[k]);
    fbo = { env: part(2), n0: part(4), n1: part(4), f0: part(16), f1: part(16) };
    stale = true;
  }
  /** a target of one d-th of the size */
  const part = (d) => target(Math.max(2, Math.ceil(W / d)), Math.max(2, Math.ceil(H / d)));
  /** puts what is on the plate into a texture */
  const upload = (T) => {
    const how = [gl.RGBA, gl.UNSIGNED_BYTE];
    bindT(0, T.t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !pixels); // nothing is see-through: this only saves work
    if (pixels) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, H, ...how, pk.getImageData(0, 0, W, H).data);
    else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, ...how, plate);
  };
  /** Safari takes its time to hand over a canvas, but not its pixels, unless it scrambles them against tracking */
  const honest = () => {
    if (!/^Apple/.test(navigator.vendor)) return false;
    const inks = range(0, 99).map((i) => [i, 255 - i * 2, 30 + (i % 9), 255]);
    inks.forEach((c, i) => {
      pk.fillStyle = `rgb(${c.slice(0, 3)})`;
      pk.fillRect(i, 0, 1, 1);
    });
    return pk.getImageData(0, 0, 99, 1).data.join() === inks.join();
  };
  /** the answer has blown away: nobody needs it any more */
  const unmask = () => {
    for (const T of [tex.mask, fbo.m0, fbo.m1]) drop(T);
    delete tex.mask;
    delete fbo.m0;
    delete fbo.m1;
  };
  const pass = (f, w, h) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.viewport(0, 0, w, h);
  };
  const tri = () => {
    gl.bindVertexArray(vao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  /** draws one texture into another with one of the small programs */
  const copy = ({ p, u }, from, to, dx, dy) => {
    gl.useProgram(p);
    pass(to.f, to.w, to.h);
    bindT(0, from.t);
    gl.uniform2f(u.uRes, to.w, to.h);
    gl.uniform2f(u.uD, dx / W, dy / H);
    tri();
  };
  /** from, softened over so many pixels, ends up in b */
  const blur = (from, a, b, radius) => {
    copy(prog.blur, from, a, radius / 6, 0);
    copy(prog.blur, a, b, 0, radius / 6);
  };
  const LOOKS = ["uPlate", "uNear", "uFar", "uEnv", "uMask", "uMaskB", "uGrain"];

  return {
    /** again: what to do when the graphics chip has forgotten everything */
    init(canvas, again) {
      cv = canvas;
      gl = cv.getContext("webgl2", {
        alpha: false,
        antialias: false,
        powerPreference: "low-power",
        preserveDrawingBuffer: false,
      });
      if (!gl) return false;
      pk = board();
      plate = pk.canvas;
      pixels = honest();
      W = 0;
      boot();
      cv.addEventListener("webglcontextlost", (e) => {
        e.preventDefault();
        lost = true;
      });
      cv.addEventListener("webglcontextrestored", () => {
        lost = false;
        tex = {};
        fbo = {};
        boot();
        again();
      });
      plate.addEventListener("contextrestored", () => {
        stale = true;
        again();
      });
      return true;
    },
    size,
    get k() {
      return pk;
    },
    /** is the plate still to be put on the graphics chip? */
    get stale() {
      return stale;
    },
    get gl() {
      return gl;
    },
    get w() {
      return W;
    },
    get h() {
      return H;
    },
    /** what is on the plate is the solved answer: keep a copy, and a soft one */
    keep() {
      stale = true; // the plate has to be drawn again
      if (lost) return;
      tex.mask ||= mkTex(W, H);
      fbo.m0 ||= part(4);
      fbo.m1 ||= part(4);
      upload(tex.mask);
      copy(prog.small, tex.mask, fbo.m1, 1, 1);
      blur(fbo.m1, fbo.m0, fbo.m1, 26 * (W / cv.clientWidth || 1));
    },
    unmask,
    sow(px /* Float32Array of x,y in gl pixels */) {
      dustN = Math.min(DUST, px.length / 2);
      gl.bindBuffer(gl.ARRAY_BUFFER, dustP);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, px.subarray(0, dustN * 2));
    },
    DUST,
    /** prints the picture. fresh: something has been drawn on the plate since the last time */
    print(s, fresh = true) {
      if (lost || !W) return;
      const dpr = s.dpr;
      if (fresh || stale) {
        upload(tex.plate);
        copy(prog.small, tex.plate, fbo.n1, 1, 1);
        blur(fbo.n1, fbo.n0, fbo.n1, 17 * dpr);
        blur(fbo.n1, fbo.f0, fbo.f1, 120 * dpr);
      }
      const e = s.env;
      if (
        air([s.cx, s.cy, s.scale, s.airTime, s.pol, ...s.sheet, ...s.orb, ...e.sky, ...e.moon, ...e.moonB, ...e.sea]) ||
        stale
      ) {
        const { p, u } = prog.env,
          f = fbo.env,
          sc = f.w / W;
        gl.useProgram(p);
        pass(f.f, f.w, f.h);
        gl.uniform2f(u.uC, s.cx * sc, (H - s.cy) * sc);
        gl.uniform1f(u.uS, s.scale * sc);
        gl.uniform1f(u.uT, s.airTime);
        gl.uniform1f(u.uPol, s.pol);
        {
          const q = s.sheet,
            o = s.orb;
          gl.uniform4f(u.uSheet, q[0] * sc, (H - q[1] - q[3]) * sc, (q[0] + q[2]) * sc, (H - q[1]) * sc);
          gl.uniform4f(u.uOrb, o[0] * sc, (H - o[1]) * sc, o[2] * sc, o[3]);
        }
        gl.uniform4f(u.uSky, ...e.sky);
        gl.uniform4f(u.uMoon, ...e.moon);
        gl.uniform4f(u.uMoonB, ...e.moonB);
        gl.uniform4f(u.uSea, ...e.sea);
        tri();
      }
      stale = false;
      {
        const { p, u } = prog.print;
        gl.useProgram(p);
        pass(null, W, H);
        bindT(0, tex.plate.t);
        bindT(1, fbo.n1.t);
        bindT(2, fbo.f1.t);
        bindT(3, fbo.env.t);
        bindT(4, (tex.mask || tex.grain).t); // only looked at while there is an answer
        bindT(5, (fbo.m1 || tex.grain).t);
        bindT(6, tex.grain.t);
        gl.uniform2f(u.uRes, W, H);
        gl.uniform1f(u.uDpr, dpr);
        gl.uniform1f(u.uTime, s.time);
        gl.uniform1f(u.uPol, s.pol);
        gl.uniform1f(u.uReveal, s.reveal);
        gl.uniform1f(u.uDust, s.dust);
        gl.uniform1f(u.uStars, s.stars);
        gl.uniform1f(u.uCalm, s.calm);
        gl.uniform1f(u.uFlood, s.flood);
        {
          const q = s.sheet;
          gl.uniform4f(u.uSheet, q[0], H - q[1] - q[3], q[0] + q[2], H - q[1]);
        }
        gl.uniform2f(u.uLight, s.light[0], H - s.light[1]);
        gl.uniform3f(u.uWave, s.wave[0], H - s.wave[1], s.wave[2]);
        gl.uniform4f(u.uBoxM, s.box[0], H - s.box[1] - s.box[3], s.box[2], s.box[3]);
        for (let i = 0; i < 5; i++) {
          const r = s.rip[i];
          rings.set(r ? [r.x, H - r.y, r.t, r.a] : [0, 0, 0, 0], i * 4);
        }
        gl.uniform4fv(u.uRip, rings);
        tri();
      }
      if (s.dust > 0 && s.dust < 1 && dustN) {
        const { p, u } = prog.dust;
        gl.useProgram(p);
        gl.bindVertexArray(dustVAO);
        gl.uniform2f(u.uRes, W, H);
        gl.uniform1f(u.uT, s.dust);
        gl.uniform1f(u.uDpr, dpr);
        gl.uniform4f(u.uTo, s.to[0], H - s.to[1], s.to[2], s.to[3]);
        gl.uniform4f(u.uBoxM, s.box[0], H - s.box[1] - s.box[3], s.box[2], s.box[3]);
        gl.drawArrays(gl.POINTS, 0, dustN);
      }
    },
  };
})();
