import * as THREE from 'three';
import { DOORWAY, WINDOW } from '../models/shape.ts';
import { NOISE_GLSL } from './noiseTexture.ts';

/**
 * Le superfici del gioco. Ogni tipo calcola colore (`base`), rugosità (`rgh`), metallicità
 * (`met`) e rilievo in metri (`hgt`) partendo da questi valori:
 *   pL posizione nel pezzo · pS posizione nell'oggetto · nS normale nell'oggetto
 *   seed, wear, dust · extra: venatura del legno, raggio della gomma o luminosità
 */
const SURFACE_GLSL = {
  flat: `rgh=.85;`,
  paint: `
    float n=fbm(pS*2.3+seed),f=fbm(pS*11.+seed),streak=fbm(vec3(pS.x*14.,pS.y*1.3,pS.z*14.)+seed);
    base*=mix(1.,.72+.5*n,.32);
    float damage=f*.62+n*.42+wear*.3-.10;
    float chip=smoothstep(.60,.66,damage),halo=smoothstep(.55,.61,damage);
    vec3 rust=mix(vec3(.16,.055,.02),vec3(.42,.17,.06),fbm(pS*23.));
    base=mix(base,vec3(.52,.47,.42),(halo-chip)*.30);
    base=mix(base,rust,chip*.55);
    base=mix(base,rust*1.3,smoothstep(.58,.78,streak)*.16*wear);
    float sand=clamp(.10+.75*smoothstep(.75,.1,pL.y)*(.5+n)+.45*max(nS.y,0.)*smoothstep(.4,.7,n),0.,.85);
    base=mix(base,vec3(.56,.40,.25),sand*.62*dust);
    rgh=mix(.33,.95,max(chip,sand*.8));met=.15*(1.-sand);hgt=-.0022*chip+.0012*f*chip+.0004*n;`,
  metal: `
    float n=fbm(pS*5.+seed),f=fbm(pS*21.+seed);
    float rusty=smoothstep(.62-wear*.35,.74-wear*.25,n*.7+f*.35);
    base*=mix(1.,.75+.5*f,.32);
    base=mix(base,mix(vec3(.13,.05,.025),vec3(.36,.16,.07),f),rusty*.55);
    met=mix(.85,.1,rusty);rgh=mix(.36+.25*f,.92,rusty);hgt=.0012*f*rusty;`,
  wood: `
    vec3 grain=extra<.5?vec3(1.5,30.,30.):extra<1.5?vec3(30.,1.5,30.):vec3(30.,30.,1.6);
    float n=fbm(pL*grain+seed),f=fbm(pL*grain*3.+seed);
    base*=mix(1.,.45+1.05*n,.55);
    base=mix(base,base*.35,smoothstep(.60,.68,f)*.55);
    base=mix(base,vec3(.45,.36,.27),.25*max(nS.y,0.));rgh=.88;hgt=.0035*f;`,
  cloth: `
    float n=fbm(pS*3.5+seed),f=fbm(pS*14.+seed);
    base*=mix(1.,.70+.62*n,.32);
    base=mix(base,vec3(.42,.31,.21),smoothstep(.48,.75,n)*.55*wear);
    rgh=.95;hgt=.010*n+.0025*f;`,
  sand: `
    float n=fbm(vec3(pS.xz*.35,1.)),f=fbm(vec3(pS.xz*3.,2.)),fine=fbm(vec3(pS.xz*26.,2.));
    float d=length(pS-cameraPosition);
    float ripple=sin(pS.x*7.+pS.z*22.+9.*fbm(vec3(pS.xz*.7,4.)))*.5+.5;
    base=mix(vec3(.60,.36,.19),vec3(.86,.60,.36),clamp(n*1.25-.05,0.,1.));
    base*=mix(1.,.80+.36*f+.10*fine,.32);
    float along=pS.x*.86+pS.z*.51+.25*sin(pS.z*.4);
    float track=smoothstep(.16,.09,min(abs(along-1.1),abs(along-2.6)))*step(pS.z,8.);
    base*=1.-.16*track;
    rgh=.97;
    hgt=(.018*ripple*smoothstep(.42,.6,n)*smoothstep(24.,7.,d)+.05*f+.010*fine)*smoothstep(60.,8.,d)
      -.02*track+.008*track*sin((pS.x*.51-pS.z*.86)*38.);`,
  rock: `
    float n=fbm(pS*vec3(.35,.6,.35)+seed),f=fbm(pS*vec3(1.6,2.2,1.6)+seed);
    float layer=fbm(vec3(pS.x*.05,pS.y*1.7+n*1.6,pS.z*.05));
    base=mix(vec3(.40,.17,.10),vec3(.74,.43,.26),smoothstep(.3,.65,layer))*mix(1.,.6+.8*f,.55);
    base=mix(base,vec3(.80,.55,.33),smoothstep(.55,.9,nS.y)*.7);
    // Alla base la roccia si scurisce: da lontano fa da ombra e la tiene per terra.
    base*=mix(.38,1.,smoothstep(-.05,.45,pS.y));rgh=.95;hgt=.25*f+.08*layer;`,
  rubber: `
    float n=fbm(pS*6.+seed);
    base=mix(vec3(.028,.026,.026),vec3(.36,.26,.17),
      clamp(n*.75-.05+.25*smoothstep(.3,.0,pS.y),0.,1.)*.75*dust);
    float angle=atan(pL.y,pL.x),radius=length(pL.xy);
    float tread=sin(angle*74.+abs(pL.z)*60.),soft=max(fwidth(tread),.2);
    // Il battistrada svanisce quando i tasselli diventano più piccoli di un pixel.
    rgh=.93;hgt=extra*.007*smoothstep(-soft,soft,tread)*smoothstep(1.2,.5,soft)
      *smoothstep(extra-.05,extra-.012,radius)/max(extra,.01);`,
  bone: `
    float n=fbm(pS*9.+seed),f=fbm(pS*40.);
    base=mix(vec3(.40,.29,.17),vec3(.80,.72,.56),smoothstep(.25,.6,n))*(.8+.35*f);rgh=.7;hgt=.002*f;`,
  leather: `
    float n=fbm(pL*16.+seed),f=fbm(pL*70.+seed);
    base*=mix(1.,.55+.7*n+.25*f,.32);
    base=mix(base,vec3(.45,.33,.22),smoothstep(.55,.75,n)*.35);rgh=.68;hgt=.0016*f+.004*n;`,
  skin: `
    float n=fbm(pL*22.+seed);base*=.82+.32*n;base=mix(base,vec3(.45,.30,.2),.15);rgh=.62;hgt=.0012*n;`,
  /** `extra`: luminosità. Se è negativa la luce si accende solo di notte. */
  lens: `
    glow=base*(extra<0.?-extra*uNight:extra);
    base*=vec3(.75,.8,.82);rgh=.12;met=.2;hgt=.0015*sin(pL.z*160.);`,
} as const;

/** Forma 2D con angoli arrotondati: negativa all'interno. */
const SHAPE_GLSL = `
float box2(vec2 p,vec2 c,vec2 h,float r){
  vec2 q=abs(p-c)-h+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;
}`;

interface CustomSurface {
  from: keyof typeof SURFACE_GLSL;
  /** Condizione che scarta il pixel. */
  cut?: string;
  before?: string;
  after?: string;
}

const boxOf = ({ x, y, hx, hy, r }: Record<'x' | 'y' | 'hx' | 'hy' | 'r', number>) =>
  `vec2(${x.toFixed(3)},${y.toFixed(3)}),vec2(${hx.toFixed(3)},${hy.toFixed(3)}),${r.toFixed(3)})`;
const SIDE_FRONT = `box2(pL.xy+vec2((pL.y-1.2)*${WINDOW.lean.toFixed(3)},0.),${boxOf(WINDOW)}`;
const DOOR = `box2(pL.xy,${boxOf(DOORWAY)}`;
const SIDE_REAR = 'box2(pL.xy-vec2((pL.y-1.2)*.55,0.),vec2(-.67,1.185),vec2(.34,.145),.07)';
const SCREEN = 'box2(pL.zy,vec2(0.,1.19),vec2(.50-.10*(pL.y-1.19),.19),.06)';
const ON_SIDE = '(abs(pL.z)>.56&&pL.y<1.40)';
const ON_FRONT = '(pL.x>.16&&abs(pL.z)<.575&&pL.y<1.43)';
const ON_REAR = '(pL.x<-.92&&abs(pL.z)<.56&&pL.y<1.42)';

/** Varianti per pezzi con aperture, giunti o disegni propri. */
const CUSTOM: Record<string, CustomSurface> = {
  awning: {
    from: 'cloth',
    before: `if(sin(pL.x*13.)>0.)base=vec3(.70,.62,.47);`,
  },
  /**
   * Il fondo della tratta. Nel terreno pL vale: distanza dal centro strada, quanto asfalto resta
   * (0-1), z. `extra` è la profondità della buca.
   */
  ground: {
    from: 'sand',
    after: `if(pL.y>.01&&abs(pL.x)<5.){
      float side=abs(pL.x),wide=fbm(pS*.45+3.),grit=fbm(pS*9.);
      float edge=3.45+1.1*(fbm(vec3(pL.z*.45,sign(pL.x)*3.,1.))-.47);
      float cover=pL.y*(1.-smoothstep(edge-.05,edge+.05,side));
      cover*=1.-.85*smoothstep(.50,.62,wide+.25*smoothstep(1.6,3.4,side)-.06);
      vec3 tar=mix(vec3(.17,.16,.165),vec3(.29,.27,.26),wide)*(.8+.4*grit);
      tar*=1.-.22*smoothstep(.5,.1,abs(side-1.35));
      float crack=abs(fbm(vec3(pS.xz*.8,7.))-.47),paint=smoothstep(.36,.46,grit+.08);
      tar*=mix(1.,.35,smoothstep(.012,.004,crack)*smoothstep(45.,12.,d));
      float dash=step(side,.07)*step(fract(pL.z/7.),.45),line=step(abs(side-3.02),.05);
      tar=mix(tar,vec3(.78,.70,.50),max(dash,line)*paint*.85);
      float hole=smoothstep(.015,.05,extra);
      cover*=1.-hole*.75;
      base=mix(base*(1.-.45*hole),tar,cover);
      rgh=mix(rgh,.85,cover);hgt=mix(hgt,.004*grit-.01*smoothstep(.012,.004,crack),cover);
    }`,
  },
  /** Riflette ciò che ha già la sua luce: non ne prende altra. */
  mirror: { from: 'flat', after: `glow=base*.92;base=vec3(0.);` },
  dial: { from: 'flat', after: `glow=base*mix(.12,.4,uNight);` },
  carBody: {
    from: 'paint',
    cut: `(abs(pL.z)>.5&&${DOOR}<0.)
      ||(abs(pL.z)>.42&&min(length(pL.xy-vec2(1.30,.36)),length(pL.xy-vec2(-1.27,.36)))<.395)
      ||(pL.y>.72&&box2(pL.xz,vec2(1.36,0.),vec2(.50,.54),.08)<0.)
      ||(pL.y>.72&&box2(pL.xz,vec2(-.32,0.),vec2(.95,.60),.08)<0.)
      ||(pL.x>1.9&&box2(pL.zy,vec2(-.02,.66),vec2(.40,.135),.05)<0.)`,
    before: `
      float seam=1.;
      if(abs(pL.z)>.5){
        float front=${DOOR};
        float rear=box2(pL.xy,vec2(-.72,.68),vec2(.31,.25),.05);
        if(pL.z>0.&&pL.x>.68&&pL.x<1.86)base=vec3(.66,.60,.47);
        seam=min(min(abs(front),abs(rear)),pL.x>.3?abs(pL.x-.675):1.);
        if(pL.x<-1.05&&pL.x>-1.75&&pL.y>.60)
          base=mix(base,vec3(.33,.31,.29),smoothstep(.42,.5,fbm(pS*4.)));
      }
      if(pL.x<-1.35)seam=min(seam,abs(box2(pL.xz,vec2(-1.75,0.),vec2(.34,.58),.06))+step(pL.y,.8));`,
    after: `{float s=smoothstep(.009,.003,seam);base*=1.-.93*s;hgt-=.004*s;}`,
  },
  carCabin: {
    from: 'paint',
    cut: `(${ON_SIDE}&&(${SIDE_FRONT}<0.||${SIDE_REAR}<0.))||((${ON_FRONT}||${ON_REAR})&&${SCREEN}<0.)`,
    after: `{
      float edge=1.;
      if(${ON_SIDE})edge=min(${SIDE_FRONT},${SIDE_REAR});
      if(${ON_FRONT}||${ON_REAR})edge=${SCREEN};
      base=mix(vec3(.02),base,smoothstep(.014,.022,edge));
      if(!gl_FrontFacing)base*=.35;
    }`,
  },
  carGlass: { from: 'flat', cut: `!(${ON_FRONT}&&${SCREEN}<.01)` },
  colander: {
    from: 'metal',
    cut: `length(fract(vec2(atan(pL.z,pL.x)*4.5,pL.y*42.))-.5)<.23&&pL.y>.06&&pL.y<.145`,
  },
  lampHood: { from: 'paint', cut: `pL.y<-.03` },
  ghost: { from: 'flat' },
};

export type SurfaceKind =
  | keyof typeof SURFACE_GLSL
  | 'awning'
  | 'ground'
  | 'dial'
  | 'mirror'
  | 'carBody'
  | 'carCabin'
  | 'carGlass'
  | 'colander'
  | 'lampHood'
  | 'ghost';

export interface Surface {
  kind: SurfaceKind;
  tint: readonly [number, number, number];
  seed: number;
  /** Identificatore disegnato nel buffer dei contorni. */
  outline: number;
  wear: number;
  dust: number;
  extra: number;
  glass: boolean;
  map?: THREE.Texture;
}

/** Il terreno e le minuterie condividono questo valore: tra loro non si disegnano contorni. */
export const GROUND_OUTLINE = 1;

let created = 0;

export function surface(
  kind: SurfaceKind,
  tint: readonly [number, number, number] = [1, 1, 1],
  options: Partial<Pick<Surface, 'wear' | 'dust' | 'extra' | 'glass' | 'map' | 'outline'>> = {},
): Surface {
  created++;
  return {
    kind,
    tint,
    seed: (created * 1.37) % 9,
    outline: 2 + ((created * 97) % 253),
    wear: 0.4,
    dust: 1,
    extra: 0,
    glass: false,
    ...options,
  };
}

export interface SharedUniforms {
  uNoise: { value: THREE.Data3DTexture };
  uNight: { value: number };
}

export const surfaceKey = (s: Surface) => `${s.kind}|${s.glass}|${s.map?.uuid ?? ''}`;

const VERTEX_ATTRIBUTES = `
attribute vec3 aLocal;
attribute vec4 aTint;
attribute vec4 aSurface;
varying vec3 pL,pS,nS;
varying vec4 vTint;
varying vec4 vSurface;
`;

/** Codifica la normale in due canali, così restano liberi l'identificatore e l'alfa. */
const OUTPUT_GLSL = `
layout(location=1) out highp vec4 gData;
vec2 octEncode(vec3 n){
  n/=abs(n.x)+abs(n.y)+abs(n.z);
  vec2 s=vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);
  return (n.z>=0.?n.xy:(1.-abs(n.yx))*s)*.5+.5;
}`;

/** Un materiale per ogni `surfaceKey`: i valori dei singoli pezzi viaggiano nei vertici. */
export function createMaterial(s: Surface, shared: SharedUniforms): THREE.MeshStandardMaterial {
  const custom: CustomSurface = CUSTOM[s.kind] ?? { from: s.kind as keyof typeof SURFACE_GLSL };
  const material = new THREE.MeshStandardMaterial({
    side: THREE.DoubleSide,
    map: s.map ?? null,
    ...(s.glass && {
      transparent: true,
      depthWrite: false,
      opacity: 0.15,
      roughness: 0.08,
      metalness: 0.3,
    }),
  });
  material.customProgramCacheKey = () => `${s.kind}|${s.glass}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, shared);
    shader.vertexShader = (VERTEX_ATTRIBUTES + shader.vertexShader).replace(
      '#include <fog_vertex>',
      `#include <fog_vertex>
      pL=aLocal;pS=position;nS=normal;vTint=aTint;vSurface=aSurface;`,
    );
    const body =
      s.kind === 'ghost'
        ? `diffuseColor.rgb=vec3(0.);glow=vec3(1.,.62,.05);`
        : s.glass
          ? `diffuseColor.rgb*=vTint.rgb;diffuseColor.a*=.7+1.2*fbm(pS*5.);rgh=.08;met=.3;`
          : `${custom.before ?? ''}${SURFACE_GLSL[custom.from]}${custom.after ?? ''}diffuseColor.rgb=base;`;
    shader.fragmentShader = [
      `varying vec3 pL,pS,nS;varying vec4 vTint;varying vec4 vSurface;uniform float uNight;`,
      OUTPUT_GLSL,
      NOISE_GLSL,
      SHAPE_GLSL,
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          float seed=vSurface.x,wear=vSurface.y,dust=vSurface.z,extra=vSurface.w;
          ${custom.cut ? `if(${custom.cut})discard;` : ''}
          vec3 base=diffuseColor.rgb*vTint.rgb,glow=vec3(0.);float rgh=.8,met=0.,hgt=0.;
          ${body}`,
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rgh;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=met;')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=glow;')
        .replace('#include <normal_fragment_maps>', s.glass ? '' : BUMP_GLSL)
        .replace(
          /}\s*$/,
          s.glass
            ? 'gData=vec4(0.);}'
            : 'gData=vec4(octEncode(normalize(nonPerturbedNormal)),vTint.a,1.);}',
        ),
    ].join('\n');
  };
  return material;
}

const BUMP_GLSL = `{
  vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);
  vec3 r1=cross(sy,normal),r2=cross(normal,sx);
  float det=dot(sx,r1);
  vec3 grad=sign(det)*(clamp(dFdx(hgt),-.05,.05)*r1+clamp(dFdy(hgt),-.05,.05)*r2)*.35;
  normal=normalize(abs(det)*normal-grad);
}`;
