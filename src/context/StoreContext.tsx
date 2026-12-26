import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type {
  BusinessSettings,
  CategoryConfig,
  MaterialConfig,
  MetalRateRecord,
} from '../../shared/types.ts';
import { api } from '../services/api.ts';

interface StoreContextValue {
  settings: BusinessSettings | null;
  materials: MaterialConfig[];
  categories: CategoryConfig[];
  latestRates: MetalRateRecord[];
  loading: boolean;
  compareIds: string[];
  compareOpen: boolean;
  setCompareOpen: (open: boolean) => void;
  toggleCompareId: (designId: string) => void;
  removeCompareId: (designId: string) => void;
  clearCompare: () => void;
  refreshConfig: () => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<BusinessSettings | null>(null);
  const [materials, setMaterials] = useState<MaterialConfig[]>([]);
  const [categories, setCategories] = useState<CategoryConfig[]>([]);
  const [latestRates, setLatestRates] = useState<MetalRateRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  const refreshConfig = useCallback(async () => {
    try {
      const [cfgRes, rateRes] = await Promise.all([
        api.get<{
          settings: BusinessSettings;
          materials: MaterialConfig[];
          categories: CategoryConfig[];
        }>('/config/settings'),
        api.get<{ rates: MetalRateRecord[] }>('/config/rates'),
      ]);
      setSettings(cfgRes.data.settings);
      setMaterials(cfgRes.data.materials);
      setCategories(cfgRes.data.categories);
      setLatestRates(rateRes.data.rates);
    } catch {
      // Keep previous values if transient network error
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshConfig();
  }, [refreshConfig]);

  const toggleCompareId = useCallback((designId: string) => {
    const norm = designId.toUpperCase();
    setCompareIds((prev) => {
      if (prev.includes(norm)) return prev.filter((id) => id !== norm);
      if (prev.length >= 4) return prev;
      return [...prev, norm];
    });
  }, []);

  const removeCompareId = useCallback((designId: string) => {
    const norm = designId.toUpperCase();
    setCompareIds((prev) => prev.filter((id) => id !== norm));
  }, []);

  const clearCompare = useCallback(() => {
    setCompareIds([]);
    setCompareOpen(false);
  }, []);

  return (
    <StoreContext.Provider
      value={{
        settings,
        materials,
        categories,
        latestRates,
        loading,
        compareIds,
        compareOpen,
        setCompareOpen,
        toggleCompareId,
        removeCompareId,
        clearCompare,
        refreshConfig,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
