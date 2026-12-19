import type {User} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {app, auth} from '../lib/firebaseAuth';
import {
  APP_VERSION,
  MASTER_ADMIN_EMAIL,
  isValidSemver,
} from '../config/appVersion';

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export interface ReleaseConfigData {
  latestVersion: string;
  minSupportedVersion: string;
  forceUpdate: boolean;
  releaseNotes: string;
  apkUrl: string;
  windowsPortableUrl: string;
  announcement: string;
  updatedBy: string;
  updatedAtIso: string | null;
}

export interface UserDeviceData {
  uid: string;
  email: string;
  displayName: string;
  appVersion: string;
  deviceLabel: string;
  accessStatus: 'active' | 'blocked';
  createdAtIso: string | null;
  lastSeenAtIso: string | null;
}

function timestampToIso(ts: unknown): string | null {
  if (ts && typeof (ts as Timestamp).toDate === 'function') {
    return (ts as Timestamp).toDate().toISOString();
  }
  return null;
}

function validateOptionalHttpsUrl(url: string): string {
  const trimmed = url.trim().slice(0, 500);
  if (!trimmed) return '';
  if (!/^https:\/\/[^\s]+$/.test(trimmed)) {
    throw new Error('Los enlaces de descarga deben comenzar con https:// y no contener espacios.');
  }
  return trimmed;
}

const RELEASE_DOC_PATH = 'appConfig/release';

export function subscribeReleaseConfig(
  onData: (config: ReleaseConfigData | null) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const ref = doc(db, 'appConfig', 'release');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const d = snap.data();
      onData({
        latestVersion: String(d.latestVersion || APP_VERSION),
        minSupportedVersion: String(d.minSupportedVersion || '1.0.0'),
        forceUpdate: Boolean(d.forceUpdate),
        releaseNotes: String(d.releaseNotes || ''),
        apkUrl: String(d.apkUrl || ''),
        windowsPortableUrl: String(d.windowsPortableUrl || ''),
        announcement: String(d.announcement || ''),
        updatedBy: String(d.updatedBy || ''),
        updatedAtIso: timestampToIso(d.updatedAt),
      });
    },
    (error) => {
      console.error('Error reading release config:', error);
      onError?.(error);
    },
  );
}

export async function saveReleaseConfig(input: {
  latestVersion: string;
  minSupportedVersion: string;
  forceUpdate: boolean;
  releaseNotes: string;
  apkUrl: string;
  windowsPortableUrl: string;
  announcement: string;
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Debes iniciar sesión con la cuenta maestra para publicar actualizaciones.');
  }
  const latestVersion = input.latestVersion.trim();
  const minSupportedVersion = input.minSupportedVersion.trim();
  if (!isValidSemver(latestVersion) || !isValidSemver(minSupportedVersion)) {
    throw new Error('Las versiones deben tener formato numérico (por ejemplo: 1.2.1).');
  }
  const payload = {
    latestVersion,
    minSupportedVersion,
    forceUpdate: Boolean(input.forceUpdate),
    releaseNotes: input.releaseNotes.trim().slice(0, 1000),
    apkUrl: validateOptionalHttpsUrl(input.apkUrl),
    windowsPortableUrl: validateOptionalHttpsUrl(input.windowsPortableUrl),
    announcement: input.announcement.trim().slice(0, 500),
    updatedBy: uid,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'appConfig', 'release'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, RELEASE_DOC_PATH);
  }
}

export async function ensureMasterAdminRecord(user: User): Promise<void> {
  if (!user.emailVerified || user.email?.toLowerCase() !== MASTER_ADMIN_EMAIL) return;
  const path = `admins/${user.uid}`;
  try {
    const ref = doc(db, 'admins', user.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        email: MASTER_ADMIN_EMAIL,
        role: 'master_admin',
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function registerOrHeartbeatDevice(
  user: User,
  deviceLabel: string,
): Promise<'active' | 'blocked'> {
  if (!user.email || !user.emailVerified) return 'active';
  const path = `userDevices/${user.uid}`;
  const ref = doc(db, 'userDevices', user.uid);
  const safeName = (user.displayName || user.email.split('@')[0] || 'Usuario').slice(0, 120);
  const safeDevice = deviceLabel.slice(0, 80);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        email: user.email.slice(0, 160),
        displayName: safeName,
        appVersion: APP_VERSION,
        deviceLabel: safeDevice,
        accessStatus: 'active',
        createdAt: serverTimestamp(),
        lastSeenAt: serverTimestamp(),
      });
      return 'active';
    }
    const existing = snap.data();
    const status = existing.accessStatus === 'blocked' ? 'blocked' : 'active';
    await updateDoc(ref, {
      displayName: safeName,
      appVersion: APP_VERSION,
      deviceLabel: safeDevice,
      lastSeenAt: serverTimestamp(),
    });
    return status;
  } catch (error) {
    console.error('Device heartbeat failed:', error);
    return 'active';
  }
}

export async function listUserDevices(): Promise<UserDeviceData[]> {
  const path = 'userDevices';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    const items: UserDeviceData[] = snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        uid: String(d.uid || docSnap.id),
        email: String(d.email || ''),
        displayName: String(d.displayName || ''),
        appVersion: String(d.appVersion || '1.0.0'),
        deviceLabel: String(d.deviceLabel || 'Dispositivo'),
        accessStatus: d.accessStatus === 'blocked' ? 'blocked' : 'active',
        createdAtIso: timestampToIso(d.createdAt),
        lastSeenAtIso: timestampToIso(d.lastSeenAt),
      };
    });
    return items.sort((a, b) => (b.lastSeenAtIso || '').localeCompare(a.lastSeenAtIso || ''));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function setUserAccessStatus(
  targetUid: string,
  nextStatus: 'active' | 'blocked',
): Promise<void> {
  const path = `userDevices/${targetUid}`;
  try {
    await updateDoc(doc(db, 'userDevices', targetUid), {
      accessStatus: nextStatus,
      lastSeenAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
