import {useCallback, useEffect, useRef, useState} from 'react';
import {
  Building2,
  Cloud,
  FileSpreadsheet,
  HardDrive,
  Loader2,
  LogOut,
  Menu,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import type {User} from 'firebase/auth';
import {
  clearCachedToken,
  googleSignIn,
  initAuth,
  logoutGoogle,
} from './lib/firebaseAuth';
import {
  type DriveFileItem,
  deleteDriveFile,
  ensurePhotoMonthFolder,
  ensureRootFolder,
  ensureSubfolder,
  ensureWorkFolders,
  findFileByNameInFolder,
  getDriveFileMetadata,
  loadSnapshotFromDrive,
  saveSnapshotToDrive,
  saveTimestampedBackupToDrive,
  uploadBlobToDrive,
} from './services/driveService';
import {
  deleteAttachment,
  deleteDocumentCascade,
  deleteFieldNote,
  deletePhoto,
  deletePhotoMonthCascade,
  deleteWorkCascade,
  exportBackupPayload,
  initializeDatabase,
  loadAllData,
  mergeBackupPayloads,
  restoreBackupPayload,
  saveAttachment,
  saveCatalog,
  saveDocument,
  saveFieldNote,
  savePhoto,
  savePhotoMonth,
  saveSettings,
  saveWork,
  setActiveUserDatabase,
} from './db/indexedDb';
import {DEFAULT_CATALOG, DEFAULT_SETTINGS} from './data/defaultCatalog';
import {exportBookCoverToDocx, exportDocumentToDocx} from './services/docxExport';
import {buildCatalogExcelBlob} from './services/excelCatalog';
import type {
  AttachmentRecord,
  BackupPayload,
  CatalogData,
  DocRecord,
  DocumentTemplate,
  FieldNote,
  InstitutionalSettings,
  MainRoute,
  PhotoMonth,
  PhotoRecord,
  Work,
  WorkStatus,
} from './types/domain';
import {ObrasView} from './components/ObrasView';
import {WorkWorkspace} from './components/WorkWorkspace';
import {WorkFormModal} from './components/WorkFormModal';
import {RichDocumentEditor} from './components/RichDocumentEditor';
import {CatalogExcelView} from './components/CatalogExcelView';
import {BackupSettingsView, type SyncStatusState} from './components/BackupSettingsView';
import {GoogleDriveView} from './components/GoogleDriveView';
import {MasterAdminView} from './components/MasterAdminView';
import {
  BlockedAccountScreen,
  UpdateNoticeBannerAndModal,
} from './components/UpdateNoticeModal';
import {SignedOutLanding} from './components/SignedOutLanding';
import {ConfirmDialog} from './components/ConfirmDialog';
import {OfflineBanner, PWAInstallButton} from './components/PWAInstallButton';
import {formatDateTimeES} from './utils/format';
import {
  APP_VERSION,
  detectDevicePlatformLabel,
  isMasterAdminUser,
} from './config/appVersion';
import {
  ensureMasterAdminRecord,
  registerOrHeartbeatDevice,
  subscribeReleaseConfig,
  type ReleaseConfigData,
} from './services/firestoreAdmin';

export default function App() {
  // Google Auth & Drive session state (access token kept in memory only)
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // User's own Google Drive folder state
  const [rootFolderId, setRootFolderId] = useState<string | null>(null);
  const [rootFolderUrl, setRootFolderUrl] = useState<string | undefined>(undefined);
  const [snapshotFileId, setSnapshotFileId] = useState<string | null>(null);
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const [syncingDrive, setSyncingDrive] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatusState>('idle');
  const [driveRefreshTrigger, setDriveRefreshTrigger] = useState(0);

  // Master admin & centralized update control state (Firestore)
  const [releaseConfig, setReleaseConfig] = useState<ReleaseConfigData | null>(null);
  const [accessStatus, setAccessStatus] = useState<'active' | 'blocked'>('active');

  // Refs to avoid stale closures during background/event-driven two-way sync
  const tokenRef = useRef<string | null>(null);
  const rootFolderIdRef = useRef<string | null>(null);
  const snapshotFileIdRef = useRef<string | null>(null);
  const lastRemoteModifiedRef = useRef<string | null>(null);
  const isSyncInFlightRef = useRef(false);
  const pendingLocalUploadRef = useRef(false);
  const pendingSettingsPushRef = useRef(false);
  const queuedResyncRef = useRef(false);
  const syncTimerRef = useRef<number | null>(null);

  useEffect(() => {
    tokenRef.current = token;
  }, [token]);
  useEffect(() => {
    rootFolderIdRef.current = rootFolderId;
  }, [rootFolderId]);
  useEffect(() => {
    snapshotFileIdRef.current = snapshotFileId;
  }, [snapshotFileId]);

  // Domain data state (isolated per user UID in IndexedDB)
  const [loading, setLoading] = useState(false);
  const [works, setWorks] = useState<Work[]>([]);
  const [documents, setDocuments] = useState<DocRecord[]>([]);
  const [attachments, setAttachments] = useState<AttachmentRecord[]>([]);
  const [photoMonths, setPhotoMonths] = useState<PhotoMonth[]>([]);
  const [photos, setPhotos] = useState<PhotoRecord[]>([]);
  const [fieldNotes, setFieldNotes] = useState<FieldNote[]>([]);
  const [catalog, setCatalog] = useState<CatalogData>(DEFAULT_CATALOG);
  const [settings, setSettings] = useState<InstitutionalSettings>(DEFAULT_SETTINGS);

  const [route, setRoute] = useState<MainRoute>('obras');
  const [selectedWorkId, setSelectedWorkId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Modals & editors
  const [workModalOpen, setWorkModalOpen] = useState(false);
  const [editingWork, setEditingWork] = useState<Work | null>(null);
  const [editorState, setEditorState] = useState<{
    work: Work;
    doc: DocRecord;
    templates: DocumentTemplate[];
  } | null>(null);

  // Confirmation dialogs
  const [confirmDeleteWork, setConfirmDeleteWork] = useState<Work | null>(null);
  const [confirmDeleteDoc, setConfirmDeleteDoc] = useState<DocRecord | null>(null);
  const [confirmDeleteAtt, setConfirmDeleteAtt] = useState<AttachmentRecord | null>(null);
  const [confirmDeletePhotoMonth, setConfirmDeletePhotoMonth] = useState<PhotoMonth | null>(null);
  const [confirmDeletePhoto, setConfirmDeletePhoto] = useState<PhotoRecord | null>(null);
  const [confirmDeleteFieldNote, setConfirmDeleteFieldNote] = useState<FieldNote | null>(null);
  const [confirmDeleteDriveFile, setConfirmDeleteDriveFile] = useState<DriveFileItem | null>(null);
  const [confirmDriveSave, setConfirmDriveSave] = useState(false);
  const [confirmDriveRestore, setConfirmDriveRestore] = useState(false);

  const [toast, setToast] = useState<string>('');

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? '' : curr)), 3800);
  };

  const handleAuthExpired = () => {
    clearCachedToken();
    setToken(null);
    setNeedsAuth(true);
    setAuthNotice(
      'Tu sesión de Google Drive venció o se revocó el permiso. Vuelve a iniciar sesión para continuar sincronizando.',
    );
  };

  const initializeUserWorkspace = async (signedInUser: User, accessToken: string) => {
    setLoading(true);
    try {
      setActiveUserDatabase(signedInUser.uid);
      const localData = await initializeDatabase();
      setWorks(localData.works);
      setDocuments(localData.documents);
      setAttachments(localData.attachments);
      setPhotoMonths(localData.photoMonths);
      setPhotos(localData.photos);
      setFieldNotes(localData.fieldNotes);
      setCatalog(localData.catalog);
      setSettings(localData.settings);

      // Connect to the signed-in user's own Google Drive root folder
      const folder = await ensureRootFolder(accessToken);
      setRootFolderId(folder.id);
      rootFolderIdRef.current = folder.id;
      setRootFolderUrl(folder.webViewLink);

      // Merge existing local data with user's Google Drive snapshot so PC & Android stay linked
      const remote = await loadSnapshotFromDrive(accessToken, folder.id);
      const localPayload = await exportBackupPayload();
      const hasLocalData =
        localPayload.works.length > 0 ||
        localPayload.documents.length > 0 ||
        (localPayload.photoMonths || []).length > 0 ||
        (localPayload.photos || []).length > 0 ||
        (localPayload.fieldNotes || []).length > 0;

      if (remote) {
        setSnapshotFileId(remote.file.id);
        snapshotFileIdRef.current = remote.file.id;
        lastRemoteModifiedRef.current = remote.file.modifiedTime || null;

        const {merged, localNeedsUpload, remoteChanged} = mergeBackupPayloads(
          localPayload,
          remote.payload,
        );

        if (remoteChanged) {
          await restoreBackupPayload(merged);
          const refreshed = await loadAllData();
          setWorks(refreshed.works);
          setDocuments(refreshed.documents);
          setAttachments(refreshed.attachments);
          setPhotoMonths(refreshed.photoMonths);
          setPhotos(refreshed.photos);
          setFieldNotes(refreshed.fieldNotes);
          setCatalog(refreshed.catalog);
          setSettings(refreshed.settings);
          notify(
            hasLocalData
              ? 'Datos sincronizados y actualizados desde tu Google Drive.'
              : `Se recuperaron ${refreshed.works.length} obra(s) desde tu Google Drive.`,
          );
        }

        if (localNeedsUpload) {
          const saved = await saveSnapshotToDrive(
            accessToken,
            folder.id,
            merged,
            remote.file.id,
          );
          setSnapshotFileId(saved.id);
          snapshotFileIdRef.current = saved.id;
          lastRemoteModifiedRef.current = saved.modifiedTime || null;
          setLastSyncAt(saved.modifiedTime || new Date().toISOString());
        } else {
          setLastSyncAt(remote.file.modifiedTime || remote.payload.exportedAt || null);
        }
        setSyncStatus('synced');
      } else if (hasLocalData) {
        const saved = await saveSnapshotToDrive(accessToken, folder.id, localPayload);
        setSnapshotFileId(saved.id);
        snapshotFileIdRef.current = saved.id;
        lastRemoteModifiedRef.current = saved.modifiedTime || null;
        setLastSyncAt(saved.modifiedTime || new Date().toISOString());
        setSyncStatus('synced');
      } else {
        setSnapshotFileId(null);
        snapshotFileIdRef.current = null;
        lastRemoteModifiedRef.current = null;
        setSyncStatus('idle');
      }
      setDriveRefreshTrigger((v) => v + 1);
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'DriveAuthError') {
        handleAuthExpired();
        return;
      }
      console.error('Error initializing workspace:', err);
      setSyncStatus(navigator.onLine ? 'error' : 'offline');
      notify('No se pudo conectar momentáneamente con Google Drive.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      },
    );
    return unsubscribe;
  }, []);

  // Subscribe to central release config & register device heartbeat once authenticated
  const authUid = user?.uid;
  const authEmailVerified = Boolean(user?.emailVerified);
  useEffect(() => {
    if (!user || !authUid || !authEmailVerified || needsAuth) return;

    const unsubscribeRelease = subscribeReleaseConfig(
      (cfg) => setReleaseConfig(cfg),
      () => {},
    );

    const runChecks = async () => {
      try {
        if (isMasterAdminUser(user)) {
          await ensureMasterAdminRecord(user);
        }
        const status = await registerOrHeartbeatDevice(user, detectDevicePlatformLabel());
        setAccessStatus(status);
      } catch (err) {
        console.error('Central admin sync failed:', err);
      }
    };
    void runChecks();

    return () => {
      unsubscribeRelease();
    };
  }, [user, authUid, authEmailVerified, needsAuth]);

  const handleLogin = async () => {
    setIsSigningIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      setUser(result.user);
      setToken(result.accessToken);
      setNeedsAuth(false);
      setSelectedWorkId(null);
      setRoute('obras');
      await initializeUserWorkspace(result.user, result.accessToken);
    } catch (err: unknown) {
      console.error('Sign in failed:', err);
      setAuthNotice(
        'No se completó el inicio de sesión con Google. Permite las ventanas emergentes e intenta nuevamente.',
      );
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleLogout = async () => {
    if (syncTimerRef.current) {
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    pendingLocalUploadRef.current = false;
    pendingSettingsPushRef.current = false;
    queuedResyncRef.current = false;
    lastRemoteModifiedRef.current = null;
    tokenRef.current = null;
    rootFolderIdRef.current = null;
    snapshotFileIdRef.current = null;
    await logoutGoogle();
    setUser(null);
    setToken(null);
    setRootFolderId(null);
    setRootFolderUrl(undefined);
    setSnapshotFileId(null);
    setLastSyncAt(null);
    setSyncStatus('idle');
    setSelectedWorkId(null);
    setWorks([]);
    setDocuments([]);
    setAttachments([]);
    setPhotoMonths([]);
    setPhotos([]);
    setFieldNotes([]);
    setReleaseConfig(null);
    setAccessStatus('active');
    setNeedsAuth(true);
    setAuthNotice(null);
  };

  const refreshData = useCallback(async () => {
    const data = await loadAllData();
    setWorks(data.works);
    setDocuments(data.documents);
    setAttachments(data.attachments);
    setPhotoMonths(data.photoMonths);
    setPhotos(data.photos);
    setFieldNotes(data.fieldNotes);
    setCatalog(data.catalog);
    setSettings(data.settings);
  }, []);

  const runTwoWaySync = useCallback(
    async (reason: 'auto' | 'manual' | 'push' = 'auto') => {
      const activeToken = tokenRef.current;
      const activeFolderId = rootFolderIdRef.current;
      if (!activeToken || !activeFolderId) return;

      if (!navigator.onLine) {
        if (reason === 'push') {
          pendingLocalUploadRef.current = true;
        }
        setSyncStatus('offline');
        return;
      }

      if (isSyncInFlightRef.current) {
        if (reason === 'push') pendingLocalUploadRef.current = true;
        queuedResyncRef.current = true;
        return;
      }

      isSyncInFlightRef.current = true;
      setSyncingDrive(true);
      setSyncStatus('syncing');

      try {
        const currentFileId = snapshotFileIdRef.current;
        if (
          currentFileId &&
          reason === 'auto' &&
          !pendingLocalUploadRef.current &&
          !pendingSettingsPushRef.current
        ) {
          const meta = await getDriveFileMetadata(activeToken, currentFileId);
          if (!meta) {
            setSnapshotFileId(null);
            snapshotFileIdRef.current = null;
            lastRemoteModifiedRef.current = null;
          } else if (meta.modifiedTime && meta.modifiedTime === lastRemoteModifiedRef.current) {
            setSyncStatus('synced');
            return;
          }
        }

        const localPayload = await exportBackupPayload();
        const remote = await loadSnapshotFromDrive(activeToken, activeFolderId);

        if (remote) {
          setSnapshotFileId(remote.file.id);
          snapshotFileIdRef.current = remote.file.id;
          lastRemoteModifiedRef.current = remote.file.modifiedTime || null;

          const {merged, localNeedsUpload, remoteChanged} = mergeBackupPayloads(
            localPayload,
            remote.payload,
            {preferLocalSettings: pendingSettingsPushRef.current},
          );

          if (remoteChanged) {
            await restoreBackupPayload(merged);
            await refreshData();
            if (reason === 'auto') {
              notify('Datos actualizados desde tu otro dispositivo.');
            }
          }

          if (
            localNeedsUpload ||
            pendingLocalUploadRef.current ||
            pendingSettingsPushRef.current
          ) {
            const saved = await saveSnapshotToDrive(
              activeToken,
              activeFolderId,
              merged,
              remote.file.id,
            );
            setSnapshotFileId(saved.id);
            snapshotFileIdRef.current = saved.id;
            lastRemoteModifiedRef.current = saved.modifiedTime || null;
            setLastSyncAt(saved.modifiedTime || new Date().toISOString());
            setDriveRefreshTrigger((v) => v + 1);
            pendingLocalUploadRef.current = false;
            pendingSettingsPushRef.current = false;
            if (reason === 'manual') {
              notify('Cambios sincronizados con Google Drive.');
            }
          } else {
            setLastSyncAt(remote.file.modifiedTime || remote.payload.exportedAt || null);
            if (reason === 'manual') {
              notify(
                remoteChanged
                  ? 'Datos actualizados desde Google Drive.'
                  : 'Tus datos ya están al día en PC y móvil.',
              );
            }
          }
          setSyncStatus('synced');
        } else {
          const hasLocalData =
            localPayload.works.length > 0 ||
            localPayload.documents.length > 0 ||
            (localPayload.photoMonths || []).length > 0 ||
            (localPayload.photos || []).length > 0 ||
            (localPayload.fieldNotes || []).length > 0;
          if (
            hasLocalData ||
            pendingLocalUploadRef.current ||
            pendingSettingsPushRef.current ||
            reason === 'manual'
          ) {
            const saved = await saveSnapshotToDrive(
              activeToken,
              activeFolderId,
              localPayload,
            );
            setSnapshotFileId(saved.id);
            snapshotFileIdRef.current = saved.id;
            lastRemoteModifiedRef.current = saved.modifiedTime || null;
            setLastSyncAt(saved.modifiedTime || new Date().toISOString());
            setDriveRefreshTrigger((v) => v + 1);
            pendingLocalUploadRef.current = false;
            pendingSettingsPushRef.current = false;
            setSyncStatus('synced');
            if (reason === 'manual') {
              notify('Base de datos vinculada en tu Google Drive.');
            }
          } else {
            setSyncStatus('idle');
          }
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'DriveAuthError') {
          handleAuthExpired();
          return;
        }
        setSyncStatus(navigator.onLine ? 'error' : 'offline');
        if (reason === 'manual') {
          notify('No se pudo sincronizar con Google Drive en este momento.');
        }
      } finally {
        isSyncInFlightRef.current = false;
        setSyncingDrive(false);
        if (queuedResyncRef.current && tokenRef.current && rootFolderIdRef.current && navigator.onLine) {
          queuedResyncRef.current = false;
          if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
          syncTimerRef.current = window.setTimeout(() => {
            void runTwoWaySync(pendingLocalUploadRef.current ? 'push' : 'auto');
          }, 500);
        }
      }
    },
    [refreshData],
  );

  const scheduleAutoSync = useCallback(
    (delayMs = 1500, isSettingsUpdate = false) => {
      pendingLocalUploadRef.current = true;
      if (isSettingsUpdate) pendingSettingsPushRef.current = true;
      if (!tokenRef.current || !rootFolderIdRef.current) return;
      if (!navigator.onLine) {
        setSyncStatus('offline');
        return;
      }
      if (syncTimerRef.current) {
        window.clearTimeout(syncTimerRef.current);
      }
      syncTimerRef.current = window.setTimeout(() => {
        void runTwoWaySync('push');
      }, delayMs);
    },
    [runTwoWaySync],
  );

  // Automatic remote sync on focus, visibility, reconnect, and every 30s while visible
  useEffect(() => {
    if (!token || !rootFolderId) return;

    const handleFocus = () => {
      void runTwoWaySync('auto');
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void runTwoWaySync('auto');
      }
    };
    const handleOnline = () => {
      void runTwoWaySync(pendingLocalUploadRef.current ? 'push' : 'auto');
    };
    const handleOffline = () => {
      setSyncStatus('offline');
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        void runTwoWaySync('auto');
      }
    }, 30000);

    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.clearInterval(interval);
    };
  }, [token, rootFolderId, runTwoWaySync]);

  const selectedWork = selectedWorkId
    ? works.find((w) => w.id === selectedWorkId) || null
    : null;

  // Drive snapshot sync helpers (always user-confirmed on overwrite/restore)
  const executeSyncSaveToDrive = async () => {
    if (!token || !rootFolderId) return;
    setSyncingDrive(true);
    try {
      const payload = await exportBackupPayload();
      const saved = await saveSnapshotToDrive(
        token,
        rootFolderId,
        payload,
        snapshotFileId || undefined,
      );
      setSnapshotFileId(saved.id);
      snapshotFileIdRef.current = saved.id;
      lastRemoteModifiedRef.current = saved.modifiedTime || null;
      setLastSyncAt(saved.modifiedTime || new Date().toISOString());
      setSyncStatus('synced');
      pendingLocalUploadRef.current = false;
      pendingSettingsPushRef.current = false;
      setDriveRefreshTrigger((v) => v + 1);
      notify('Datos guardados en tu Google Drive correctamente.');
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'DriveAuthError') {
        handleAuthExpired();
        return;
      }
      setSyncStatus(navigator.onLine ? 'error' : 'offline');
      notify('Error al guardar los datos en Google Drive.');
    } finally {
      setSyncingDrive(false);
    }
  };

  const executeSyncRestoreFromDrive = async () => {
    if (!token || !rootFolderId) return;
    setSyncingDrive(true);
    try {
      const remote = await loadSnapshotFromDrive(token, rootFolderId);
      if (!remote) {
        notify('No se encontró un archivo de datos en tu Google Drive.');
        return;
      }
      await restoreBackupPayload(remote.payload);
      setSnapshotFileId(remote.file.id);
      snapshotFileIdRef.current = remote.file.id;
      lastRemoteModifiedRef.current = remote.file.modifiedTime || null;
      setLastSyncAt(remote.file.modifiedTime || remote.payload.exportedAt);
      setSyncStatus('synced');
      pendingLocalUploadRef.current = false;
      pendingSettingsPushRef.current = false;
      setSelectedWorkId(null);
      await refreshData();
      notify('Datos recuperados desde tu Google Drive.');
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'DriveAuthError') {
        handleAuthExpired();
        return;
      }
      setSyncStatus(navigator.onLine ? 'error' : 'offline');
      notify('No se pudieron cargar los datos desde Google Drive.');
    } finally {
      setSyncingDrive(false);
    }
  };

  const handleUploadCatalogExcelToDrive = async () => {
    if (!token || !rootFolderId) return;
    const {blob, filename} = buildCatalogExcelBlob(catalog);
    const folder = await ensureSubfolder(token, rootFolderId, 'Catalogos_Excel');
    await uploadBlobToDrive(
      token,
      blob,
      filename,
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      folder.id,
    );
    setDriveRefreshTrigger((v) => v + 1);
    notify(`Catálogo Excel guardado en Drive: ${filename}`);
  };

  const handleSaveBackupSnapshotToDrive = async () => {
    if (!token || !rootFolderId) return;
    const payload = await exportBackupPayload();
    const saved = await saveTimestampedBackupToDrive(token, rootFolderId, payload);
    setDriveRefreshTrigger((v) => v + 1);
    notify(`Respaldo creado en Drive: ${saved.name}`);
  };

  const handleConfirmDeleteDriveFile = async () => {
    if (!confirmDeleteDriveFile || !token) return;
    try {
      await deleteDriveFile(token, confirmDeleteDriveFile.id);
      if (confirmDeleteDriveFile.id === snapshotFileId) {
        setSnapshotFileId(null);
        snapshotFileIdRef.current = null;
        lastRemoteModifiedRef.current = null;
      }
      setDriveRefreshTrigger((v) => v + 1);
      notify(`Archivo eliminado de Google Drive: ${confirmDeleteDriveFile.name}`);
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'DriveAuthError') {
        handleAuthExpired();
        return;
      }
      notify('No se pudo eliminar el archivo de Google Drive.');
    } finally {
      setConfirmDeleteDriveFile(null);
    }
  };

  // Work handlers
  const handleSaveWork = async (work: Work) => {
    await saveWork(work);
    await refreshData();
    scheduleAutoSync();
    notify(editingWork ? 'Datos de la obra actualizados.' : 'Obra creada correctamente.');
  };

  const handleChangeWorkStatus = async (work: Work, nextStatus: WorkStatus) => {
    if (work.status === nextStatus) return;
    const updated: Work = {
      ...work,
      status: nextStatus,
      updatedAt: new Date().toISOString(),
    };
    await saveWork(updated);
    await refreshData();
    scheduleAutoSync();
    notify(`Obra marcada como ${updated.status}.`);
  };

  const handleConfirmDeleteWork = async () => {
    if (!confirmDeleteWork) return;
    await deleteWorkCascade(confirmDeleteWork.id);
    if (selectedWorkId === confirmDeleteWork.id) {
      setSelectedWorkId(null);
    }
    setConfirmDeleteWork(null);
    await refreshData();
    scheduleAutoSync();
    notify('Obra y sus registros locales eliminados.');
  };

  // Document handlers
  const handleSaveDocument = async (doc: DocRecord) => {
    await saveDocument(doc);
    await refreshData();
    setEditorState((curr) =>
      curr && curr.doc.id === doc.id ? {...curr, doc} : curr,
    );
    scheduleAutoSync();
  };

  const handleConfirmDeleteDoc = async () => {
    if (!confirmDeleteDoc) return;
    await deleteDocumentCascade(confirmDeleteDoc.id);
    setConfirmDeleteDoc(null);
    await refreshData();
    scheduleAutoSync();
    notify('Documento eliminado.');
  };

  const handleExportDocx = async (work: Work, doc: DocRecord) => {
    const result = await exportDocumentToDocx(doc, work, settings);
    if (token && rootFolderId) {
      try {
        const folders = await ensureWorkFolders(token, rootFolderId, work);
        const existing = await findFileByNameInFolder(
          token,
          folders.docsFolderId,
          result.filename,
        );
        await uploadBlobToDrive(
          token,
          result.blob,
          result.filename,
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          folders.docsFolderId,
          existing?.id,
        );
        setDriveRefreshTrigger((v) => v + 1);
        notify(`Word descargado y guardado en Google Drive: ${doc.reference}.`);
        return;
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'DriveAuthError') {
          handleAuthExpired();
          return;
        }
        notify(`Word descargado (${doc.reference}). No se pudo subir a Drive.`);
        return;
      }
    }
    notify(`Archivo Word generado: ${doc.reference}.`);
  };

  const handleExportCover = async (work: Work, coverType: 'ACTAS_OS' | 'NOTAS_PEDIDO') => {
    const result = await exportBookCoverToDocx(coverType, work, settings);
    if (token && rootFolderId) {
      try {
        const folders = await ensureWorkFolders(token, rootFolderId, work);
        const existing = await findFileByNameInFolder(
          token,
          folders.docsFolderId,
          result.filename,
        );
        await uploadBlobToDrive(
          token,
          result.blob,
          result.filename,
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          folders.docsFolderId,
          existing?.id,
        );
        setDriveRefreshTrigger((v) => v + 1);
        notify('Portada A4 descargada y guardada en tu Google Drive.');
        return;
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'DriveAuthError') {
          handleAuthExpired();
          return;
        }
      }
    }
    notify(
      coverType === 'ACTAS_OS'
        ? 'Portada A4 del Libro de Actas y Órdenes de Servicio generada.'
        : 'Portada A4 del Libro de Notas de Pedido generada.',
    );
  };

  // Attachment handlers
  const handleAddAttachment = async (att: AttachmentRecord) => {
    await saveAttachment(att);
    await refreshData();
    scheduleAutoSync();
    const targetWork = works.find((w) => w.id === att.workId);
    if (token && rootFolderId && targetWork) {
      try {
        const folders = await ensureWorkFolders(token, rootFolderId, targetWork);
        await uploadBlobToDrive(
          token,
          att.blob,
          att.fileName,
          att.mimeType,
          folders.attachmentsFolderId,
        );
        setDriveRefreshTrigger((v) => v + 1);
        notify(`Archivo adjuntado y respaldado en Drive: ${att.fileName}.`);
        return;
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'DriveAuthError') {
          handleAuthExpired();
          return;
        }
      }
    }
    notify(`Archivo adjuntado: ${att.fileName}.`);
  };

  const handleConfirmDeleteAtt = async () => {
    if (!confirmDeleteAtt) return;
    await deleteAttachment(confirmDeleteAtt.id);
    setConfirmDeleteAtt(null);
    await refreshData();
    scheduleAutoSync();
    notify('Archivo adjunto eliminado del almacenamiento local.');
  };

  // Photo log handlers
  const handleCreatePhotoMonth = async (month: PhotoMonth) => {
    await savePhotoMonth(month);
    await refreshData();
    scheduleAutoSync();
    const targetWork = works.find((w) => w.id === month.workId);
    if (token && rootFolderId && targetWork) {
      try {
        await ensurePhotoMonthFolder(token, rootFolderId, targetWork, month.yearMonth, month.label);
        setDriveRefreshTrigger((v) => v + 1);
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'DriveAuthError') {
          handleAuthExpired();
          return;
        }
      }
    }
    notify(`Mes de registro fotográfico creado: ${month.label}.`);
  };

  const handleConfirmDeletePhotoMonth = async () => {
    if (!confirmDeletePhotoMonth) return;
    await deletePhotoMonthCascade(confirmDeletePhotoMonth.id);
    setConfirmDeletePhotoMonth(null);
    await refreshData();
    scheduleAutoSync();
    notify('Mes y sus fotografías locales eliminados.');
  };

  const handleSavePhoto = async (photo: PhotoRecord, month: PhotoMonth) => {
    await savePhoto(photo);
    await refreshData();
    const targetWork = works.find((w) => w.id === photo.workId);
    if (token && rootFolderId && targetWork) {
      try {
        const folderId = await ensurePhotoMonthFolder(
          token,
          rootFolderId,
          targetWork,
          month.yearMonth,
          month.label,
        );
        const uploaded = await uploadBlobToDrive(
          token,
          photo.blob,
          photo.fileName,
          photo.mimeType,
          folderId,
        );
        await savePhoto({...photo, driveFileId: uploaded.id});
        await refreshData();
        setDriveRefreshTrigger((v) => v + 1);
        scheduleAutoSync();
        notify(`Fotografía guardada y respaldada en Google Drive (${month.label}).`);
        return;
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'DriveAuthError') {
          handleAuthExpired();
          return;
        }
      }
    }
    scheduleAutoSync();
    notify(`Fotografía guardada en ${month.label}.`);
  };

  const handleConfirmDeletePhoto = async () => {
    if (!confirmDeletePhoto) return;
    await deletePhoto(confirmDeletePhoto.id);
    setConfirmDeletePhoto(null);
    await refreshData();
    scheduleAutoSync();
    notify('Fotografía eliminada del almacenamiento local.');
  };

  // Field notes handlers (OneNote-style Apuntes de Obra)
  const handleSaveFieldNote = useCallback(
    async (note: FieldNote) => {
      await saveFieldNote(note);
      setFieldNotes((prev) => {
        const exists = prev.some((n) => n.id === note.id);
        const next = exists
          ? prev.map((n) => (n.id === note.id ? note : n))
          : [note, ...prev];
        return next.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      });
      scheduleAutoSync(2400);
    },
    [scheduleAutoSync],
  );

  const handleConfirmDeleteFieldNote = async () => {
    if (!confirmDeleteFieldNote) return;
    await deleteFieldNote(confirmDeleteFieldNote.id);
    setFieldNotes((prev) => prev.filter((n) => n.id !== confirmDeleteFieldNote.id));
    setConfirmDeleteFieldNote(null);
    scheduleAutoSync();
    notify('Página de apuntes eliminada.');
  };

  // Catalog & settings
  const handleReplaceCatalog = async (newCatalog: CatalogData) => {
    await saveCatalog(newCatalog);
    setCatalog(newCatalog);
    scheduleAutoSync();
    notify('Catálogos actualizados correctamente.');
  };

  const handleSaveSettings = async (next: InstitutionalSettings) => {
    await saveSettings(next);
    setSettings(next);
    scheduleAutoSync(1200, true);
  };

  const handleRestoreBackup = async (payload: BackupPayload) => {
    await restoreBackupPayload(payload);
    setSelectedWorkId(null);
    await refreshData();
    scheduleAutoSync(1200, true);
    notify('Copia de seguridad restaurada.');
  };

  // Auth loading state
  if (isCheckingAuth) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F7F8]">
        <div className="flex flex-col items-center gap-3 text-[#0F3D4C]">
          <Loader2 className="h-7 w-7 animate-spin" />
          <p className="text-sm font-medium">Verificando sesión de Google...</p>
        </div>
      </div>
    );
  }

  // Signed-out gate (each coworker signs in with their own Google account & Drive)
  if (needsAuth || !user || !token) {
    return (
      <SignedOutLanding
        onSignIn={handleLogin}
        isSigningIn={isSigningIn}
        notice={authNotice}
      />
    );
  }

  const isMasterAdmin = isMasterAdminUser(user);

  if (accessStatus === 'blocked' && !isMasterAdmin) {
    return <BlockedAccountScreen onLogout={handleLogout} />;
  }

  const navItems: Array<{id: MainRoute; label: string; icon: React.ReactNode}> = [
    {id: 'obras', label: 'Obras', icon: <Building2 className="h-4 w-4 shrink-0" />},
    {id: 'drive', label: 'Mi Google Drive', icon: <Cloud className="h-4 w-4 shrink-0" />},
    {
      id: 'catalogo',
      label: 'Excel del catálogo',
      icon: <FileSpreadsheet className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'respaldo',
      label: 'Respaldo y ajustes',
      icon: <HardDrive className="h-4 w-4 shrink-0" />,
    },
    ...(isMasterAdmin
      ? [
          {
            id: 'admin' as MainRoute,
            label: 'Panel administrador',
            icon: <ShieldCheck className="h-4 w-4 shrink-0" />,
          },
        ]
      : []),
  ];

  const handleNavigate = (nextRoute: MainRoute) => {
    setRoute(nextRoute);
    if (nextRoute === 'obras') {
      setSelectedWorkId(null);
    }
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#0F3D4C] text-white">
      <div>
        {/* Brand */}
        <div className="flex items-center gap-3 border-b border-white/10 px-5 py-5">
          <img
            src="/pwa-192x192.png"
            alt="Logotipo Libro de Obra"
            className="h-9 w-9 rounded-lg object-cover ring-1 ring-white/15"
          />
          <div className="min-w-0">
            <div className="truncate font-display text-sm font-bold tracking-wide text-white">
              LIBRO DE OBRA
            </div>
            <div className="truncate text-[11px] text-[#BAE6FD]">
              Inspección y gestión · v{APP_VERSION}
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="space-y-1 px-3 py-4" aria-label="Navegación principal">
          {navItems.map((item) => {
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`flex w-full items-center gap-3 whitespace-nowrap rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#1D758C] text-white'
                    : 'text-[#DCEBF0] hover:bg-white/10 hover:text-white'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Active Works quick jump */}
        {works.length > 0 && (
          <div className="mt-2 border-t border-white/10 px-3 pt-4">
            <div className="px-2 pb-2 text-[11px] font-semibold text-[#9BC9D6]">
              Acceso rápido a obras
            </div>
            <div className="max-h-48 space-y-0.5 overflow-y-auto pr-1">
              {works.slice(0, 8).map((w) => {
                const isSelected = route === 'obras' && selectedWorkId === w.id;
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => {
                      setRoute('obras');
                      setSelectedWorkId(w.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full flex-col rounded-lg px-2.5 py-2 text-left transition-colors ${
                      isSelected
                        ? 'bg-white/15 text-white'
                        : 'text-[#D0E3E9] hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <span className="truncate font-mono text-[10px] text-[#7DD3FC]">{w.code}</span>
                    <span className="truncate text-xs font-medium">{w.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Signed-in User Account + Sync + Install */}
      <div className="space-y-2.5 border-t border-white/10 p-4">
        <div className="flex items-center justify-between gap-2 rounded-lg bg-white/6 px-2.5 py-2 text-[11px] text-[#DCEBF0]">
          <div className="flex min-w-0 items-center gap-2">
            <Cloud className="h-3.5 w-3.5 shrink-0 text-[#7DD3FC]" />
            <span className="truncate tabular-nums">
              {syncStatus === 'syncing'
                ? 'Sincronizando Drive...'
                : syncStatus === 'offline'
                  ? 'Sin conexión (local)'
                  : syncStatus === 'error'
                    ? 'Error de sincronización'
                    : lastSyncAt
                      ? `Drive · ${formatDateTimeES(lastSyncAt).slice(13)}`
                      : 'Drive vinculado'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => void runTwoWaySync('manual')}
            disabled={syncStatus === 'syncing'}
            title="Sincronizar ahora con Google Drive"
            aria-label="Sincronizar ahora con Google Drive"
            className="rounded p-1 text-[#BAE6FD] transition-colors hover:bg-white/15 hover:text-white disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <PWAInstallButton variant="sidebar" />

        <div className="flex items-center gap-2.5 rounded-lg bg-white/8 px-2.5 py-2">
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName || 'Usuario'}
              referrerPolicy="no-referrer"
              className="h-8 w-8 shrink-0 rounded-full object-cover ring-1 ring-white/25"
            />
          ) : (
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1D758C] text-xs font-semibold text-white">
              {(user.displayName || user.email || 'U').slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-semibold text-white">
              {user.displayName || 'Cuenta Google'}
            </div>
            <div className="truncate text-[10px] text-[#BAE6FD]">{user.email}</div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Cerrar sesión / cambiar cuenta"
            aria-label="Cerrar sesión"
            className="rounded-md p-1.5 text-[#D0E3E9] transition-colors hover:bg-white/15 hover:text-white"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F4F7F8] text-[#142329]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block lg:sticky lg:top-0 lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#0F3D4C]/50 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[82vw] shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1.5 text-white/80 hover:bg-white/10 hover:text-white"
              aria-label="Cerrar menú"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-[#D8E2E6] bg-white px-4 py-3 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#0F3D4C] hover:bg-[#EFF5F7]"
            aria-label="Abrir menú"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="whitespace-nowrap font-display text-sm font-bold tracking-wide text-[#0F3D4C]">
            LIBRO DE OBRA
          </span>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#526770] hover:bg-[#EFF5F7] hover:text-[#0F3D4C]"
            aria-label="Cerrar sesión"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-7">
          <UpdateNoticeBannerAndModal
            releaseConfig={releaseConfig}
            isMasterAdmin={isMasterAdmin}
          />
          {loading ? (
            <div className="space-y-4">
              <div className="h-32 animate-pulse rounded-xl bg-[#E3EBEE]" />
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="h-44 animate-pulse rounded-xl bg-[#E3EBEE]" />
                <div className="h-44 animate-pulse rounded-xl bg-[#E3EBEE]" />
              </div>
            </div>
          ) : route === 'obras' && selectedWork ? (
            <WorkWorkspace
              work={selectedWork}
              documents={documents}
              attachments={attachments}
              photoMonths={photoMonths}
              photos={photos}
              fieldNotes={fieldNotes}
              catalog={catalog}
              settings={settings}
              onBack={() => setSelectedWorkId(null)}
              onEditWork={(w) => {
                setEditingWork(w);
                setWorkModalOpen(true);
              }}
              onChangeWorkStatus={handleChangeWorkStatus}
              onOpenEditor={(doc, templates) =>
                setEditorState({work: selectedWork, doc, templates})
              }
              onDeleteDocument={(d) => setConfirmDeleteDoc(d)}
              onExportDocument={(d) => handleExportDocx(selectedWork, d)}
              onExportCover={(coverType) => handleExportCover(selectedWork, coverType)}
              onAddAttachment={handleAddAttachment}
              onDeleteAttachment={(att) => setConfirmDeleteAtt(att)}
              onCreatePhotoMonth={handleCreatePhotoMonth}
              onDeletePhotoMonth={(m) => setConfirmDeletePhotoMonth(m)}
              onSavePhoto={handleSavePhoto}
              onDeletePhoto={(p) => setConfirmDeletePhoto(p)}
              onSaveFieldNote={handleSaveFieldNote}
              onDeleteFieldNote={(n) => setConfirmDeleteFieldNote(n)}
            />
          ) : route === 'obras' ? (
            <ObrasView
              works={works}
              documents={documents}
              onCreateWork={() => {
                setEditingWork(null);
                setWorkModalOpen(true);
              }}
              onEditWork={(w) => {
                setEditingWork(w);
                setWorkModalOpen(true);
              }}
              onDeleteWork={(w) => setConfirmDeleteWork(w)}
              onOpenWork={(workId) => setSelectedWorkId(workId)}
            />
          ) : route === 'drive' ? (
            <GoogleDriveView
              user={user}
              token={token}
              rootFolderId={rootFolderId}
              rootFolderUrl={rootFolderUrl}
              lastSyncAt={lastSyncAt}
              hasRemoteSnapshot={Boolean(snapshotFileId)}
              syncing={syncingDrive}
              onSyncSaveRequest={() => {
                if (snapshotFileId) {
                  setConfirmDriveSave(true);
                } else {
                  executeSyncSaveToDrive();
                }
              }}
              onSyncRestoreRequest={() => setConfirmDriveRestore(true)}
              onUploadCatalogExcel={handleUploadCatalogExcelToDrive}
              onSaveBackupSnapshot={handleSaveBackupSnapshotToDrive}
              onDeleteDriveFileRequest={(f) => setConfirmDeleteDriveFile(f)}
              onAuthError={handleAuthExpired}
              refreshTrigger={driveRefreshTrigger}
            />
          ) : route === 'catalogo' ? (
            <CatalogExcelView
              catalog={catalog}
              onReplaceCatalog={handleReplaceCatalog}
            />
          ) : route === 'admin' && isMasterAdmin ? (
            <MasterAdminView
              currentUserUid={user.uid}
              releaseConfig={releaseConfig}
            />
          ) : (
            <BackupSettingsView
              settings={settings}
              stats={{
                works: works.length,
                documents: documents.length,
                attachments: attachments.length,
              }}
              userEmail={user.email}
              syncStatus={syncStatus}
              lastSyncAt={lastSyncAt}
              onManualSync={() => runTwoWaySync('manual')}
              onSaveSettings={handleSaveSettings}
              onRestoreBackup={handleRestoreBackup}
            />
          )}
        </main>
      </div>

      {/* Create / Edit Work Modal */}
      <WorkFormModal
        open={workModalOpen}
        initialWork={editingWork}
        catalog={catalog}
        onSave={handleSaveWork}
        onClose={() => {
          setWorkModalOpen(false);
          setEditingWork(null);
        }}
      />

      {/* Rich Text Document Editor */}
      {editorState && (
        <RichDocumentEditor
          open
          work={editorState.work}
          doc={editorState.doc}
          templates={editorState.templates}
          settings={settings}
          attachments={attachments}
          onSave={handleSaveDocument}
          onExportDocx={(doc) => handleExportDocx(editorState.work, doc)}
          onAddAttachment={handleAddAttachment}
          onDeleteAttachment={(att) => setConfirmDeleteAtt(att)}
          onClose={() => setEditorState(null)}
        />
      )}

      {/* Confirmation Dialogs */}
      <ConfirmDialog
        open={Boolean(confirmDeleteWork)}
        title="¿Eliminar esta obra?"
        description={
          confirmDeleteWork
            ? `Se eliminará "${confirmDeleteWork.name}" (${confirmDeleteWork.code}) junto con todas sus actas, órdenes de servicio, notas de pedido y adjuntos del dispositivo.`
            : ''
        }
        confirmLabel="Eliminar obra"
        cancelLabel="Cancelar"
        danger
        onConfirm={handleConfirmDeleteWork}
        onCancel={() => setConfirmDeleteWork(null)}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteDoc)}
        title="¿Eliminar este documento?"
        description={
          confirmDeleteDoc
            ? `Se eliminará ${confirmDeleteDoc.reference} ("${confirmDeleteDoc.title}") y sus archivos adjuntos locales.`
            : ''
        }
        confirmLabel="Eliminar documento"
        cancelLabel="Cancelar"
        danger
        onConfirm={handleConfirmDeleteDoc}
        onCancel={() => setConfirmDeleteDoc(null)}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteAtt)}
        title="¿Eliminar archivo adjunto?"
        description={
          confirmDeleteAtt
            ? `Se quitará "${confirmDeleteAtt.fileName}" del almacenamiento local.`
            : ''
        }
        confirmLabel="Eliminar archivo"
        cancelLabel="Cancelar"
        danger
        onConfirm={handleConfirmDeleteAtt}
        onCancel={() => setConfirmDeleteAtt(null)}
      />

      <ConfirmDialog
        open={Boolean(confirmDeletePhotoMonth)}
        title="¿Eliminar mes de registro fotográfico?"
        description={
          confirmDeletePhotoMonth
            ? `Se eliminará "${confirmDeletePhotoMonth.label}" junto con todas las fotografías guardadas en ese mes dentro del dispositivo.`
            : ''
        }
        confirmLabel="Eliminar mes"
        cancelLabel="Cancelar"
        danger
        onConfirm={handleConfirmDeletePhotoMonth}
        onCancel={() => setConfirmDeletePhotoMonth(null)}
      />

      <ConfirmDialog
        open={Boolean(confirmDeletePhoto)}
        title="¿Eliminar fotografía?"
        description={
          confirmDeletePhoto
            ? `Se eliminará la fotografía "${confirmDeletePhoto.caption || confirmDeletePhoto.fileName}" del almacenamiento local.`
            : ''
        }
        confirmLabel="Eliminar fotografía"
        cancelLabel="Cancelar"
        danger
        onConfirm={handleConfirmDeletePhoto}
        onCancel={() => setConfirmDeletePhoto(null)}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteFieldNote)}
        title="¿Eliminar página de apuntes?"
        description={
          confirmDeleteFieldNote
            ? `Se eliminará la página "${confirmDeleteFieldNote.title || 'Sin título'}" junto con todos sus trazos y notas de texto.`
            : ''
        }
        confirmLabel="Eliminar página"
        cancelLabel="Cancelar"
        danger
        onConfirm={handleConfirmDeleteFieldNote}
        onCancel={() => setConfirmDeleteFieldNote(null)}
      />

      <ConfirmDialog
        open={Boolean(confirmDeleteDriveFile)}
        title="¿Eliminar archivo de Google Drive?"
        description={
          confirmDeleteDriveFile
            ? `Se eliminará permanentemente "${confirmDeleteDriveFile.name}" de tu carpeta LIBRO DE OBRA en Google Drive. Esta acción no se puede deshacer.`
            : ''
        }
        confirmLabel="Eliminar de Drive"
        cancelLabel="Cancelar"
        danger
        onConfirm={handleConfirmDeleteDriveFile}
        onCancel={() => setConfirmDeleteDriveFile(null)}
      />

      <ConfirmDialog
        open={confirmDriveSave}
        title="¿Actualizar copia de datos en Google Drive?"
        description="Se sobrescribirá el archivo datos_libro_obra.json en tu carpeta LIBRO DE OBRA de Google Drive con los datos actuales de tu dispositivo (obras, actas, órdenes, notas, adjuntos y catálogos)."
        confirmLabel="Sí, actualizar en Drive"
        cancelLabel="Cancelar"
        onConfirm={async () => {
          setConfirmDriveSave(false);
          await executeSyncSaveToDrive();
        }}
        onCancel={() => setConfirmDriveSave(false)}
      />

      <ConfirmDialog
        open={confirmDriveRestore}
        title="¿Cargar datos desde Google Drive?"
        description="Se reemplazarán los datos locales actuales de tu cuenta en este dispositivo por la versión guardada en datos_libro_obra.json dentro de tu Google Drive."
        confirmLabel="Sí, cargar desde Drive"
        cancelLabel="Cancelar"
        danger
        onConfirm={async () => {
          setConfirmDriveRestore(false);
          await executeSyncRestoreFromDrive();
        }}
        onCancel={() => setConfirmDriveRestore(false)}
      />

      {toast && (
        <div
          className="fixed bottom-4 right-4 z-[70] max-w-sm rounded-lg border border-[#145B6E]/30 bg-[#0F3D4C] px-4 py-2.5 text-xs font-medium text-white shadow-lg"
          role="status"
        >
          {toast}
        </div>
      )}

      <OfflineBanner />
    </div>
  );
}
