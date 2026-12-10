export interface TimingEntry {
  name: string;
  dur: number;
}

export function isDebugTimingEnabled(): boolean {
  return process.env.DEBUG_TIMING === "1";
}

export async function timeAsync<T>(
  label: string,
  fn: () => Promise<T>,
  recorder?: TimingEntry[],
  metricName?: string
): Promise<T> {
  if (!isDebugTimingEnabled()) {
    return fn();
  }

  const start = performance.now();
  try {
    return await fn();
  } finally {
    const dur = Number((performance.now() - start).toFixed(1));
    console.log(`${label}: ${dur.toFixed(1)} ms`);
    if (recorder) {
      recorder.push({
        name: metricName ?? label.replace(/[^a-zA-Z0-9_-]/g, "_"),
        dur,
      });
    }
  }
}

export function formatServerTimingHeader(entries: TimingEntry[]): string {
  return entries.map((e) => `${e.name};dur=${e.dur.toFixed(1)}`).join(", ");
}
