import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

const KEY = "bbc_ad_free_until_v2";
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

let until = 0;
let known = false;
let hydrating: Promise<void> | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

export function hydrateAdFree(): Promise<void> {
  if (!hydrating) {
    hydrating = (async () => {
      const raw = await AsyncStorage.getItem(KEY);
      const parsed = raw ? Number(raw) : 0;
      until = Number.isFinite(parsed) && parsed > Date.now() ? parsed : 0;
      if (raw && !until) await AsyncStorage.removeItem(KEY);
      known = true;
      emit();
    })();
  }
  return hydrating;
}

export async function grantAdFreeWeek(): Promise<number> {
  until = Date.now() + WEEK_MS;
  known = true;
  await AsyncStorage.setItem(KEY, String(until));
  emit();
  return until;
}

export function useAdFree(): { known: boolean; until: number | null } {
  const [state, setState] = useState({ known, until });

  useEffect(() => {
    const sync = () => setState({ known, until });
    listeners.add(sync);
    if (!known) void hydrateAdFree();
    else sync();
    return () => {
      listeners.delete(sync);
    };
  }, []);

  useEffect(() => {
    if (!state.until) return;
    const wait = Math.max(0, state.until - Date.now());
    const id = setTimeout(() => setState({ known: true, until: 0 }), wait);
    return () => clearTimeout(id);
  }, [state.until]);

  return { known: state.known, until: state.until > 0 ? state.until : null };
}
