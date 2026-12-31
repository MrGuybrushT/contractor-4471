import { SPARE } from '../src/sim/business';
import type { World } from '../src/sim/world';

/** Autonoleggio comprato, cliente che non ha riportato l'auto, e chi guida davanti al chiosco. */
export function createBerto(w: World): World { w.job.wash = true; w.job.spare = SPARE; const q = w.city.wash; Object.assign(w.car.body, { x: q.x, z: q.z, vx: 0, vz: 0 }); w.car.speed = 0; return w; }
