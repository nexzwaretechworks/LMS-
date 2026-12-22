// Runtime switches for the mock API (mock mode only). Changed from the mock panel or URL parameters.
const KEY = 'als-mock-settings';

export interface MockSettings {
  /** 300–800 ms random latency on every call. */
  latency: boolean;
  /** Every request fails as a network error. */
  offline: boolean;
  /** Seconds before a submitted assignment shows the (mock) teacher's marks. */
  gradeDelaySec: number;
  /** The first live class of the day started 5 minutes ago (so Join works at any time of day). */
  liveNow: boolean;
  /** Ask Lumi questions per student per day (the real cap is a backend setting). */
  lumiDailyLimit: number;
  /** Server error (500) for requests whose path starts with this, `failTimes` times. Empty = off. */
  failPath: string;
  failTimes: number;
}

function load(): MockSettings {
  const defaults: MockSettings = { latency: true, offline: false, gradeDelaySec: 20, liveNow: false, lumiDailyLimit: 20, failPath: '', failTimes: 0 };
  try {
    return { ...defaults, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<MockSettings>) };
  } catch {
    return defaults;
  }
}

export const mockSettings: MockSettings = load();

export function updateMockSettings(patch: Partial<MockSettings>): void {
  Object.assign(mockSettings, patch);
  localStorage.setItem(KEY, JSON.stringify(mockSettings));
}
