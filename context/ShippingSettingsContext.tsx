'use client';

import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { ShippingSettings } from '@/lib/shipping';
import {
  DEFAULT_ZONE_SETTINGS,
  ZoneShippingSetting,
} from '@/lib/zoneShipping';
import { fetchJson } from '@/lib/clientRequest';

interface ShippingSettingsContextValue {
  settings: ShippingSettings | null;
  zoneSettings: ZoneShippingSetting[];
  isFreeDeliveryGloballyActive: boolean;
  loading: boolean;
  error: string | null;
  refreshSettings: () => Promise<void>;
}

const ShippingSettingsContext = createContext<ShippingSettingsContextValue | undefined>(undefined);

export function ShippingSettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<ShippingSettings | null>(null);
  const [zoneSettings, setZoneSettings] = useState<ZoneShippingSetting[]>(DEFAULT_ZONE_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const isFreeDeliveryGloballyActive = zoneSettings.some((z) => Boolean(z.isActive));

  const refreshSettings = useCallback(async (): Promise<void> => {
    setLoading(true);
    setError(null);

    try {
      const result = await fetchJson<ZoneShippingSetting[]>(`/api/zone-active?_t=${Date.now()}`, {
        bypassCache: true,
        ttlMs: 0,
      });

      if (Array.isArray(result) && result.length > 0) {
        setZoneSettings(result);
        // Map any active zone properly without binding global status to Pan India alone
        const anyActive = result.some((z) => Boolean(z.isActive));
        const referenceZone = result.find((z) => Boolean(z.isActive)) || result.find((z) => z.id === 'zone_pan_india') || result[0];
        setSettings({
          freeShippingEnabled: anyActive,
          freeShippingThreshold: referenceZone.freeDeliveryThreshold,
          standardShippingCharge: referenceZone.standardDeliveryFee,
          updatedAt: referenceZone.updatedAt || null,
        });
      } else if (result && typeof result === 'object' && 'freeShippingThreshold' in result) {
        setSettings(result as unknown as ShippingSettings);
        setZoneSettings(DEFAULT_ZONE_SETTINGS);
      } else {
        setZoneSettings(DEFAULT_ZONE_SETTINGS);
      }
    } catch (loadError: unknown) {
      const message =
        loadError instanceof Error ? loadError.message : 'Unable to load shipping settings.';
      setZoneSettings(DEFAULT_ZONE_SETTINGS);
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshSettings();
  }, [refreshSettings]);

  // Re-fetch zone settings when user switches back to this tab or when another tab syncs
  useEffect(() => {
    const onFocus = () => {
      void refreshSettings();
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'ar_zone_status_sync') {
        void refreshSettings();
      }
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('focus', onFocus);
      window.addEventListener('storage', onStorage);
      return () => {
        window.removeEventListener('focus', onFocus);
        window.removeEventListener('storage', onStorage);
      };
    }
  }, [refreshSettings]);

  return (
    <ShippingSettingsContext.Provider value={{ settings, zoneSettings, isFreeDeliveryGloballyActive, loading, error, refreshSettings }}>
      {children}
    </ShippingSettingsContext.Provider>
  );
}

export function useShippingSettings(): ShippingSettingsContextValue {
  const context = useContext(ShippingSettingsContext);
  if (!context) {
    throw new Error('useShippingSettings must be used within ShippingSettingsProvider.');
  }
  return context;
}
