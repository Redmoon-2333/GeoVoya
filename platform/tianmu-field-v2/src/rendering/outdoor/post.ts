/** All passes work in linear scene radiance. Only the final pass applies the
 * display transfer function. The depth texture uses ordinary perspective Z. */
export const fullscreen = /* glsl */ `
  varying vec2 coord;
  void main() {
    coord = uv;
    gl_Position = vec4(position.xy, 0., 1.);
  }
`

// A single-sample linear surface keeps the scene programs identical when
// an HDR-capable computer changes quality mid-walk. Resolve only the harsh
// pixel transitions from cutout leaves and thin railings, not the whole view.
export const economyOutput = /* glsl */ `
  varying vec2 coord;
  uniform sampler2D picture;
  uniform vec2 pixel;
  float brightness(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
  void main(){
    vec3 c=texture2D(picture,coord).rgb;
    vec3 l=texture2D(picture,coord-vec2(pixel.x,0.)).rgb;
    vec3 r=texture2D(picture,coord+vec2(pixel.x,0.)).rgb;
    vec3 t=texture2D(picture,coord+vec2(0.,pixel.y)).rgb;
    vec3 b=texture2D(picture,coord-vec2(0.,pixel.y)).rgb;
    float h=abs(brightness(l-r)),v=abs(brightness(t-b));
    float level=brightness(c);
    float edge=smoothstep(.067,.38,(h+v)/(.42+level));
    vec3 blend=mix((l+r)*.5,(t+b)*.5,h/(.0001+h+v));
    gl_FragColor=vec4(mix(c,blend,edge*.31),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

const depthRead = /* glsl */ `
  uniform sampler2D depth;
  uniform vec2 pixel;
  uniform float nearPlane, farPlane;
  float viewDistance(vec2 uv) {
    float z = texture2D(depth,uv).r;
    return nearPlane*farPlane/(farPlane-z*(farPlane-nearPlane));
  }
`

// R is air density, G incident sun, B local occlusion, A view depth.
// Half-resolution sampling is followed by a depth-aware reconstruction.
export const atmosphere = /* glsl */ `
  precision highp sampler2DShadow;
  varying vec2 coord;
  ${depthRead}
  uniform sampler2DShadow trees;
  uniform sampler2D weather;
  uniform mat4 inverseProjection, world, lightSpace;
  uniform vec3 sunDir;
  uniform float windClock, groundBase, hazeAmount, shaftGain, occlusionGain;
  float dither(vec2 xy) {
    return fract(52.982 * fract(dot(xy, vec2(.06711056, .00583715))));
  }
  vec3 eyePoint(vec2 uv,float d) {
    return vec3(((uv*2.-1.)*vec2(inverseProjection[0].x,inverseProjection[1].y)+inverseProjection[2].xy)*d,-d);
  }
  vec3 samplePoint(vec2 uv) {
    return eyePoint(uv,viewDistance(uv));
  }
  // Choose neighbours on the same surface at silhouettes. A tilted plane then
  // has zero obscurance, even when the camera looks almost parallel to it.
  vec3 tangentAt(vec3 view, vec2 offset) {
    vec3 a = samplePoint(coord+offset)-view, b = view-samplePoint(coord-offset);
    return abs(a.z) < abs(b.z) ? a : -b;
  }
  float obscurance(vec3 view, float seed) {
    if (-view.z > 27. || occlusionGain <= 0.) return 0.;
    vec3 dx = tangentAt(view, vec2(pixel.x,0.));
    vec3 dy = tangentAt(view, vec2(0.,pixel.y));
    vec3 area = cross(dx,dy);
    vec3 n = area * inversesqrt(max(1.e-16,dot(area,area)));
    float radius = clamp(.26/(-view.z*inverseProjection[1].y*pixel.y), 3., 92.);
    vec2 dir = vec2(cos(seed*6.28318),sin(seed*6.28318));
    float sum = 0.;
    for(int i=0;i<12;i++) {
      float f = (float(i)+.65)/12.;
      vec2 at = coord + dir * pixel * max(1.6, radius * f*f);
      vec3 delta = samplePoint(at)-view;
      float r2 = max(.00001,dot(delta,delta));
      float contribution = max(0., (dot(n,delta)-.009)*inversesqrt(r2) - .06);
      sum += contribution * max(0.,1.-r2*2.45);
      dir = mat2(-.737369,.67549,-.67549,-.737369) * dir;
    }
    return min(.59, sum * .165 * occlusionGain)*(1.-smoothstep(17.,27.,-view.z));
  }
  void main() {
    float here = viewDistance(coord);
    vec3 view = eyePoint(coord,here);
    vec3 ray = mat3(world)*view;
    vec3 eye = world[3].xyz;
    float reach = min(length(ray),64.);
    vec3 dir = normalize(ray);
    vec3 stepLight = mat3(lightSpace) * dir * (reach / 24.);
    float jitter = dither(gl_FragCoord.xy);
    vec3 p = (lightSpace * world[3]).xyz + stepLight * jitter;
    float sunlit = 0.;
    // The vertical falloff and drift remain in world space when the camera turns.
    vec3 centre=eye+dir*(.45*reach);
    vec2 footprint=centre.xz*.018+vec2(.0018,.00083)*windClock;
    float vapor=texture2D(weather,footprint).r;
    float low=exp2(-.235*max(0.,centre.y-groundBase-.45));
    float optical=(.20+.8*low)*(.50+vapor)*reach;
    float extinction=(1.-exp(-.014*hazeAmount*optical))*smoothstep(0.,9.,reach);
    if(shaftGain>.0) {
      for(int i=0;i<24;i++) {
        vec2 edge = smoothstep(vec2(0.), vec2(.05), min(p.xy, 1.-p.xy));
        sunlit += texture(trees,p) * edge.x * edge.y;
        p += stepLight;
      }
    }
    float forward = clamp(dot(dir,sunDir),0.,1.);
    float scatter = (sunlit/24.) * (1.-exp(-.038*reach))*smoothstep(.0,8.,reach)
      * (.38+.62*low) * (.015+.32*pow(forward,5.)+.35*pow(forward,30.)) * shaftGain;
    gl_FragColor = vec4(extinction,scatter,obscurance(view,jitter),min(here,1000.));
  }
`

// Separate broad bloom from the narrow halo. The luminance gate avoids shifting
// the hue of a bright surface (e.g. an amber paper lamp) to white.
export const bloom = /* glsl */ `
  varying vec2 coord;
  uniform sampler2D source;
  uniform vec2 stepUV;
  uniform bool extract;
  vec3 sampleLight(vec2 offset) {
    vec3 c = texture2D(source,coord+stepUV*offset).rgb;
    if(!extract) return c;
    float value = dot(c,vec3(.2126,.7152,.0722));
    float weight = smoothstep(.49,1.28,value);
    return c * weight * min(1.,2.7/max(.01,value));
  }
  void main(){
    vec3 c = sampleLight(vec2(0.)) * .20;
    vec2 d = vec2(1.,0.);
    for (int i=0; i<8; i++) {
      c += sampleLight(d)*.10;
      d = mat2(.707107,.707107,-.707107,.707107) * d;
    }
    gl_FragColor=vec4(c,1.);
  }
`

export const composite = /* glsl */ `
  precision highp sampler2DShadow;
  varying vec2 coord;
  ${depthRead}
  uniform sampler2D picture, air, nearBloom, farBloom;
  uniform sampler2DShadow trees, silhouette;
  uniform mat4 clipToWorld, lightSpace, toActor;
  uniform float actorBias;
  uniform bool casts;
  uniform vec3 sunTint, hazeTint;
  uniform float warmth, bloomGain;

  float actorShadow() {
    if (!casts) return 0.;
    vec4 point = clipToWorld * vec4(coord * 2. - 1., texture2D(depth,coord).r * 2. - 1., 1.);
    point /= point.w;
    vec3 p = (toActor * point).xyz * .5 + .5;
    if (any(lessThan(p,vec3(.01))) || any(greaterThan(p,vec3(.99)))) return 0.;
    p.z -= actorBias;
    vec2 s = vec2(.0048,0.);
    float lit = .2 * (texture(silhouette,p) + texture(silhouette,p+s.xyy)
      + texture(silhouette,p-s.xyy) + texture(silhouette,p+s.yxy) + texture(silhouette,p-s.yxy));
    vec3 spot = (lightSpace * point).xyz;
    float daylight = texture(trees, spot - vec3(0.,0.,.0004));
    return (1. - lit) * (.13 + daylight * .53);
  }

  vec4 filteredAir(vec2 offset, float distanceToEye) {
    vec4 tap=texture2D(air,coord+offset*pixel);
    float difference = abs(tap.a - distanceToEye);
    float weight = 1./(1. + difference * 12./max(.32,distanceToEye*.18));
    return vec4(tap.rgb*weight,weight);
  }
  void main(){
    float d = viewDistance(coord);
    vec3 color = texture2D(picture,coord).rgb;
    vec4 t = filteredAir(vec2(0.),d)*2.;
    t += filteredAir(vec2(1.6,1.6),d);
    t += filteredAir(vec2(-1.6,-1.6),d);
    t += filteredAir(vec2(1.6,-1.6),d);
    t += filteredAir(vec2(-1.6,1.6),d);
    vec3 volume=t.rgb/max(.00001,t.w);
    // A very narrow foreground object may not have any half-resolution sample.
    // Suppress distant light leaking over the silhouette in that case.
    volume *= smoothstep(.0,.25,t.w);
    color *= 1. - vec3(1.,.96,.88)*volume.b;
    color *= 1. - vec3(1.,.89,.72)*actorShadow();
    color = mix(color, hazeTint * .74, volume.r);
    color += sunTint * volume.g;
    vec3 aura = texture2D(nearBloom,coord).rgb*.11 + texture2D(farBloom,coord).rgb*.15;
    color += aura * bloomGain;
    float luma = dot(color, vec3(.2126,.7152,.0722));
    float bright = smoothstep(.08,.83,luma);
    color = mix(vec3(luma),color,1.085);
    color *= mix(vec3(.967,1.0,1.057),vec3(1.045,1.018,.98),bright);
    color *= vec3(1.+.13*warmth,1.,1.-.13*warmth);
    color = max(vec3(0.),color - .005);
    color += vec3(.001,.003,.006)*(1.-smoothstep(.0,.1,luma));
    vec2 uv = coord-.5;
    color *= 1.04 - .42*dot(uv,uv);
    gl_FragColor=vec4(color,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb += (fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;
  }
`
