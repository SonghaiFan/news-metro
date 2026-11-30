const DEFAULT_DIMENSIONS = 12;

function projectionSign(sourceIndex, targetIndex) {
  let value = Math.imul(sourceIndex + 1, 0x45d9f3b) ^ Math.imul(targetIndex + 1, 0x27d4eb2d);
  value ^= value >>> 16;
  return (value & 1) === 0 ? 1 : -1;
}

export function compactEmbedding(vector, dimensions = DEFAULT_DIMENSIONS) {
  if (!Array.isArray(vector) || !vector.length || !Number.isInteger(dimensions) || dimensions < 2) return null;

  const compact = Array(dimensions).fill(0);
  vector.forEach((rawValue, sourceIndex) => {
    const value = Number(rawValue);
    if (!Number.isFinite(value)) return;
    for (let targetIndex = 0; targetIndex < dimensions; targetIndex += 1) {
      compact[targetIndex] += value * projectionSign(sourceIndex, targetIndex);
    }
  });

  const magnitude = Math.hypot(...compact);
  if (!magnitude) return null;
  return compact.map((value) => Number((value / magnitude).toFixed(5)));
}
