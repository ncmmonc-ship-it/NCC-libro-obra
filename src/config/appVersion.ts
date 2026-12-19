import type {User} from 'firebase/auth';

export const APP_VERSION = '1.2.0';
export const MASTER_ADMIN_EMAIL = 'nc.mmo.nc@gmail.com';

export function isMasterAdminUser(user: User | null | undefined): boolean {
  if (!user || !user.email) return false;
  return user.emailVerified && user.email.toLowerCase() === MASTER_ADMIN_EMAIL;
}

export function isValidSemver(value: string): boolean {
  return /^[0-9]+\.[0-9]+\.[0-9]+$/.test(value.trim());
}

/** Returns -1 if a < b, 0 if equal, 1 if a > b */
export function compareSemver(a: string, b: string): number {
  const pa = a.split('.').map((n) => Number.parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => Number.parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va < vb) return -1;
    if (va > vb) return 1;
  }
  return 0;
}

export function bumpPatchVersion(version: string): string {
  const parts = version.split('.').map((n) => Number.parseInt(n, 10) || 0);
  const major = parts[0] ?? 1;
  const minor = parts[1] ?? 0;
  const patch = (parts[2] ?? 0) + 1;
  return `${major}.${minor}.${patch}`;
}

export function detectDevicePlatformLabel(): string {
  if (typeof navigator === 'undefined') return 'Navegador';
  const ua = navigator.userAgent;
  if (/android/i.test(ua)) return 'Android (APK / Móvil)';
  if (/iphone|ipad|ipod/i.test(ua)) return 'iPhone / iPad';
  if (/windows/i.test(ua)) return 'PC Windows';
  if (/macintosh|mac os x/i.test(ua)) return 'Mac';
  return 'Escritorio';
}
