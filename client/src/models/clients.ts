import type { ClientId } from '../../../sim/trade.ts';
import type { ArmPose, PersonOptions } from './person.ts';

const mirror = ({ elbow, hand, ...rest }: ArmPose): ArmPose => ({
  ...rest,
  elbow: [elbow[0], elbow[1], -elbow[2]],
  hand: [hand[0], hand[1], -hand[2]],
});
/** Braccia lungo i fianchi, sui fianchi, protese. */
const DOWN: ArmPose = { elbow: [0, 1.12, 0.27], hand: [0.05, 0.86, 0.28], curl: 0.5 };
const HIP: ArmPose = { elbow: [-0.02, 1.16, 0.38], hand: [0.12, 1.0, 0.2], curl: 0.7 };
const REACH: ArmPose = { elbow: [0.2, 1.16, 0.28], hand: [0.44, 1.26, 0.2], curl: 0.25 };
const FOLDED: ArmPose = { elbow: [0.1, 1.12, 0.29], hand: [0.27, 1.14, -0.02], curl: 0.7 };

const pose = (right: ArmPose, left: ArmPose) => ({ right, left: mirror(left) });

/** Un cliente si deve riconoscere da lontano: colore, cappello, posa. */
export const CLIENT_LOOKS: Record<ClientId, PersonOptions> = {
  becchino: {
    coat: [0.035, 0.035, 0.045],
    hat: 'brim',
    hatTint: [0.03, 0.03, 0.035],
    tie: [0.6, 0.6, 0.56],
    skin: [0.5, 0.42, 0.36],
    scale: 1.06,
    ...pose(FOLDED, FOLDED),
  },
  dentista: {
    coat: [0.72, 0.74, 0.7],
    goggles: true,
    belt: true,
    bareHands: true,
    skin: [0.4, 0.24, 0.16],
    ...pose(REACH, HIP),
  },
  suocera: {
    coat: [0.44, 0.12, 0.3],
    hat: 'wrap',
    hatTint: [0.7, 0.62, 0.5],
    scarf: [0.75, 0.6, 0.2],
    belly: true,
    scale: 0.92,
    skin: [0.52, 0.34, 0.25],
    ...pose(HIP, HIP),
  },
  contrabbandiere: {
    coat: [0.06, 0.2, 0.34],
    poncho: true,
    goggles: true,
    hat: 'brim',
    hatTint: [0.2, 0.14, 0.08],
    ...pose(DOWN, FOLDED),
  },
  sposi: {
    coat: [0.86, 0.82, 0.76],
    hat: 'wrap',
    hatTint: [0.9, 0.88, 0.84],
    belt: true,
    scale: 0.95,
    skin: [0.34, 0.2, 0.13],
    ...pose(REACH, REACH),
  },
  predicatore: {
    coat: [0.32, 0.24, 0.08],
    poncho: true,
    scarf: [0.7, 0.1, 0.06],
    moustache: true,
    scale: 1.05,
    ...pose(REACH, DOWN),
  },
  lavandaia: {
    coat: [0.2, 0.46, 0.52],
    hat: 'wrap',
    hatTint: [0.75, 0.3, 0.25],
    belt: true,
    bareHands: true,
    skin: [0.24, 0.135, 0.085],
    ...pose(HIP, DOWN),
  },
  antiquario: {
    coat: [0.26, 0.08, 0.06],
    tie: [0.7, 0.5, 0.12],
    moustache: true,
    hat: 'brim',
    hatTint: [0.24, 0.08, 0.06],
    belly: true,
    skin: [0.56, 0.38, 0.29],
    ...pose(FOLDED, HIP),
  },
  capraio: {
    coat: [0.5, 0.44, 0.33],
    poncho: true,
    hat: 'colander',
    scarf: [0.36, 0.26, 0.16],
    skin: [0.4, 0.23, 0.15],
    ...pose(DOWN, DOWN),
  },
  assicuratore: {
    coat: [0.2, 0.22, 0.25],
    tie: [0.62, 0.06, 0.05],
    belt: true,
    bareHands: true,
    goggles: true,
    skin: [0.5, 0.33, 0.24],
    ...pose(FOLDED, DOWN),
  },
  cuoca: {
    coat: [0.74, 0.66, 0.5],
    hat: 'colander',
    belt: true,
    belly: true,
    bareHands: true,
    skin: [0.3, 0.17, 0.11],
    ...pose(REACH, HIP),
  },
  marinaio: {
    coat: [0.07, 0.11, 0.24],
    hat: 'wrap',
    hatTint: [0.78, 0.78, 0.72],
    scarf: [0.7, 0.7, 0.66],
    moustache: true,
    skin: [0.46, 0.27, 0.18],
    ...pose(HIP, REACH),
  },
};
