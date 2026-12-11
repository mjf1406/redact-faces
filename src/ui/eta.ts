export function estimateRemainingMs(sampleMs: readonly number[], remaining: number): number | null {
  if (sampleMs.length === 0 || remaining <= 0) return null;
  const average = sampleMs.reduce((sum, ms) => sum + ms, 0) / sampleMs.length;
  return average * remaining;
}

export function formatEta(ms: number): string {
  const seconds = Math.max(1, Math.ceil(ms / 1000));
  if (seconds < 60) {
    return seconds === 1 ? 'About 1 second left' : `About ${seconds} seconds left`;
  }
  const minutes = Math.ceil(seconds / 60);
  if (minutes < 60) {
    return minutes === 1 ? 'About 1 minute left' : `About ${minutes} minutes left`;
  }
  const hours = Math.floor(minutes / 60);
  const remMinutes = minutes % 60;
  const hourText = hours === 1 ? '1 hour' : `${hours} hours`;
  if (remMinutes === 0) return `About ${hourText} left`;
  const minuteText = remMinutes === 1 ? '1 minute' : `${remMinutes} minutes`;
  return `About ${hourText} ${minuteText} left`;
}
