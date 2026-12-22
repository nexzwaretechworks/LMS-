import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { DEFAULT_POLICIES } from '@/config/policies';
import { getSettings } from '@/modules/settings/service';
import type { Policies, Settings } from '@/types';
import { darken, hexToRgb } from '@/utils/color';
import { useQuery } from './useQuery';

const SettingsContext = createContext<Settings | undefined>(undefined);

/** Loads platform settings once and applies the brand colours as CSS variables. */
export function SettingsProvider({ children }: { children: ReactNode }) {
  const { data } = useQuery('settings', getSettings);
  const primary = data?.branding.primary;
  const navy = data?.branding.navy;
  useEffect(() => {
    if (!primary || !navy) return;
    const { style } = document.documentElement;
    style.setProperty('--primary', hexToRgb(primary).join(' '));
    style.setProperty('--primary-hover', darken(primary).join(' '));
    style.setProperty('--navy', hexToRgb(navy).join(' '));
  }, [primary, navy]);
  return <SettingsContext.Provider value={data}>{children}</SettingsContext.Provider>;
}

export const useSettings = () => useContext(SettingsContext);
export const usePolicies = (): Policies => useContext(SettingsContext)?.policies ?? DEFAULT_POLICIES;
