import type {
  AttachmentRecord,
  BackupPayload,
  CatalogData,
  DocRecord,
  FieldNote,
  InstitutionalSettings,
  PhotoMonth,
  PhotoRecord,
  SerializedAttachment,
  SerializedPhotoRecord,
  Work,
} from '../types/domain';
import {DEFAULT_CATALOG, DEFAULT_SETTINGS} from '../data/defaultCatalog';

const BASE_DB_NAME = 'libro_de_obra_db';
const DB_VERSION = 3;

const STORE_WORKS = 'works';
const STORE_DOCS = 'documents';
const STORE_ATTACHMENTS = 'attachments';
const STORE_PHOTO_MONTHS = 'photoMonths';
const STORE_PHOTOS = 'photos';
const STORE_FIELD_NOTES = 'fieldNotes';
const STORE_META = 'meta';

let currentDbName = BASE_DB_NAME;
let dbPromise: Promise<IDBDatabase> | null = null;

/** Switches local storage to an isolated database scoped to the signed-in Google user UID */
export function setActiveUserDatabase(uid: string): void {
  const safeUid = uid.replace(/[^a-zA-Z0-9_-]/g, '_');
  const nextName = `${BASE_DB_NAME}_${safeUid}`;
  if (nextName !== currentDbName) {
    currentDbName = nextName;
    dbPromise = null;
  }
}

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  const targetName = currentDbName;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(targetName, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_WORKS)) {
        db.createObjectStore(STORE_WORKS, {keyPath: 'id'});
      }
      if (!db.objectStoreNames.contains(STORE_DOCS)) {
        const docStore = db.createObjectStore(STORE_DOCS, {keyPath: 'id'});
        docStore.createIndex('by_work', 'workId', {unique: false});
        docStore.createIndex('by_work_type', ['workId', 'type'], {unique: false});
      }
      if (!db.objectStoreNames.contains(STORE_ATTACHMENTS)) {
        const attStore = db.createObjectStore(STORE_ATTACHMENTS, {keyPath: 'id'});
        attStore.createIndex('by_work', 'workId', {unique: false});
        attStore.createIndex('by_document', 'documentId', {unique: false});
      }
      if (!db.objectStoreNames.contains(STORE_PHOTO_MONTHS)) {
        const pmStore = db.createObjectStore(STORE_PHOTO_MONTHS, {keyPath: 'id'});
        pmStore.createIndex('by_work', 'workId', {unique: false});
      }
      if (!db.objectStoreNames.contains(STORE_PHOTOS)) {
        const phStore = db.createObjectStore(STORE_PHOTOS, {keyPath: 'id'});
        phStore.createIndex('by_work', 'workId', {unique: false});
        phStore.createIndex('by_month', 'monthId', {unique: false});
      }
      if (!db.objectStoreNames.contains(STORE_FIELD_NOTES)) {
        const fnStore = db.createObjectStore(STORE_FIELD_NOTES, {keyPath: 'id'});
        fnStore.createIndex('by_work', 'workId', {unique: false});
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, {keyPath: 'key'});
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return dbPromise;
}

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export interface FullLocalState {
  works: Work[];
  documents: DocRecord[];
  attachments: AttachmentRecord[];
  photoMonths: PhotoMonth[];
  photos: PhotoRecord[];
  fieldNotes: FieldNote[];
  catalog: CatalogData;
  settings: InstitutionalSettings;
  deletedIds: Record<string, string>;
}

async function getDeletedIdsTx(tx: IDBTransaction): Promise<Record<string, string>> {
  const row = await reqToPromise<{key: string; value: Record<string, string>} | undefined>(
    tx.objectStore(STORE_META).get('deletedIds'),
  );
  return row?.value ? {...row.value} : {};
}

function pruneTombstones(map: Record<string, string>): Record<string, string> {
  const cutoff = Date.now() - 90 * 24 * 60 * 60 * 1000;
  const out: Record<string, string> = {};
  for (const [id, iso] of Object.entries(map)) {
    const ms = Date.parse(iso);
    if (Number.isNaN(ms) || ms >= cutoff) {
      out[id] = iso;
    }
  }
  return out;
}

export async function initializeDatabase(): Promise<FullLocalState> {
  const db = await openDb();
  const metaTx = db.transaction(STORE_META, 'readonly');
  const initialized = await reqToPromise(metaTx.objectStore(STORE_META).get('initialized'));

  if (!initialized) {
    const tx = db.transaction([STORE_META], 'readwrite');
    const metaStore = tx.objectStore(STORE_META);
    metaStore.put({key: 'catalog', value: DEFAULT_CATALOG});
    metaStore.put({key: 'settings', value: DEFAULT_SETTINGS});
    metaStore.put({key: 'deletedIds', value: {}});
    metaStore.put({key: 'initialized', value: true});
    await txDone(tx);
  }

  return loadAllData();
}

export async function loadAllData(): Promise<FullLocalState> {
  const db = await openDb();
  const tx = db.transaction(
    [
      STORE_WORKS,
      STORE_DOCS,
      STORE_ATTACHMENTS,
      STORE_PHOTO_MONTHS,
      STORE_PHOTOS,
      STORE_FIELD_NOTES,
      STORE_META,
    ],
    'readonly',
  );
  const [
    works,
    documents,
    attachments,
    photoMonths,
    photos,
    fieldNotes,
    catalogRow,
    settingsRow,
    deletedRow,
  ] = await Promise.all([
    reqToPromise<Work[]>(tx.objectStore(STORE_WORKS).getAll()),
    reqToPromise<DocRecord[]>(tx.objectStore(STORE_DOCS).getAll()),
    reqToPromise<AttachmentRecord[]>(tx.objectStore(STORE_ATTACHMENTS).getAll()),
    reqToPromise<PhotoMonth[]>(tx.objectStore(STORE_PHOTO_MONTHS).getAll()),
    reqToPromise<PhotoRecord[]>(tx.objectStore(STORE_PHOTOS).getAll()),
    reqToPromise<FieldNote[]>(tx.objectStore(STORE_FIELD_NOTES).getAll()),
    reqToPromise<{key: string; value: CatalogData} | undefined>(
      tx.objectStore(STORE_META).get('catalog'),
    ),
    reqToPromise<{key: string; value: InstitutionalSettings} | undefined>(
      tx.objectStore(STORE_META).get('settings'),
    ),
    reqToPromise<{key: string; value: Record<string, string>} | undefined>(
      tx.objectStore(STORE_META).get('deletedIds'),
    ),
  ]);

  return {
    works: works.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    documents: documents.sort((a, b) => b.date.localeCompare(a.date) || b.number - a.number),
    attachments: attachments.sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt)),
    photoMonths: photoMonths.sort((a, b) => b.yearMonth.localeCompare(a.yearMonth)),
    photos: photos.sort((a, b) => b.capturedAt.localeCompare(a.capturedAt)),
    fieldNotes: fieldNotes.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    catalog: catalogRow?.value ?? DEFAULT_CATALOG,
    settings: settingsRow?.value ?? DEFAULT_SETTINGS,
    deletedIds: deletedRow?.value ?? {},
  };
}

export async function saveWork(work: Work): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_WORKS, 'readwrite');
  tx.objectStore(STORE_WORKS).put(work);
  await txDone(tx);
}

export async function deleteWorkCascade(workId: string): Promise<void> {
  const db = await openDb();
  const now = new Date().toISOString();
  const tx = db.transaction(
    [
      STORE_WORKS,
      STORE_DOCS,
      STORE_ATTACHMENTS,
      STORE_PHOTO_MONTHS,
      STORE_PHOTOS,
      STORE_FIELD_NOTES,
      STORE_META,
    ],
    'readwrite',
  );
  const deleted = await getDeletedIdsTx(tx);
  deleted[workId] = now;
  tx.objectStore(STORE_WORKS).delete(workId);

  const docsKeys = await reqToPromise<IDBValidKey[]>(
    tx.objectStore(STORE_DOCS).index('by_work').getAllKeys(workId),
  );
  for (const key of docsKeys) {
    tx.objectStore(STORE_DOCS).delete(key);
    deleted[String(key)] = now;
  }

  const attKeys = await reqToPromise<IDBValidKey[]>(
    tx.objectStore(STORE_ATTACHMENTS).index('by_work').getAllKeys(workId),
  );
  for (const key of attKeys) {
    tx.objectStore(STORE_ATTACHMENTS).delete(key);
    deleted[String(key)] = now;
  }

  const pmKeys = await reqToPromise<IDBValidKey[]>(
    tx.objectStore(STORE_PHOTO_MONTHS).index('by_work').getAllKeys(workId),
  );
  for (const key of pmKeys) {
    tx.objectStore(STORE_PHOTO_MONTHS).delete(key);
    deleted[String(key)] = now;
  }

  const phKeys = await reqToPromise<IDBValidKey[]>(
    tx.objectStore(STORE_PHOTOS).index('by_work').getAllKeys(workId),
  );
  for (const key of phKeys) {
    tx.objectStore(STORE_PHOTOS).delete(key);
    deleted[String(key)] = now;
  }

  const fnKeys = await reqToPromise<IDBValidKey[]>(
    tx.objectStore(STORE_FIELD_NOTES).index('by_work').getAllKeys(workId),
  );
  for (const key of fnKeys) {
    tx.objectStore(STORE_FIELD_NOTES).delete(key);
    deleted[String(key)] = now;
  }

  tx.objectStore(STORE_META).put({key: 'deletedIds', value: pruneTombstones(deleted)});
  await txDone(tx);
}

export async function saveDocument(doc: DocRecord): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_DOCS, 'readwrite');
  tx.objectStore(STORE_DOCS).put(doc);
  await txDone(tx);
}

export async function deleteDocumentCascade(documentId: string): Promise<void> {
  const db = await openDb();
  const now = new Date().toISOString();
  const tx = db.transaction([STORE_DOCS, STORE_ATTACHMENTS, STORE_META], 'readwrite');
  const deleted = await getDeletedIdsTx(tx);
  deleted[documentId] = now;
  tx.objectStore(STORE_DOCS).delete(documentId);

  const attKeys = await reqToPromise<IDBValidKey[]>(
    tx.objectStore(STORE_ATTACHMENTS).index('by_document').getAllKeys(documentId),
  );
  for (const key of attKeys) {
    tx.objectStore(STORE_ATTACHMENTS).delete(key);
    deleted[String(key)] = now;
  }

  tx.objectStore(STORE_META).put({key: 'deletedIds', value: pruneTombstones(deleted)});
  await txDone(tx);
}

export async function saveAttachment(attachment: AttachmentRecord): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_ATTACHMENTS, 'readwrite');
  tx.objectStore(STORE_ATTACHMENTS).put(attachment);
  await txDone(tx);
}

export async function deleteAttachment(id: string): Promise<void> {
  const db = await openDb();
  const now = new Date().toISOString();
  const tx = db.transaction([STORE_ATTACHMENTS, STORE_META], 'readwrite');
  const deleted = await getDeletedIdsTx(tx);
  deleted[id] = now;
  tx.objectStore(STORE_ATTACHMENTS).delete(id);
  tx.objectStore(STORE_META).put({key: 'deletedIds', value: pruneTombstones(deleted)});
  await txDone(tx);
}

export async function savePhotoMonth(month: PhotoMonth): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_PHOTO_MONTHS, 'readwrite');
  tx.objectStore(STORE_PHOTO_MONTHS).put(month);
  await txDone(tx);
}

export async function deletePhotoMonthCascade(monthId: string): Promise<void> {
  const db = await openDb();
  const now = new Date().toISOString();
  const tx = db.transaction([STORE_PHOTO_MONTHS, STORE_PHOTOS, STORE_META], 'readwrite');
  const deleted = await getDeletedIdsTx(tx);
  deleted[monthId] = now;
  tx.objectStore(STORE_PHOTO_MONTHS).delete(monthId);

  const phKeys = await reqToPromise<IDBValidKey[]>(
    tx.objectStore(STORE_PHOTOS).index('by_month').getAllKeys(monthId),
  );
  for (const key of phKeys) {
    tx.objectStore(STORE_PHOTOS).delete(key);
    deleted[String(key)] = now;
  }

  tx.objectStore(STORE_META).put({key: 'deletedIds', value: pruneTombstones(deleted)});
  await txDone(tx);
}

export async function savePhoto(photo: PhotoRecord): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_PHOTOS, 'readwrite');
  tx.objectStore(STORE_PHOTOS).put(photo);
  await txDone(tx);
}

export async function deletePhoto(id: string): Promise<void> {
  const db = await openDb();
  const now = new Date().toISOString();
  const tx = db.transaction([STORE_PHOTOS, STORE_META], 'readwrite');
  const deleted = await getDeletedIdsTx(tx);
  deleted[id] = now;
  tx.objectStore(STORE_PHOTOS).delete(id);
  tx.objectStore(STORE_META).put({key: 'deletedIds', value: pruneTombstones(deleted)});
  await txDone(tx);
}

export async function saveFieldNote(note: FieldNote): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_FIELD_NOTES, 'readwrite');
  tx.objectStore(STORE_FIELD_NOTES).put(note);
  await txDone(tx);
}

export async function deleteFieldNote(id: string): Promise<void> {
  const db = await openDb();
  const now = new Date().toISOString();
  const tx = db.transaction([STORE_FIELD_NOTES, STORE_META], 'readwrite');
  const deleted = await getDeletedIdsTx(tx);
  deleted[id] = now;
  tx.objectStore(STORE_FIELD_NOTES).delete(id);
  tx.objectStore(STORE_META).put({key: 'deletedIds', value: pruneTombstones(deleted)});
  await txDone(tx);
}

export async function saveCatalog(catalog: CatalogData): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_META, 'readwrite');
  tx.objectStore(STORE_META).put({key: 'catalog', value: catalog});
  await txDone(tx);
}

export async function saveSettings(settings: InstitutionalSettings): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE_META, 'readwrite');
  tx.objectStore(STORE_META).put({key: 'settings', value: settings});
  await txDone(tx);
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], {type: mimeType});
}

function detectDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Navegador';
  const ua = navigator.userAgent;
  if (/android/i.test(ua)) return 'Android (APK / Móvil)';
  if (/iphone|ipad|ipod/i.test(ua)) return 'iPhone / iPad';
  if (/windows/i.test(ua)) return 'PC Windows';
  if (/macintosh|mac os x/i.test(ua)) return 'Mac';
  return 'Escritorio';
}

export async function exportBackupPayload(): Promise<BackupPayload> {
  const data = await loadAllData();
  const serializedAttachments: SerializedAttachment[] = await Promise.all(
    data.attachments.map(async (att) => {
      const {blob, ...meta} = att;
      return {
        ...meta,
        base64Data: await blobToBase64(blob),
      };
    }),
  );

  const serializedPhotos: SerializedPhotoRecord[] = await Promise.all(
    data.photos.map(async (ph) => {
      const {blob, ...meta} = ph;
      return {
        ...meta,
        base64Data: await blobToBase64(blob),
      };
    }),
  );

  return {
    version: 4,
    exportedAt: new Date().toISOString(),
    app: 'LIBRO DE OBRA',
    works: data.works,
    documents: data.documents,
    attachments: serializedAttachments,
    photoMonths: data.photoMonths,
    photos: serializedPhotos,
    fieldNotes: data.fieldNotes,
    deletedIds: pruneTombstones(data.deletedIds),
    deviceLabel: detectDeviceLabel(),
    catalog: data.catalog,
    settings: data.settings,
  };
}

function mergeById<T extends {id: string}>(
  localList: T[],
  remoteList: T[],
  getTimestamp: (item: T) => string,
  deletedIds: Record<string, string>,
): T[] {
  const map = new Map<string, T>();
  for (const item of [...localList, ...remoteList]) {
    const delIso = deletedIds[item.id];
    const itemIso = getTimestamp(item);
    if (delIso && delIso >= itemIso) continue;

    const existing = map.get(item.id);
    if (!existing) {
      map.set(item.id, item);
    } else if (itemIso >= getTimestamp(existing)) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values());
}

/** Merges local & remote Drive payloads by record timestamp while respecting deletion tombstones */
export function mergeBackupPayloads(
  local: BackupPayload,
  remote: BackupPayload,
  options?: {preferLocalSettings?: boolean},
): {merged: BackupPayload; localNeedsUpload: boolean; remoteChanged: boolean} {
  const deletedIds: Record<string, string> = {};
  for (const [id, iso] of Object.entries(local.deletedIds || {})) {
    deletedIds[id] = iso;
  }
  for (const [id, iso] of Object.entries(remote.deletedIds || {})) {
    if (!deletedIds[id] || iso > deletedIds[id]) {
      deletedIds[id] = iso;
    }
  }

  const getWorkTs = (w: Work) => w.updatedAt || w.createdAt || '';
  const getDocTs = (d: DocRecord) => d.updatedAt || d.createdAt || '';
  const getAttTs = (a: SerializedAttachment) => a.uploadedAt || '';
  const getMonthTs = (m: PhotoMonth) => m.createdAt || '';
  const getPhotoTs = (p: SerializedPhotoRecord) => p.capturedAt || '';
  const getNoteTs = (n: FieldNote) => n.updatedAt || n.createdAt || '';

  const works = mergeById(local.works || [], remote.works || [], getWorkTs, deletedIds);
  const documents = mergeById(local.documents || [], remote.documents || [], getDocTs, deletedIds);
  const attachments = mergeById(local.attachments || [], remote.attachments || [], getAttTs, deletedIds);
  const photoMonths = mergeById(local.photoMonths || [], remote.photoMonths || [], getMonthTs, deletedIds);
  const photos = mergeById(local.photos || [], remote.photos || [], getPhotoTs, deletedIds);
  const fieldNotes = mergeById(local.fieldNotes || [], remote.fieldNotes || [], getNoteTs, deletedIds);

  const localCatTs = local.catalog?.updatedAt || '';
  const remoteCatTs = remote.catalog?.updatedAt || '';
  const catalog = remoteCatTs >= localCatTs ? remote.catalog || local.catalog : local.catalog;

  const settings = options?.preferLocalSettings
    ? local.settings || remote.settings
    : (remote.exportedAt || '') >= (local.exportedAt || '')
      ? remote.settings || local.settings
      : local.settings;

  const merged: BackupPayload = {
    version: 4,
    exportedAt: new Date().toISOString(),
    app: 'LIBRO DE OBRA',
    works,
    documents,
    attachments,
    photoMonths,
    photos,
    fieldNotes,
    deletedIds: pruneTombstones(deletedIds),
    deviceLabel: detectDeviceLabel(),
    catalog,
    settings,
  };

  const diffNeedsPush = <T extends {id: string}>(
    mergedList: T[],
    targetList: T[],
    getTs: (item: T) => string,
  ): boolean => {
    const targetMap = new Map(targetList.map((item) => [item.id, item]));
    for (const item of mergedList) {
      const existing = targetMap.get(item.id);
      if (!existing) return true;
      if (getTs(item) > getTs(existing)) return true;
    }
    return false;
  };

  const remoteList = remote.works || [];
  const localList = local.works || [];

  const localNeedsUpload =
    diffNeedsPush(works, remoteList, getWorkTs) ||
    diffNeedsPush(documents, remote.documents || [], getDocTs) ||
    diffNeedsPush(attachments, remote.attachments || [], getAttTs) ||
    diffNeedsPush(photoMonths, remote.photoMonths || [], getMonthTs) ||
    diffNeedsPush(photos, remote.photos || [], getPhotoTs) ||
    diffNeedsPush(fieldNotes, remote.fieldNotes || [], getNoteTs) ||
    localCatTs > remoteCatTs ||
    Object.entries(local.deletedIds || {}).some(([id, iso]) => {
      const rDel = remote.deletedIds?.[id];
      return !rDel || iso > rDel;
    }) ||
    works.length !== remoteList.length ||
    documents.length !== (remote.documents || []).length ||
    attachments.length !== (remote.attachments || []).length ||
    photoMonths.length !== (remote.photoMonths || []).length ||
    photos.length !== (remote.photos || []).length ||
    fieldNotes.length !== (remote.fieldNotes || []).length;

  const remoteChanged =
    diffNeedsPush(works, localList, getWorkTs) ||
    diffNeedsPush(documents, local.documents || [], getDocTs) ||
    diffNeedsPush(attachments, local.attachments || [], getAttTs) ||
    diffNeedsPush(photoMonths, local.photoMonths || [], getMonthTs) ||
    diffNeedsPush(photos, local.photos || [], getPhotoTs) ||
    diffNeedsPush(fieldNotes, local.fieldNotes || [], getNoteTs) ||
    remoteCatTs > localCatTs ||
    Object.entries(remote.deletedIds || {}).some(([id, iso]) => {
      const lDel = local.deletedIds?.[id];
      return !lDel || iso > lDel;
    }) ||
    works.length !== localList.length ||
    documents.length !== (local.documents || []).length ||
    attachments.length !== (local.attachments || []).length ||
    photoMonths.length !== (local.photoMonths || []).length ||
    photos.length !== (local.photos || []).length ||
    fieldNotes.length !== (local.fieldNotes || []).length;

  return {merged, localNeedsUpload, remoteChanged};
}

export async function restoreBackupPayload(payload: BackupPayload): Promise<void> {
  if (!payload || payload.app !== 'LIBRO DE OBRA' || !Array.isArray(payload.works)) {
    throw new Error('El archivo de copia de seguridad no tiene un formato válido.');
  }

  const db = await openDb();
  const tx = db.transaction(
    [
      STORE_WORKS,
      STORE_DOCS,
      STORE_ATTACHMENTS,
      STORE_PHOTO_MONTHS,
      STORE_PHOTOS,
      STORE_FIELD_NOTES,
      STORE_META,
    ],
    'readwrite',
  );
  tx.objectStore(STORE_WORKS).clear();
  tx.objectStore(STORE_DOCS).clear();
  tx.objectStore(STORE_ATTACHMENTS).clear();
  tx.objectStore(STORE_PHOTO_MONTHS).clear();
  tx.objectStore(STORE_PHOTOS).clear();
  tx.objectStore(STORE_FIELD_NOTES).clear();

  for (const work of payload.works) {
    tx.objectStore(STORE_WORKS).put(work);
  }
  for (const doc of payload.documents || []) {
    tx.objectStore(STORE_DOCS).put(doc);
  }
  for (const att of payload.attachments || []) {
    const {base64Data, ...meta} = att;
    tx.objectStore(STORE_ATTACHMENTS).put({
      ...meta,
      blob: base64ToBlob(base64Data, meta.mimeType || 'application/octet-stream'),
    });
  }
  for (const month of payload.photoMonths || []) {
    tx.objectStore(STORE_PHOTO_MONTHS).put(month);
  }
  for (const ph of payload.photos || []) {
    const {base64Data, ...meta} = ph;
    tx.objectStore(STORE_PHOTOS).put({
      ...meta,
      blob: base64ToBlob(base64Data, meta.mimeType || 'image/jpeg'),
    });
  }
  for (const note of payload.fieldNotes || []) {
    tx.objectStore(STORE_FIELD_NOTES).put(note);
  }
  if (payload.catalog) {
    tx.objectStore(STORE_META).put({key: 'catalog', value: payload.catalog});
  }
  if (payload.settings) {
    tx.objectStore(STORE_META).put({key: 'settings', value: payload.settings});
  }
  tx.objectStore(STORE_META).put({
    key: 'deletedIds',
    value: pruneTombstones(payload.deletedIds || {}),
  });
  tx.objectStore(STORE_META).put({key: 'initialized', value: true});

  await txDone(tx);
}
