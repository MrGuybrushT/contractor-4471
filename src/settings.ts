export interface Settings {
  quality: string; engine: 'auto' | 'webgl'; night: boolean; volume: number; shake: number; look: number;
  deadzone: number; curve: number; counter: number; keySteer: number; recentre: boolean; hints: boolean;
}
export const DEFAULTS: Settings = { quality: 'alto', engine: 'auto', night: false, volume: 0.6, shake: 0.6, look: 1, deadzone: 0.08, curve: 1.5, counter: 0.75, keySteer: 1, recentre: true, hints: true };
const KEY = 'c4471.impostazioni.1';

export function loadSettings(): Settings {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, unknown>, out = { ...DEFAULTS } as Record<string, unknown>;
    for (const k of Object.keys(DEFAULTS)) if (typeof raw[k] === typeof out[k]) out[k] = raw[k];
    return out as unknown as Settings;
  } catch { return { ...DEFAULTS }; }
}
export function saveSettings(s: Settings): void { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* memoria del browser non disponibile: si gioca lo stesso */ } }
