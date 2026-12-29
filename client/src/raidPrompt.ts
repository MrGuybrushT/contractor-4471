import { HARPOON } from '../../sim/cable.ts';
import type { CarState } from '../../sim/car.ts';
import type { Raid } from '../../sim/raid.ts';
import { partValue } from '../../sim/value.ts';
import { money } from './conversation.ts';
import { nameOf } from './lines.ts';

export interface RaidPrompt {
  text: string;
  /** Quanto manca allo strappo, da 0 a 1. */
  progress: number;
}

export const distanceTo = ({ car }: Raid, { position }: CarState): number =>
  Math.hypot(car.position[0]! - position[0]!, car.position[2]! - position[2]!);

/**
 * L'unica cosa da fare adesso durante un inseguimento, in una riga. `target` è l'accessorio che
 * l'arpione prenderebbe, -1 nessuno. Null se non c'è niente da dire.
 */
export function raidPrompt(raid: Raid, car: CarState, target: number): RaidPrompt | null {
  if (raid.phase !== 'chase' && raid.phase !== 'race') return null;
  const say = (text: string, progress = 0) => ({ text, progress });
  if (raid.grapple) {
    const gear = car.extras[raid.grapple.place];
    if (!gear) return null;
    const name = nameOf(gear.part, gear.state).toLowerCase();
    const cure =
      car.rivets > 0 ? 'Clic o C: sparare al cavo' : 'Frenare o sterzare: il cavo può cedere';
    return say(`Ci stanno strappando: ${name}! ${cure}`, 1 - gear.grip);
  }
  if (raid.hook) {
    const gear = raid.car.extras[raid.hook.place];
    if (!gear) return null;
    return say(`Preso: ${nameOf(gear.part).toLowerCase()}. FRENARE, o sterzare via`, 1 - gear.grip);
  }
  const gear = raid.car.extras[target];
  if (gear) {
    if (raid.hookReload > HARPOON.retry) return say('Il verricello si riavvolge: restare vicini');
    const value = money(partValue(gear.state, gear.part));
    return say(`F o clic destro: arpionare ${nameOf(gear.part).toLowerCase()} (${value} crediti)`);
  }
  if (raid.phase === 'race') return null;
  const distance = Math.round(distanceTo(raid, car));
  // Si viaggia verso −Z.
  return raid.car.position[2]! < car.position[2]!
    ? say(`Predoni davanti, a ${distance} m: avvicinarsi`)
    : say(`Predoni dietro, a ${distance} m: farsi raggiungere, o seminarli`);
}
