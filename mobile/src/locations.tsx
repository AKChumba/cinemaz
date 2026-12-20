import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api';
import { Location } from './types';

interface LocState { all: Location[]; selected: number[]; label: string; setSelected: (ids: number[]) => void; query: string }
const Ctx = createContext<LocState>(null as never);
export const useLocations = () => useContext(Ctx);
const KEY = 'cinemaz.locations';

/** Any number of locations can be chosen; none (or all) means every location. */
export function LocationsProvider({ children }: PropsWithChildren) {
  const [all, setAll] = useState<Location[]>([]);
  const [selected, setSel] = useState<number[]>([]);

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((v) => v && setSel(JSON.parse(v))).catch(() => {});
    api<Location[]>('/locations').then(setAll).catch(() => {});
  }, []);

  const setSelected = useCallback((ids: number[]) => {
    const next = ids.length === all.length ? [] : ids;
    setSel(next);
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  }, [all.length]);

  const value = useMemo(() => {
    const valid = selected.filter((id) => all.some((l) => l.id === id));
    const label = valid.length === 0 ? 'All locations' : valid.length === 1 ? all.find((l) => l.id === valid[0])?.name ?? 'Location' : `${valid.length} locations`;
    return { all, selected: valid, label, setSelected, query: valid.length ? `?loc=${valid.join(',')}` : '' };
  }, [all, selected, setSelected]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
