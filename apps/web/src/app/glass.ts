// The tone of the editors' glass (openspec add-draw-motion, « Ton du verre : sombre et givré »; add-book-app round r2):
// one preference of the device (Device.glass), the same for every editor that wears the glass — Dessin, a book's page,
// Texte riche, a proposition being written —, written by their theme button (design/ GlassToneButton). An editor's
// host spreads it into its props: `glass`, `onGlassChange`.
import type { GlassTone } from '../design';
import { useStore } from './store';

export function useDeviceGlass(): { glass: GlassTone; onGlassChange(tone: GlassTone): void } {
  const glass = useStore(s => s.device.glass);
  const setDevice = useStore(s => s.setDevice);
  return { glass, onGlassChange: tone => setDevice({ glass: tone }) };
}
