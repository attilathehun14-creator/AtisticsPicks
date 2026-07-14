export function useRandomOddsRange(baseOdd) {
  if (baseOdd === null || baseOdd === undefined) {
    return { min: 0, max: 0, display: '-.-- - -.--' };
  }
  
  let num = typeof baseOdd === 'number' ? baseOdd : parseFloat(String(baseOdd).replace(/[+\-\s]/g, ''));
  if (isNaN(num)) {
    return { min: 0, max: 0, display: '-.-- - -.--' };
  }
  
  // Generate random width between 0.10 and 0.25
  const width = Math.random() * (0.25 - 0.10) + 0.10;
  
  // Calculate offset to ensure baseOdd is inside the range
  const offset = Math.random() * width;
  
  const min = Math.max(1.01, num - offset);
  const max = min + width;
  
  return {
    min,
    max,
    display: `${min.toFixed(2)} - ${max.toFixed(2)}`
  };
}