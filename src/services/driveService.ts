import type {BackupPayload, Work} from '../types/domain';

const DRIVE_API = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3';

export const ROOT_FOLDER_NAME = 'LIBRO DE OBRA';
export const SNAPSHOT_FILENAME = 'datos_libro_obra.json';

export class DriveAuthError extends Error {
  constructor(message = 'La sesión de Google Drive venció. Vuelva a iniciar sesión.') {
    super(message);
    this.name = 'DriveAuthError';
  }
}

export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
  parents?: string[];
  folderPath?: string;
}

function sanitizeDriveName(name: string): string {
  return name.replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 90);
}

function escapeQueryValue(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

async function driveFetch(
  url: string,
  token: string,
  options: RequestInit = {},
): Promise<Response> {
  const headers = new Headers(options.headers);
  headers.set('Authorization', `Bearer ${token}`);
  const res = await fetch(url, {...options, headers});
  if (res.status === 401) {
    throw new DriveAuthError();
  }
  return res;
}

async function findFolder(
  token: string,
  name: string,
  parentId?: string,
): Promise<{id: string; name: string; webViewLink?: string} | null> {
  const qParts = [
    `mimeType = 'application/vnd.google-apps.folder'`,
    `name = '${escapeQueryValue(name)}'`,
    `trashed = false`,
  ];
  if (parentId) {
    qParts.push(`'${parentId}' in parents`);
  }
  const url = `${DRIVE_API}/files?q=${encodeURIComponent(
    qParts.join(' and '),
  )}&fields=files(id,name,webViewLink)&pageSize=10`;
  const res = await driveFetch(url, token);
  if (!res.ok) {
    throw new Error(`No se pudo consultar carpetas en Google Drive (${res.status}).`);
  }
  const data = (await res.json()) as {
    files?: Array<{id: string; name: string; webViewLink?: string}>;
  };
  return data.files?.[0] ?? null;
}

async function createFolder(
  token: string,
  name: string,
  parentId?: string,
): Promise<{id: string; name: string; webViewLink?: string}> {
  const meta: Record<string, unknown> = {
    name,
    mimeType: 'application/vnd.google-apps.folder',
  };
  if (parentId) {
    meta.parents = [parentId];
  }
  const res = await driveFetch(`${DRIVE_API}/files?fields=id,name,webViewLink`, token, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(meta),
  });
  if (!res.ok) {
    throw new Error(`No se pudo crear la carpeta "${name}" en Google Drive (${res.status}).`);
  }
  return (await res.json()) as {id: string; name: string; webViewLink?: string};
}

export async function ensureRootFolder(
  token: string,
): Promise<{id: string; name: string; webViewLink?: string}> {
  const existing = await findFolder(token, ROOT_FOLDER_NAME);
  if (existing) return existing;
  return createFolder(token, ROOT_FOLDER_NAME);
}

export async function ensureSubfolder(
  token: string,
  parentId: string,
  name: string,
): Promise<{id: string; name: string; webViewLink?: string}> {
  const safeName = sanitizeDriveName(name);
  const existing = await findFolder(token, safeName, parentId);
  if (existing) return existing;
  return createFolder(token, safeName, parentId);
}

export async function ensureWorkFolders(
  token: string,
  rootFolderId: string,
  work: Work,
): Promise<{workFolderId: string; docsFolderId: string; attachmentsFolderId: string}> {
  const obrasFolder = await ensureSubfolder(token, rootFolderId, 'Obras');
  const workFolderName = sanitizeDriveName(`${work.code || 'OBRA'} - ${work.name || 'Sin nombre'}`);
  const workFolder = await ensureSubfolder(token, obrasFolder.id, workFolderName);
  const [docsFolder, attachmentsFolder] = await Promise.all([
    ensureSubfolder(token, workFolder.id, 'Documentos_Word'),
    ensureSubfolder(token, workFolder.id, 'Adjuntos'),
  ]);
  return {
    workFolderId: workFolder.id,
    docsFolderId: docsFolder.id,
    attachmentsFolderId: attachmentsFolder.id,
  };
}

export async function ensurePhotoMonthFolder(
  token: string,
  rootFolderId: string,
  work: Work,
  yearMonth: string,
  monthLabel: string,
): Promise<string> {
  const {workFolderId} = await ensureWorkFolders(token, rootFolderId, work);
  const photoRoot = await ensureSubfolder(token, workFolderId, 'Registro_Fotografico');
  const monthFolder = await ensureSubfolder(token, photoRoot.id, `${yearMonth} - ${monthLabel}`);
  return monthFolder.id;
}

export async function findFileByNameInFolder(
  token: string,
  folderId: string,
  fileName: string,
): Promise<DriveFileItem | null> {
  const q = `'${folderId}' in parents and name = '${escapeQueryValue(fileName)}' and trashed = false`;
  const url = `${DRIVE_API}/files?q=${encodeURIComponent(
    q,
  )}&fields=files(id,name,mimeType,size,modifiedTime,webViewLink,parents)&pageSize=5`;
  const res = await driveFetch(url, token);
  if (!res.ok) {
    throw new Error(`Error al buscar "${fileName}" en Google Drive (${res.status}).`);
  }
  const data = (await res.json()) as {files?: DriveFileItem[]};
  return data.files?.[0] ?? null;
}

export async function uploadBlobToDrive(
  token: string,
  blob: Blob,
  fileName: string,
  mimeType: string,
  folderId: string,
  existingFileId?: string,
): Promise<DriveFileItem> {
  const metadata: Record<string, unknown> = {
    name: fileName,
    mimeType,
  };
  if (!existingFileId) {
    metadata.parents = [folderId];
  }

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], {type: 'application/json'}),
  );
  form.append('file', blob, fileName);

  const url = existingFileId
    ? `${DRIVE_UPLOAD_API}/files/${existingFileId}?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink,parents`
    : `${DRIVE_UPLOAD_API}/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink,parents`;

  const res = await driveFetch(url, token, {
    method: existingFileId ? 'PATCH' : 'POST',
    body: form,
  });
  if (!res.ok) {
    throw new Error(`No se pudo subir "${fileName}" a Google Drive (${res.status}).`);
  }
  return (await res.json()) as DriveFileItem;
}

export async function downloadDriveFileBlob(token: string, fileId: string): Promise<Blob> {
  const res = await driveFetch(`${DRIVE_API}/files/${fileId}?alt=media`, token);
  if (!res.ok) {
    throw new Error(`No se pudo descargar el archivo desde Google Drive (${res.status}).`);
  }
  return res.blob();
}

export async function deleteDriveFile(token: string, fileId: string): Promise<void> {
  const res = await driveFetch(`${DRIVE_API}/files/${fileId}`, token, {
    method: 'DELETE',
  });
  if (!res.ok && res.status !== 204) {
    throw new Error(`No se pudo eliminar el archivo de Google Drive (${res.status}).`);
  }
}

export async function listFolderContents(
  token: string,
  folderId: string,
): Promise<DriveFileItem[]> {
  const q = `'${folderId}' in parents and trashed = false`;
  const url = `${DRIVE_API}/files?q=${encodeURIComponent(
    q,
  )}&fields=files(id,name,mimeType,size,modifiedTime,webViewLink,parents)&orderBy=folder,modifiedTime desc&pageSize=100`;
  const res = await driveFetch(url, token);
  if (!res.ok) {
    throw new Error(`No se pudo listar el contenido de Google Drive (${res.status}).`);
  }
  const data = (await res.json()) as {files?: DriveFileItem[]};
  return data.files ?? [];
}

/** Recursively collects all non-folder files created by the app inside LIBRO DE OBRA */
export async function listAllAppFiles(
  token: string,
  rootFolderId: string,
): Promise<DriveFileItem[]> {
  const collected: DriveFileItem[] = [];

  const walk = async (folderId: string, pathPrefix: string, depth: number) => {
    if (depth > 4) return;
    const items = await listFolderContents(token, folderId);
    for (const item of items) {
      if (item.mimeType === 'application/vnd.google-apps.folder') {
        await walk(item.id, pathPrefix ? `${pathPrefix} / ${item.name}` : item.name, depth + 1);
      } else {
        collected.push({
          ...item,
          folderPath: pathPrefix || ROOT_FOLDER_NAME,
        });
      }
    }
  };

  await walk(rootFolderId, ROOT_FOLDER_NAME, 0);
  return collected.sort((a, b) =>
    (b.modifiedTime || '').localeCompare(a.modifiedTime || ''),
  );
}

export async function saveSnapshotToDrive(
  token: string,
  rootFolderId: string,
  payload: BackupPayload,
  existingFileId?: string,
): Promise<DriveFileItem> {
  const blob = new Blob([JSON.stringify(payload)], {type: 'application/json'});
  return uploadBlobToDrive(
    token,
    blob,
    SNAPSHOT_FILENAME,
    'application/json',
    rootFolderId,
    existingFileId,
  );
}

export async function loadSnapshotFromDrive(
  token: string,
  rootFolderId: string,
): Promise<{file: DriveFileItem; payload: BackupPayload} | null> {
  const file = await findFileByNameInFolder(token, rootFolderId, SNAPSHOT_FILENAME);
  if (!file) return null;
  const blob = await downloadDriveFileBlob(token, file.id);
  const text = await blob.text();
  const payload = JSON.parse(text) as BackupPayload;
  return {file, payload};
}

export async function getDriveFileMetadata(
  token: string,
  fileId: string,
): Promise<DriveFileItem | null> {
  const res = await driveFetch(
    `${DRIVE_API}/files/${fileId}?fields=id,name,modifiedTime,size,trashed`,
    token,
  );
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`Error al verificar cambios en Google Drive (${res.status}).`);
  }
  const item = (await res.json()) as DriveFileItem & {trashed?: boolean};
  if (item.trashed) return null;
  return item;
}

export async function saveTimestampedBackupToDrive(
  token: string,
  rootFolderId: string,
  payload: BackupPayload,
): Promise<DriveFileItem> {
  const backupsFolder = await ensureSubfolder(token, rootFolderId, 'Respaldos');
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const filename = `RESPALDO_LIBRO_DE_OBRA_${stamp}.json`;
  const blob = new Blob([JSON.stringify(payload)], {type: 'application/json'});
  return uploadBlobToDrive(token, blob, filename, 'application/json', backupsFolder.id);
}
