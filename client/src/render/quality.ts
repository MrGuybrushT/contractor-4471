export interface Quality {
  name: string;
  /** Altezza massima dell'immagine interna, in pixel. */
  maxHeight: number;
  shadowSize: number;
  /** 0 = senza occlusione ambientale. */
  occlusionSamples: number;
}

export const QUALITIES = {
  basso: { name: 'Basso', maxHeight: 720, shadowSize: 1024, occlusionSamples: 0 },
  medio: { name: 'Medio', maxHeight: 1080, shadowSize: 2048, occlusionSamples: 12 },
  alto: { name: 'Alto', maxHeight: 1440, shadowSize: 4096, occlusionSamples: 20 },
} as const satisfies Record<string, Quality>;

export type QualityId = keyof typeof QUALITIES;
export const QUALITY_IDS = Object.keys(QUALITIES) as QualityId[];
