export const PLANE = "M12 1.5c.8 0 1.4 1 1.4 2.4v5.2l8.1 4.9v2.1l-8.1-2.6v4.8l2.3 1.8v1.7L12 20.700l-3.700 1.100v-1.700l2.300-1.800v-4.800l-8.100 2.600V14l8.100-4.900V3.900c0-1.4.6-2.4 1.4-2.4Z";
export function colorOf(f) {
  if (["7500", "7600", "7700"].includes(f.squawk)) return "#f87171";
  if (f.ground) return "#94a3b8";
  if (f.alt != null && f.alt < 10000) return "#fbbf24";
  return "#38bdf8";
}
export const sizeOf = (t) => (/^(A38|B74|B77|B78|A35|A34|A33|B76|MD11|A124|IL76)/.test(t) ? 1.3 : /^(B73|B3[789]M|A2[012]|A31|A32|E19|B75)/.test(t) ? 1.05 : 0.85);
