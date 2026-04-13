export const API_BASE = import.meta.env.VITE_API_URL ?? '';

export function wsUrl(path: string): string {
  const base = API_BASE || window.location.origin;
  return base.replace(/^http/, 'ws') + path;
}
