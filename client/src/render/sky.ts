import * as THREE from 'three';
import { NOISE_GLSL } from './noiseTexture.ts';
import type { SharedUniforms } from './surfaces.ts';

const smooth = (t: number) => {
  const k = Math.min(1, Math.max(0, t));
  return k * k * (3 - 2 * k);
};

const UP = new THREE.Vector3(0, 1, 0);
/** Metà del lato coperto dalle ombre, in metri. */
const SHADOW_WIDTH = 34;

const DAY_SUN = new THREE.Vector3(0.62, 0.5, 0.62);
const DUSK_SUN = new THREE.Vector3(0.95, 0.05, 0.3);
const RISING_MOON = new THREE.Vector3(-0.8, 0.12, -0.5);
const NIGHT_MOON = new THREE.Vector3(-0.45, 0.62, 0.35);

/** Cielo, sole, luna e nebbia: tutto dipende da `night`, che arriva dal server. */
export class Sky {
  readonly sun = new THREE.DirectionalLight();
  private readonly direction = new THREE.Vector3();
  private readonly uSun = { value: this.direction };
  private readonly fog = new THREE.FogExp2(0xffffff, 0.0085);
  private readonly environments: { day: THREE.Texture; night: THREE.Texture };
  private readonly dome: THREE.Mesh;
  private readonly center = new THREE.Vector3();
  private shown = -1;

  constructor(
    renderer: THREE.WebGLRenderer,
    private readonly scene: THREE.Scene,
    private readonly shared: SharedUniforms,
  ) {
    const dome = (this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(500, 48, 32),
      this.createMaterial(),
    ));
    dome.frustumCulled = false;
    // Dopo gli oggetti opachi: si colora solo il cielo che si vede davvero.
    dome.renderOrder = 1;
    scene.add(dome);
    scene.fog = this.fog;

    this.sun.castShadow = true;
    Object.assign(this.sun.shadow.camera, {
      left: -SHADOW_WIDTH,
      right: SHADOW_WIDTH,
      top: SHADOW_WIDTH,
      bottom: -SHADOW_WIDTH,
      near: 1,
      far: 130,
    });
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.025;
    this.sun.shadow.radius = 1.6;
    // Le ombre si ricalcolano solo quando qualcosa si è mosso.
    this.sun.shadow.autoUpdate = false;
    scene.add(this.sun, this.sun.target);

    this.environments = {
      day: this.captureEnvironment(renderer, dome, 0),
      night: this.captureEnvironment(renderer, dome, 1),
    };
  }

  /** Cielo e ombre seguono la telecamera. */
  follow(camera: THREE.Vector3, shadowCenter: THREE.Vector3): void {
    this.dome.position.copy(camera);
    this.center.copy(shadowCenter);
    this.placeSun();
  }

  private placeSun(): void {
    const { sun, center, direction } = this;
    // Si avanza a scatti di un texel, altrimenti i bordi delle ombre sfarfallano.
    const right = new THREE.Vector3().crossVectors(UP, direction).normalize();
    const up = new THREE.Vector3().crossVectors(direction, right);
    const texel = (2 * SHADOW_WIDTH) / sun.shadow.mapSize.x;
    const snap = (axis: THREE.Vector3) => Math.round(center.dot(axis) / texel) * texel;
    sun.target.position
      .set(0, 0, 0)
      .addScaledVector(right, snap(right))
      .addScaledVector(up, snap(up))
      .addScaledVector(direction, center.dot(direction));
    sun.position.copy(sun.target.position).addScaledVector(direction, 60);
  }

  invalidateShadows(): void {
    this.sun.shadow.needsUpdate = true;
  }

  update(night: number): void {
    if (night === this.shown) return;
    this.shown = night;
    this.setTime(night);
    const day = 1 - smooth(night * 2);
    const dark = smooth(night * 2 - 1);
    if (night < 0.5) {
      this.sun.color.setHex(0xff8a4a).lerp(new THREE.Color(0xffe2ba), day);
      this.sun.intensity = 4.3 * Math.sqrt(day);
      this.scene.environment = this.environments.day;
      this.scene.environmentIntensity = 0.3 + 0.32 * day;
    } else {
      this.sun.color.setHex(0x8fa8e0);
      this.sun.intensity = 0.75 * dark;
      this.scene.environment = this.environments.night;
      this.scene.environmentIntensity = 2.2 - 0.8 * dark;
    }
    this.fog.density = 0.0085 + 0.0035 * night;
    const dusk = new THREE.Color(0x6b4650);
    this.fog.color.setHex(night < 0.5 ? 0xd9b48f : 0x0b0f1a);
    this.fog.color.lerp(dusk, night < 0.5 ? 1 - day : 1 - dark);
    this.invalidateShadows();
  }

  private setTime(night: number): void {
    this.shared.uNight.value = night;
    if (night < 0.5) this.direction.lerpVectors(DAY_SUN, DUSK_SUN, smooth(night * 2));
    else this.direction.lerpVectors(RISING_MOON, NIGHT_MOON, smooth(night * 2 - 1));
    this.direction.normalize();
    this.placeSun();
  }

  private captureEnvironment(renderer: THREE.WebGLRenderer, dome: THREE.Mesh, night: number) {
    this.setTime(night);
    const scene = new THREE.Scene();
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(400, 32).rotateX(-Math.PI / 2).translate(0, -2, 0),
      new THREE.MeshBasicMaterial({ color: night ? 0x07080c : 0x9a6a42 }),
    );
    scene.add(new THREE.Mesh(dome.geometry, dome.material), ground);
    const generator = new THREE.PMREMGenerator(renderer);
    const { texture } = generator.fromScene(scene, 0, 0.1, 900);
    generator.dispose();
    return texture;
  }

  private createMaterial(): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { uNight: this.shared.uNight, uNoise: this.shared.uNoise, uSun: this.uSun },
      vertexShader: /* glsl */ `
        varying vec3 vDirection;
        void main(){
          vDirection=position;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vDirection;
        uniform vec3 uSun;
        uniform float uNight;
        layout(location=1) out highp vec4 gData;
        ${NOISE_GLSL}
        vec3 daySky(vec3 v,float y,float toSun){
          vec3 c=mix(vec3(.93,.74,.55),vec3(.34,.58,.80),smoothstep(-.02,.26,y));
          c=mix(c,vec3(.10,.27,.55),smoothstep(.15,.8,y));
          vec2 q=v.xz/(y+.12);
          float cloud=smoothstep(.50,.80,fbm(vec3(q*vec2(.55,1.5),3.)))*smoothstep(.02,.14,y);
          c=mix(c,vec3(1.05,.95,.86),cloud*.72);
          return 1.15*(c+vec3(1.,.7,.4)*(pow(toSun,8.)*.18+pow(toSun,90.)*.6));
        }
        vec3 nightSky(vec3 v,float y,float toMoon){
          vec3 c=mix(vec3(.050,.066,.105),vec3(.010,.017,.042),smoothstep(0.,.45,y));
          vec2 q=v.xz/(y+.15);
          float cloud=smoothstep(.45,.8,fbm(vec3(q*.7,8.)));
          c=mix(c,vec3(.05,.065,.10),cloud*.6)+vec3(.0288,.024,.016)*exp(-y*22.);
          float h=hash31(floor(v*230.)+17.);
          float star=smoothstep(.42,.05,length(fract(v*230.)-.5));
          if(h>.9965)c+=vec3(.75,.85,1.)*star*(h-.9965)*220.*(1.-cloud)*smoothstep(.03,.2,y);
          return c+vec3(.8,.85,1.)*(smoothstep(.9993,.9995,toMoon)+pow(toMoon,300.)*.12);
        }
        void main(){
          vec3 v=normalize(vDirection);
          float y=max(v.y,0.),toSun=max(dot(v,uSun),0.);
          float dark=smoothstep(.3,.85,uNight);
          vec3 c=vec3(0.);
          if(dark<1.)c+=daySky(v,y,uNight<.5?toSun:0.)*(1.-dark);
          if(dark>0.)c+=nightSky(v,y,uNight<.5?0.:toSun)*dark;
          float dusk=1.-abs(uNight*2.-1.);
          vec3 ember=mix(vec3(.95,.32,.10),vec3(.30,.12,.28),smoothstep(0.,.35,y));
          c=mix(c,ember*(.35+.65*pow(toSun,3.)),dusk*dusk*.75*exp(-y*2.5));
          gl_FragColor=vec4(c,1.);
          gData=vec4(.5,.5,0.,1.);
        }`,
    });
  }
}
