import { useSyncExternalStore } from "react";

/** Sélection d'éléments à comparer (max 4), persistée pour la session. */
const KEY = "nexus.compare.elements";
const MAX = 4;
let selection: number[] = load();
const listeners = new Set<() => void>();

function load(): number[] {
  try {
    const raw = sessionStorage.getItem(KEY);
    const arr = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(arr) ? arr.filter((n): n is number => Number.isInteger(n) && n >= 1 && n <= 118).slice(0, MAX) : [];
  } catch {
    return [];
  }
}
function emit() {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(selection));
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
}

export const compareStore = {
  max: MAX,
  get: () => selection,
  toggle(z: number): boolean {
    if (selection.includes(z)) {
      selection = selection.filter((x) => x !== z);
      emit();
      return true;
    }
    if (selection.length >= MAX) return false;
    selection = [...selection, z];
    emit();
    return true;
  },
  remove(z: number) {
    selection = selection.filter((x) => x !== z);
    emit();
  },
  clear() {
    selection = [];
    emit();
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

export function useCompareSelection(): number[] {
  return useSyncExternalStore(compareStore.subscribe, compareStore.get, compareStore.get);
}
