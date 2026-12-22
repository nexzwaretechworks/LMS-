export const API_MODE: 'mock' | 'live' = import.meta.env.VITE_API_MODE === 'live' ? 'live' : 'mock';
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');
export const FLAGS = {
  lumiVoice: import.meta.env.VITE_FLAG_LUMI_VOICE !== 'off',
  lumiPhoto: import.meta.env.VITE_FLAG_LUMI_PHOTO !== 'off',
};
