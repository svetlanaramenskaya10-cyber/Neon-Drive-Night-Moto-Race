export function terrainNoise(x: number, z: number): number {
  return (
    Math.sin(x * 0.015) * Math.cos(z * 0.015) * 9 +
    Math.sin(x * 0.05 + z * 0.02) * 3 +
    Math.sin(x * 0.12 + 1.7) * 1.4 +
    Math.cos(z * 0.11 + 0.5) * 1.1
  );
}

export function getFreeWorldHeight(x: number, z: number): number {
  const d = Math.sqrt(x * x + z * z);
  const flat = Math.max(0, 1 - d / 70);
  return terrainNoise(x, z) * (1 - flat * 0.92);
}
