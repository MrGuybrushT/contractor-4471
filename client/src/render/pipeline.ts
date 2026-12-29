import * as THREE from 'three';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { NOISE_GLSL } from './noiseTexture.ts';
import type { Quality } from './quality.ts';
import { GROUND_OUTLINE, type SharedUniforms } from './surfaces.ts';

const FULLSCREEN_VERTEX = /* glsl */ `
varying vec2 vUv;
void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;

const COMMON = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tColor,tData,tDepth,tOcclusion,tBlur;
uniform vec2 uPixel,uNearFar,uProjection,uDirection;
uniform float uNight,uScale;
${NOISE_GLSL}
float linearDepth(vec2 uv){
  float d=texture2D(tDepth,uv).r;
  return uNearFar.x*uNearFar.y/(uNearFar.y-d*(uNearFar.y-uNearFar.x));
}
vec3 viewPosition(vec2 uv){float z=linearDepth(uv);return vec3((uv*2.-1.)*uProjection*z,-z);}
vec3 viewNormal(vec2 uv){
  vec2 e=texture2D(tData,uv).xy*2.-1.;
  vec3 n=vec3(e,1.-abs(e.x)-abs(e.y));
  float t=max(-n.z,0.);
  n.xy+=vec2(n.x>=0.?-t:t,n.y>=0.?-t:t);
  return normalize(n);
}`;

const OCCLUSION = /* glsl */ `
void main(){
  if(texture2D(tDepth,vUv).r>.99999){gl_FragColor=vec4(1.);return;}
  vec3 p=viewPosition(vUv),n=viewNormal(vUv);
  const float R=.42;
  // La grana si ripete ogni 4 pixel, quanto è larga la sfocatura successiva.
  float start=hash31(vec3(mod(floor(gl_FragCoord.xy),4.),1.))*6.283;
  vec3 t=normalize(abs(n.z)<.9?cross(n,vec3(0.,0.,1.)):cross(n,vec3(1.,0.,0.))),b=cross(n,t);
  float hidden=0.;
  for(int i=0;i<SAMPLES;i++){
    float f=(float(i)+.5)/float(SAMPLES),a=start+float(i)*2.39996,ph=acos(1.-f);
    vec3 h=vec3(cos(a)*sin(ph),sin(a)*sin(ph),cos(ph));
    vec3 q=p+(t*h.x+b*h.y+n*h.z)*R*(.08+.92*hash31(vec3(float(i),start,2.)));
    float z=-linearDepth(q.xy/(-q.z*uProjection)*.5+.5);
    hidden+=step(.012,z-q.z)*(p.z<z?smoothstep(R*2.2,R*.4,z-p.z):0.);
  }
  gl_FragColor=vec4(vec3(1.-hidden/float(SAMPLES)),1.);
}`;

const BRIGHT = /* glsl */ `
void main(){
  vec3 c=vec3(0.);
  float threshold=mix(1.25,.75,uNight);
  for(int i=0;i<4;i++){
    vec2 o=(vec2(i%2,i/2)*2.-1.)*uPixel;
    c+=max(min(texture2D(tColor,vUv+o).rgb,vec3(14.))-threshold,0.);
  }
  gl_FragColor=vec4(c/4.,1.);
}`;

const BLUR = /* glsl */ `
void main(){
  vec3 c=vec3(0.);float total=0.;
  for(int i=-5;i<=5;i++){
    float w=exp(-float(i*i)/11.);
    c+=texture2D(tBlur,vUv+uDirection*float(i)).rgb*w;total+=w;
  }
  gl_FragColor=vec4(c/total,1.);
}`;

const COMPOSITE = /* glsl */ `
const float GROUND=${(GROUND_OUTLINE / 255).toFixed(6)};
bool isGround(float id){return abs(id-GROUND)<.002;}

/** Quanto è marcato il contorno: confronta il pixel con gli 8 vicini. */
float outline(float z0){
  vec4 d0=texture2D(tData,vUv);
  vec3 n0=viewNormal(vUv);
  bool ground=isGround(d0.z);
  float width=mix(1.45,1.,smoothstep(3.,14.,z0))*uScale;
  float ids=0.,depths=0.,normals=0.;
  for(int k=0;k<8;k++){
    float a=float(k)*.7854;
    vec2 uv=vUv+vec2(cos(a),sin(a))*uPixel*width;
    float id=texture2D(tData,uv).z;
    // Sabbia, sassi e bulloni non si contornano tra loro: da lontano sarebbe formicolio.
    if(ground&&isGround(id))continue;
    float z=linearDepth(uv);
    ids+=step(.002,abs(id-d0.z));
    depths+=smoothstep(.018,.05,abs(z-z0)/min(z,z0));
    normals+=smoothstep(.75,1.15,distance(viewNormal(uv),n0));
  }
  // Il profilo degli oggetti resta anche lontano, pieghe e gradini svaniscono prima.
  float far=1.-smoothstep(12.,42.,z0);
  float edge=max(smoothstep(.8,2.4,ids)*(1.-smoothstep(45.,120.,z0)),far*max(smoothstep(.8,2.,depths),smoothstep(1.2,2.4,normals)));
  // Oggetti più piccoli del tratto: meglio sbiaditi che macchie nere.
  if(ids>7.5||depths>7.5)edge*=.25;
  return edge;
}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){
  vec3 c=texture2D(tColor,vUv).rgb;
  bool sky=texture2D(tDepth,vUv).r>.99999;
  float z=linearDepth(vUv);
  #if SAMPLES>0
  if(!sky){
    // Quattro letture agli spigoli dei texel: la media esatta di un quadrato 4x4.
    vec2 texel=1./vec2(textureSize(tOcclusion,0)),corner=floor(vUv/texel+.5)*texel;
    float ao=0.;
    for(int i=0;i<4;i++)ao+=texture2D(tOcclusion,corner+(vec2(i%2,i/2)*2.-1.)*texel).r;
    c*=mix(1.,pow(ao*.25,1.35),.80*exp(-z*.02));
  }
  #endif
  c+=texture2D(tBlur,vUv).rgb*mix(.28,.34,uNight);
  c=pow(aces(c*mix(.86,1.55,uNight)),vec3(1./2.2));
  // Luce a gradini.
  float light=max(dot(c,vec3(.3,.59,.11)),.004),k=light*4.5;
  float banded=(floor(k)+smoothstep(.42,.58,fract(k)))/4.5+.055;
  c*=mix(1.,banded/light,sky?.35:.82);

  c=mix(c,c*.10+vec3(.014,.010,.016),outline(z)*.92);
  float grey=dot(c,vec3(.3,.59,.11));
  c=mix(vec3(grey),c,1.24);
  c=mix(c,c*c*(3.-2.*c),.22);
  vec2 v=vUv-.5;
  c*=1.-mix(.42,.6,uNight)*dot(v,v);
  gl_FragColor=vec4(clamp(c,0.,1.),1.);
}`;

type Target = THREE.WebGLRenderTarget;

/** Disegna la scena e la trasforma in illustrazione: occlusione, bagliori, gradini, contorni. */
export class Pipeline {
  private readonly quad: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly quadScene = new THREE.Scene();
  private readonly quadCamera = new THREE.Camera();
  private readonly uniforms;
  private readonly bright: THREE.ShaderMaterial;
  private readonly blur: THREE.ShaderMaterial;
  private occlusion: THREE.ShaderMaterial | null = null;
  private composite: THREE.ShaderMaterial | null = null;
  private readonly antialias: THREE.ShaderMaterial;
  private main: Target | null = null;
  private occlusionTarget: Target | null = null;
  private bloomA: Target | null = null;
  private bloomB: Target | null = null;
  private finalTarget: Target | null = null;
  width = 0;
  height = 0;

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    shared: SharedUniforms,
  ) {
    this.uniforms = {
      ...shared,
      tColor: { value: null as THREE.Texture | null },
      tData: { value: null as THREE.Texture | null },
      tDepth: { value: null as THREE.Texture | null },
      tOcclusion: { value: null as THREE.Texture | null },
      tBlur: { value: null as THREE.Texture | null },
      uPixel: { value: new THREE.Vector2() },
      uNearFar: { value: new THREE.Vector2() },
      uProjection: { value: new THREE.Vector2() },
      uDirection: { value: new THREE.Vector2() },
      uScale: { value: 1 },
    };
    this.bright = this.pass(BRIGHT);
    this.blur = this.pass(BLUR);
    this.antialias = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.clone(FXAAShader.uniforms),
      vertexShader: FXAAShader.vertexShader,
      fragmentShader: FXAAShader.fragmentShader,
      depthTest: false,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.bright);
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);
  }

  configure(quality: Quality, width: number, height: number): void {
    this.dispose();
    this.width = width;
    this.height = height;
    const half = { type: THREE.HalfFloatType, depthBuffer: false } as const;
    this.main = new THREE.WebGLRenderTarget(width, height, {
      count: 2,
      type: THREE.HalfFloatType,
      depthTexture: new THREE.DepthTexture(width, height, THREE.FloatType),
    });
    const data = this.main.textures[1];
    data.type = THREE.UnsignedByteType;
    data.minFilter = data.magFilter = THREE.NearestFilter;
    const [w2, h2] = [Math.ceil(width / 2), Math.ceil(height / 2)];
    const [w4, h4] = [Math.ceil(width / 4), Math.ceil(height / 4)];
    if (quality.occlusionSamples)
      this.occlusionTarget = new THREE.WebGLRenderTarget(w2, h2, { depthBuffer: false });
    this.bloomA = new THREE.WebGLRenderTarget(w4, h4, half);
    this.bloomB = new THREE.WebGLRenderTarget(w4, h4, half);
    this.finalTarget = new THREE.WebGLRenderTarget(width, height, { depthBuffer: false });

    const defines = { SAMPLES: quality.occlusionSamples };
    this.occlusion = quality.occlusionSamples ? this.pass(OCCLUSION, defines) : null;
    this.composite = this.pass(COMPOSITE, defines);
    this.uniforms.uPixel.value.set(1 / width, 1 / height);
    this.uniforms.uScale.value = Math.max(1, height / 1080);
    this.antialias.uniforms.resolution.value.set(1 / width, 1 / height);
  }

  /** Bersaglio della scena, utile per compilare in anticipo gli shader giusti. */
  get sceneTarget(): Target | null {
    return this.main;
  }

  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera): void {
    const { main, bloomA, bloomB, finalTarget, composite, uniforms: u } = this;
    if (!main || !bloomA || !bloomB || !finalTarget || !composite) return;
    const tan = Math.tan((camera.fov * Math.PI) / 360);
    u.uProjection.value.set(tan * camera.aspect, tan);
    u.uNearFar.value.set(camera.near, camera.far);

    this.renderer.setRenderTarget(main);
    this.renderer.clear();
    this.renderer.render(scene, camera);
    u.tColor.value = main.textures[0];
    u.tData.value = main.textures[1];
    u.tDepth.value = main.depthTexture;

    if (this.occlusion && this.occlusionTarget) {
      this.draw(this.occlusion, this.occlusionTarget);
      u.tOcclusion.value = this.occlusionTarget.texture;
    }
    this.draw(this.bright, bloomA);
    for (const radius of [1, 2.6]) {
      this.blurInto(bloomA, bloomB, radius / bloomA.width, 0);
      this.blurInto(bloomB, bloomA, 0, radius / bloomA.height);
    }
    u.tBlur.value = bloomA.texture;
    this.draw(composite, finalTarget);
    this.antialias.uniforms.tDiffuse.value = finalTarget.texture;
    this.draw(this.antialias, null);
  }

  private blurInto(from: Target, to: Target, x: number, y: number): void {
    this.uniforms.tBlur.value = from.texture;
    this.uniforms.uDirection.value.set(x, y);
    this.draw(this.blur, to);
  }

  private draw(material: THREE.ShaderMaterial, target: Target | null): void {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.quadScene, this.quadCamera);
  }

  private pass(body: string, defines: Record<string, number> = {}): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      defines,
      vertexShader: FULLSCREEN_VERTEX,
      fragmentShader: COMMON + body,
      depthTest: false,
      depthWrite: false,
    });
  }

  private dispose(): void {
    this.main?.depthTexture?.dispose();
    for (const target of [
      this.main,
      this.occlusionTarget,
      this.bloomA,
      this.bloomB,
      this.finalTarget,
    ])
      target?.dispose();
    this.occlusion?.dispose();
    this.composite?.dispose();
    this.occlusionTarget = null;
    this.uniforms.tOcclusion.value = null;
  }
}
