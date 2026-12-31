/** Limite di fps: salta i fotogrammi di troppo. Un po' di tolleranza perché lo schermo non batte mai preciso, e nessun arretrato da smaltire dopo una pausa. */
export function createPace(): (now: number, fps: number) => boolean {
  let due = 0;
  return (now, fps) => {
    if (fps >= 120) return true; const period = 1000 / fps; if (now < due - 2.5) return false;
    due = Math.abs(now - due) > 3 * period ? now + period : due + period; return true;
  };
}
