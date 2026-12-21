import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { AboutScreen } from './components/AboutScreen';
import { FolderModal, type FolderModalState } from './components/FolderModal';
import { FolderScreen } from './components/FolderScreen';
import { GameLaunch } from './components/GameLaunch';
import { type CropTargetKind, ImageCropModal } from './components/ImageCropModal';
import { IntroScreen } from './components/IntroScreen';
import { LibraryScreen } from './components/LibraryScreen';
import { NewsScreen, type ProfileNavigationIntent } from './components/NewsScreen';
import { ProfileScreen } from './components/ProfileScreen';
import {
  type PsBannerItem,
  type PsBannerKind,
  PsNotificationBanner,
} from './components/PsNotificationBanner';
import { PsToast } from './components/PsToast';
import { QuickMenu } from './components/QuickMenu';
import { SecretTutorialModal } from './components/SecretTutorialModal';
import { SettingsPanel } from './components/SettingsPanel';
import { StoreScreen } from './components/StoreScreen';
import { getRectFromElement, TileRow } from './components/TileRow';
import { TopBar } from './components/TopBar';
import { VirtualPad } from './components/VirtualPad';
import { WaveCanvas } from './components/WaveCanvas';
import { WebBrowser } from './components/WebBrowser';
import {
  fetchUnreadNotificationCountForUid,
  formatAuthErrorMessage,
  getConnectedSessionUids,
  loadUserProfile,
  type PlayerStatus,
  recordGlobalGameSession,
  saveProfileAppearance,
  saveUserProfile,
  signInWithEmailGoogle,
  signOutAccount,
  subscribeAuth,
  subscribeNotifications,
  switchToGuestSession,
  switchToSavedSession,
  syncMyPublicProfile,
  updateMyPrivacy,
  updatePresenceStatus,
} from './firebase';
import {
  getStorageScope,
  loadSavedAccounts,
  loadScopedAsset,
  loadScopedSettings,
  migrateLegacyStorageOnce,
  removeSavedAccount,
  saveScopedAsset,
  saveScopedSettings,
  type SavedAccountSlot,
  upsertSavedAccount,
} from './lib/accountStorage';
import { moderateBio } from './lib/bioModeration';
import {
  buildIsolatedLaunchUrl,
  buildNonIsolatedReturnUrl,
  COI_QUERY_PARAM,
  readAutogameParam,
  requiresCrossOriginIsolation,
} from './lib/coiHelpers';
import {
  assignGameToUserFolder,
  createUserFolder,
  deleteUserFolder,
  loadUserFolders,
  mergeGamesWithUserFolders,
  renameUserFolder,
  saveUserFolders,
  toggleGameInUserFolder,
  type UserFolderRecord,
} from './lib/customFolders';
import {
  buildCustomFontFromFile,
  buildFontFamilyCss,
  type CustomFontRecord,
  loadCustomFont,
  MAX_CUSTOM_FONT_BYTES,
  parseFontUrlOrName,
  saveCustomFont,
} from './lib/customFont';
import {
  addGuestFriendByName,
  type GuestFriendEntry,
  loadGuestBio,
  loadGuestFriends,
  removeGuestFriend,
  saveGuestBio,
} from './lib/guestProfile';
import { detectEmulatorCore, getFileExtension } from './lib/emulatorCores';
import {
  type CustomPresence,
  getPresenceMeta,
  getProfileAccentPreset,
  loadCustomPresence,
  loadPlayStats,
  loadProfileAccent,
  type PlayStatsMap,
  PROFILE_ACCENTS,
  recordPlaySession,
  saveCustomPresence,
  saveProfileAccent,
} from './lib/playerData';
import {
  type InstalledUgcRecord,
  installedUgcToGameEntries,
  installUgcRecord,
  loadInstalledUgc,
  type UgcGameRecord,
  uninstallUgcRecord,
} from './lib/playStoreHelpers';
import { maskEmail } from './lib/maskEmail';
import {
  resolveProfileMediaUrl,
  toCloudStorableMedia,
} from './lib/profileGallery';
import { SAGA_AVATAR_PRESETS, SAGA_BANNER_PRESETS } from './lib/profileGalleryAssets';
import {
  formatNameCooldownPt,
  getNameChangeCooldownState,
  loadPrivacySettings,
  type PrivacySettings,
  sanitizeCssImageUrl,
  savePrivacySettings,
} from './lib/securityHelpers';
import {
  loadUnlockedSecretThemes,
  matchSecretKeyBuffer,
  SECRET_THEME_HYPERCAM_ID,
  unlockSecretTheme,
} from './lib/secretTutorialEasterEgg';
import {
  formatBadgeCount,
  buildNotificationVersionKey,
  findFreshNotification,
  groupNotifications,
  type NotificationItem,
} from './lib/socialHelpers';
import { isFireTvUserAgent, resolveFireStickAction } from './lib/sm64Input';
import {
  configureAudio,
  configureMusic,
  playBackSound,
  playErrorSound,
  playExitGameSound,
  playLoginSound,
  playMenuOpenSound,
  playMoveSound,
  playNotifySound,
  playOkSound,
  playStartGameSound,
  playTickSound,
  setMusicDuckMode,
  setMusicTabHidden,
  unlockAudio,
} from './lib/psAudio';
import {
  ACCENTS,
  COLORS,
  DEF_SETTINGS,
  FONTS,
  getThemesForUnlocked,
  mixWithWhite,
  readImageDataUrl,
  shadeColor,
  THEMES,
  TILE_SIZES,
} from './lib/psConstants';
import type {
  AppMode,
  ControllerAction,
  GameEntry,
  MenuOption,
  PanelItem,
  RectBox,
  SettingsState,
  TileItem,
} from './types/ps';

const FULL_CLIP = 'inset(0px 0px 0px 0px round 0px)';

function clipRect(r: RectBox | null): string {
  const W = window.innerWidth;
  const H = window.innerHeight;
  const box =
    !r || r.right < 0 || r.left > W || r.bottom < 0 || r.top > H
      ? { left: W * 0.42, top: H * 0.42, right: W * 0.58, bottom: H * 0.58 }
      : r;
  return `inset(${box.top}px ${W - box.right}px ${H - box.bottom}px ${box.left}px round 6px)`;
}

function runRevealAnim(
  el: HTMLElement | null,
  rect: RectBox | null,
  animEnabled: boolean,
  cb?: () => void
) {
  if (!animEnabled || !el || !el.animate) {
    cb?.();
    return;
  }
  const anim = el.animate([{ clipPath: clipRect(rect) }, { clipPath: FULL_CLIP }], {
    duration: 560,
    easing: 'cubic-bezier(.7,0,.2,1)',
  });
  anim.onfinish = () => cb?.();
}

function runConcealAnim(
  el: HTMLElement | null,
  rect: RectBox | null,
  animEnabled: boolean,
  cb?: () => void
) {
  if (!animEnabled || !el || !el.animate) {
    cb?.();
    return;
  }
  const anim = el.animate([{ clipPath: FULL_CLIP }, { clipPath: clipRect(rect) }], {
    duration: 440,
    easing: 'cubic-bezier(.6,0,.2,1)',
    fill: 'forwards',
  });
  anim.onfinish = () => {
    anim.cancel();
    cb?.();
  };
}

const KEY_MAP: Record<string, ControllerAction> = {
  ArrowLeft: 'left',
  a: 'left',
  ArrowRight: 'right',
  d: 'right',
  ArrowUp: 'up',
  w: 'up',
  ArrowDown: 'down',
  s: 'down',
  Enter: 'cross',
  ' ': 'cross',
  z: 'cross',
  Escape: 'circle',
  Backspace: 'circle',
  x: 'circle',
  q: 'square',
  v: 'square',
  e: 'triangle',
  c: 'triangle',
  p: 'ps',
  Tab: 'ps',
};

const GP_MAP: Record<number, ControllerAction> = {
  0: 'cross',
  1: 'circle',
  2: 'square',
  3: 'triangle',
  12: 'up',
  13: 'down',
  14: 'left',
  15: 'right',
  16: 'ps',
  8: 'circle',
  9: 'ps',
};

export default function App() {
  const autostart = useMemo(
    () => new URLSearchParams(window.location.search).get('autostart') === '1',
    []
  );

  const activeScopeRef = useRef<string>(getStorageScope(null));
  const [settings, setSettings] = useState<SettingsState>(() =>
    loadScopedSettings(localStorage, getStorageScope(null))
  );
  const [photo, setPhoto] = useState<string>(() =>
    loadScopedAsset(localStorage, 'ps_photo', getStorageScope(null))
  );
  const [avatar, setAvatar] = useState<string>(() =>
    loadScopedAsset(localStorage, 'ps_avatar', getStorageScope(null))
  );
  const [banner, setBanner] = useState<string>(() =>
    loadScopedAsset(localStorage, 'ps_banner', getStorageScope(null))
  );
  const [playStats, setPlayStats] = useState<PlayStatsMap>(() =>
    loadPlayStats(localStorage, getStorageScope(null))
  );
  const [customPresence, setCustomPresence] = useState<CustomPresence>(() =>
    loadCustomPresence(localStorage, getStorageScope(null))
  );
  const [profileAccent, setProfileAccent] = useState<string>(() =>
    loadProfileAccent(localStorage, getStorageScope(null))
  );
  const [guestBio, setGuestBio] = useState<string>(() =>
    loadGuestBio(localStorage, getStorageScope(null))
  );
  const [guestFriends, setGuestFriends] = useState<GuestFriendEntry[]>(() =>
    loadGuestFriends(localStorage, getStorageScope(null))
  );
  const [userFolders, setUserFolders] = useState<UserFolderRecord[]>(() =>
    loadUserFolders(localStorage, getStorageScope(null))
  );
  const [installedUgc, setInstalledUgc] = useState<InstalledUgcRecord[]>(() =>
    loadInstalledUgc(localStorage, getStorageScope(null))
  );
  const [customFont, setCustomFont] = useState<CustomFontRecord | null>(() =>
    loadCustomFont(localStorage, getStorageScope(null))
  );
  const [privacy, setPrivacy] = useState<PrivacySettings>(() =>
    loadPrivacySettings(localStorage, getStorageScope(null))
  );
  const [settingsTab, setSettingsTab] = useState<'general' | 'security'>('general');
  const [lastNameChangeAtMs, setLastNameChangeAtMs] = useState<number | null>(null);
  const [photoTint, setPhotoTint] = useState<[string, string] | null>(null);

  const [savedAccounts, setSavedAccounts] = useState<SavedAccountSlot[]>(() =>
    loadSavedAccounts(localStorage)
  );

  const [games, setGames] = useState<GameEntry[]>([]);
  const gamesRef = useRef<GameEntry[]>([]);
  gamesRef.current = games;
  const [gamesLoaded, setGamesLoaded] = useState(false);
  const [unlockedSecretThemes, setUnlockedSecretThemes] = useState<string[]>(() =>
    loadUnlockedSecretThemes(localStorage)
  );
  const [secretModalOpen, setSecretModalOpen] = useState(false);
  const secretKeyBufRef = useRef<string[]>([]);
  const allSagaPresets = useMemo(
    () => [...SAGA_AVATAR_PRESETS, ...SAGA_BANNER_PRESETS],
    []
  );
  const availableThemes = useMemo(
    () => getThemesForUnlocked(unlockedSecretThemes),
    [unlockedSecretThemes]
  );
  const [sel, setSel] = useState(0);
  const [mode, setModeState] = useState<AppMode>(autostart ? 'home' : 'off');
  const [introVisible, setIntroVisible] = useState(!autostart);
  const [introExiting, setIntroExiting] = useState(false);
  const [homeEnter, setHomeEnter] = useState(autostart);
  const [homeAway, setHomeAway] = useState(false);

  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [connectedUids, setConnectedUids] = useState<string[]>([]);
  const [savedAccountName, setSavedAccountName] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  const [unitPx, setUnitPx] = useState(() =>
    Math.min(window.innerHeight / 100, window.innerWidth * 0.005625)
  );

  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const [menuOpen, setMenuOpen] = useState(false);
  const [menuTitle, setMenuTitle] = useState('');
  const [menuItems, setMenuItems] = useState<MenuOption[]>([]);
  const [menuIdx, setMenuIdx] = useState(0);

  const [activePanel, setActivePanel] = useState<'set' | 'per' | null>(null);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [newsOpen, setNewsOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [folderOpen, setFolderOpen] = useState(false);
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [folderModalState, setFolderModalState] = useState<FolderModalState>(null);
  const [storeOpen, setStoreOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCounts, setUnreadCounts] = useState<Record<string, number>>({});
  const [profileIntent, setProfileIntent] = useState<ProfileNavigationIntent | null>(null);
  const intentNonceRef = useRef(0);
  const [panelIdx, setPanelIdx] = useState(0);
  const [editing, setEditing] = useState(false);

  const [cropState, setCropState] = useState<{ open: boolean; kind: CropTargetKind; src: string }>({
    open: false,
    kind: 'avatar',
    src: '',
  });

  const [psBanner, setPsBanner] = useState<PsBannerItem | null>(null);
  const [psBannerVisible, setPsBannerVisible] = useState(false);
  const psBannerTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const seenNotifVersionsRef = useRef<Map<string, string>>(new Map());
  const notifHydratedUidRef = useRef<string | null>(null);

  const [webOpen, setWebOpen] = useState(false);
  const [webResetToken, setWebResetToken] = useState(0);

  const [launchOpen, setLaunchOpen] = useState(false);
  const [playOpen, setPlayOpen] = useState(false);
  const [playClosing, setPlayClosing] = useState(false);
  const [launchingGame, setLaunchingGame] = useState<TileItem | null>(null);
  const [launchProgressReady, setLaunchProgressReady] = useState(false);
  const [launchEmptyNotice, setLaunchEmptyNotice] = useState(false);
  const playStartRef = useRef<{
    gameId: string;
    name: string;
    cover?: string;
    startedAt: number;
    sourceKind: 'builtin' | 'ugc' | 'rom';
    isUgc?: boolean;
  } | null>(null);
  const localRomUrlRef = useRef<string | null>(null);

  const artRefs = useRef<Array<HTMLDivElement | null>>([]);
  const appRectRef = useRef<RectBox | null>(null);
  const launchTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const setPanelRef = useRef<HTMLDivElement | null>(null);
  const perPanelRef = useRef<HTMLDivElement | null>(null);
  const aboutRef = useRef<HTMLDivElement | null>(null);
  const profileRef = useRef<HTMLDivElement | null>(null);
  const newsRef = useRef<HTMLDivElement | null>(null);
  const libraryRef = useRef<HTMLDivElement | null>(null);
  const folderRef = useRef<HTMLDivElement | null>(null);
  const storeRef = useRef<HTMLDivElement | null>(null);
  const folderReturnRef = useRef<'home' | 'library'>('home');
  const webRef = useRef<HTMLDivElement | null>(null);
  const launchRef = useRef<HTMLDivElement | null>(null);
  const fphotoRef = useRef<HTMLInputElement | null>(null);
  const favatarRef = useRef<HTMLInputElement | null>(null);
  const fbannerRef = useRef<HTMLInputElement | null>(null);
  const ffontRef = useRef<HTMLInputElement | null>(null);

  const setMode = useCallback((m: AppMode) => {
    setModeState(m);
    document.body.dataset.mode = m;
  }, []);

  useEffect(() => {
    document.body.dataset.mode = mode;
  }, [mode]);

  const showToast = useCallback((msg: string, ms = 2000) => {
    setToastMsg(msg);
    setToastVisible(true);
    clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastVisible(false), ms);
    if (/erro|não foi|falha|bloquead|inválid|grande demais|use um link|não está disponível/i.test(msg)) {
      playErrorSound();
    } else {
      playNotifySound();
    }
  }, []);

  const applyAccountScope = useCallback((uid: string | null, preferredName?: string) => {
    if (uid) {
      migrateLegacyStorageOnce(localStorage, uid);
    }
    const scope = getStorageScope(uid);
    activeScopeRef.current = scope;
    const nextSettings = loadScopedSettings(localStorage, scope);
    if (preferredName && preferredName.trim()) {
      nextSettings.name = preferredName.trim().slice(0, 32);
      saveScopedSettings(localStorage, scope, nextSettings);
    }
    setSettings(nextSettings);
    setPhoto(loadScopedAsset(localStorage, 'ps_photo', scope));
    setAvatar(loadScopedAsset(localStorage, 'ps_avatar', scope));
    setBanner(loadScopedAsset(localStorage, 'ps_banner', scope));
    setPlayStats(loadPlayStats(localStorage, scope));
    setCustomPresence(loadCustomPresence(localStorage, scope));
    setProfileAccent(loadProfileAccent(localStorage, scope));
    setGuestBio(loadGuestBio(localStorage, scope));
    setGuestFriends(loadGuestFriends(localStorage, scope));
    setUserFolders(loadUserFolders(localStorage, scope));
    setInstalledUgc(loadInstalledUgc(localStorage, scope));
    setCustomFont(loadCustomFont(localStorage, scope));
    setPrivacy(loadPrivacySettings(localStorage, scope));
    setPhotoTint(null);
  }, []);

  const showPsBanner = useCallback(
    (item: Omit<PsBannerItem, 'id'>, options?: { silent?: boolean; durationMs?: number }) => {
      if (customPresence.mode === 'dnd' && item.kind !== 'info') {
        return;
      }
      setPsBanner({ ...item, id: `${Date.now()}_${Math.random()}` });
      setPsBannerVisible(true);
      clearTimeout(psBannerTimerRef.current);
      psBannerTimerRef.current = setTimeout(
        () => setPsBannerVisible(false),
        options?.durationMs ?? 2000
      );
      if (!options?.silent) {
        playNotifySound();
      }
    },
    [customPresence.mode]
  );

  const dismissPsBanner = useCallback(() => {
    clearTimeout(psBannerTimerRef.current);
    setPsBannerVisible(false);
  }, []);

  const rememberAccountSlot = useCallback(
    (user: User, accountName: string) => {
      const cleanName =
        accountName.trim().slice(0, 32) ||
        user.displayName?.trim().slice(0, 32) ||
        (user.email?.split('@')[0] ?? 'Player').slice(0, 32);
      const next = upsertSavedAccount(localStorage, {
        uid: user.uid,
        accountName: cleanName,
        email: user.email,
        photoUrl: user.photoURL,
      });
      setSavedAccounts(next);
    },
    []
  );

  // Subscribe to Firebase Auth & load Firestore UserProfile + per-account local storage
  useEffect(() => {
    let active = true;
    const unsubscribe = subscribeAuth(async (user) => {
      if (!active) return;
      setAuthUser(user);
      setConnectedUids(getConnectedSessionUids());
      if (user) {
        applyAccountScope(user.uid);
        try {
          const profile = await loadUserProfile(user.uid);
          if (!active) return;
          if (profile?.accountName) {
            setSavedAccountName(profile.accountName);
            setLastNameChangeAtMs(profile.lastNameChangeAtMs ?? null);
            applyAccountScope(user.uid, profile.accountName);
            rememberAccountSlot(user, profile.accountName);
            void syncMyPublicProfile({
              user,
              accountName: profile.accountName,
              status: 'online',
              currentGame: '',
            })
              .then((pub) => {
                if (!active) return;
                const scope = getStorageScope(user.uid);
                if (activeScopeRef.current !== scope) return;

                const localAv = loadScopedAsset(localStorage, 'ps_avatar', scope);
                const localBn = loadScopedAsset(localStorage, 'ps_banner', scope);
                const nextPatch: { photoUrl?: string; bannerUrl?: string } = {};

                if (
                  pub.photoUrl &&
                  (!localAv || (pub.photoUrl !== user.photoURL && pub.photoUrl !== localAv))
                ) {
                  setAvatar(pub.photoUrl);
                  saveScopedAsset(localStorage, 'ps_avatar', scope, pub.photoUrl);
                } else if (
                  localAv &&
                  (!pub.photoUrl || (pub.photoUrl === user.photoURL && localAv !== user.photoURL))
                ) {
                  const cloudAv = toCloudStorableMedia(
                    localAv,
                    'avatar',
                    SAGA_AVATAR_PRESETS,
                    gamesRef.current
                  );
                  if (cloudAv) nextPatch.photoUrl = cloudAv;
                }

                if (pub.bannerUrl) {
                  if (pub.bannerUrl !== localBn) {
                    setBanner(pub.bannerUrl);
                    saveScopedAsset(localStorage, 'ps_banner', scope, pub.bannerUrl);
                  }
                } else if (localBn) {
                  const cloudBn = toCloudStorableMedia(
                    localBn,
                    'banner',
                    SAGA_BANNER_PRESETS,
                    gamesRef.current
                  );
                  if (cloudBn) nextPatch.bannerUrl = cloudBn;
                }

                if (nextPatch.photoUrl !== undefined || nextPatch.bannerUrl !== undefined) {
                  void saveProfileAppearance({ user, ...nextPatch }).catch(() => {});
                }
              })
              .catch(() => {});
          } else {
            setSavedAccountName('');
            setLastNameChangeAtMs(null);
            rememberAccountSlot(
              user,
              user.displayName || (user.email?.split('@')[0] ?? 'Player')
            );
          }
        } catch {
          // ignore transient profile fetch error; handled when user triggers social ops
        }
      } else {
        setSavedAccountName('');
        setLastNameChangeAtMs(null);
        applyAccountScope(null);
      }
      if (active) setAuthReady(true);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [applyAccountScope, rememberAccountSlot]);

  const livePresenceStatus: PlayerStatus =
    customPresence.mode === 'invisible'
      ? 'offline'
      : (mode === 'launch' || mode === 'play') && launchingGame && !launchingGame.emptySlot
      ? 'playing'
      : 'online';
  const livePresenceGame =
    livePresenceStatus === 'playing' && launchingGame ? launchingGame.name : '';

  useEffect(() => {
    if (!authUser || mode === 'off' || mode === 'busy') return;
    void updatePresenceStatus(authUser.uid, livePresenceStatus, livePresenceGame).catch(() => {});
  }, [authUser, livePresenceGame, livePresenceStatus, mode]);

  // Live notifications for the active account + slide-in PS4 notification banner
  useEffect(() => {
    if (!authUser) {
      setNotifications([]);
      seenNotifVersionsRef.current.clear();
      notifHydratedUidRef.current = null;
      return;
    }
    const uid = authUser.uid;
    seenNotifVersionsRef.current.clear();
    notifHydratedUidRef.current = null;
    const unsub = subscribeNotifications(uid, (items) => {
      setNotifications(items);
      const count = groupNotifications(items).filter((g) => !g.read).length;
      setUnreadCounts((prev) => (prev[uid] === count ? prev : { ...prev, [uid]: count }));

      if (notifHydratedUidRef.current !== uid) {
        items.forEach((n) => seenNotifVersionsRef.current.set(n.id, buildNotificationVersionKey(n)));
        notifHydratedUidRef.current = uid;
        return;
      }

      const freshUnread = findFreshNotification(items, seenNotifVersionsRef.current);
      items.forEach((n) => seenNotifVersionsRef.current.set(n.id, buildNotificationVersionKey(n)));
      if (freshUnread) {
        const titleMap: Record<PsBannerKind, string> = {
          message: `Mensagem de ${freshUnread.actorName}`,
          friend_request: 'Novo pedido de amizade',
          friend_accepted: 'Amizade aceita',
          friend_removed: 'Lista de amigos',
          profile_view: 'Visita no perfil',
          info: 'Novidades',
        };
        const bodyMap: Record<PsBannerKind, string> = {
          message: freshUnread.messagePreview || 'Toque para abrir a conversa',
          friend_request: `${freshUnread.actorName} quer ser seu amigo`,
          friend_accepted: `${freshUnread.actorName} aceitou seu pedido`,
          friend_removed: `${freshUnread.actorName} atualizou a amizade`,
          profile_view: `${freshUnread.actorName} analisou seu perfil`,
          info: '',
        };
        showPsBanner(
          {
            kind: freshUnread.type,
            title: titleMap[freshUnread.type],
            body: bodyMap[freshUnread.type],
            onClick: () => {
              setNewsOpen(true);
              setHomeAway(true);
              setMode('news');
            },
          },
          { durationMs: 2000 }
        );
      }
    });
    return () => unsub();
  }, [authUser, setMode, showPsBanner]);

  // Fetch unread notification counts for ALL connected saved accounts shown on IntroScreen
  useEffect(() => {
    if (!introVisible && connectedUids.length === 0) return;
    let active = true;
    const loadAllUnread = async () => {
      const uids = Array.from(new Set(connectedUids));
      if (uids.length === 0) return;
      const entries = await Promise.all(
        uids.map(async (uid) => [uid, await fetchUnreadNotificationCountForUid(uid)] as const)
      );
      if (!active) return;
      setUnreadCounts((prev) => {
        const next = { ...prev };
        entries.forEach(([uid, count]) => {
          next[uid] = count;
        });
        return next;
      });
    };
    void loadAllUnread();
    return () => {
      active = false;
    };
  }, [introVisible, connectedUids]);

  // Load games dynamically from jogos/, covers/, backgrounds/
  useEffect(() => {
    let active = true;
    const baseUrl = (import.meta.env.BASE_URL || './').replace(/\/?$/, '/');
    const resolveGameAsset = (p: string) => {
      if (!p || /^(https?:|data:|blob:|\/)/i.test(p)) return p;
      return `${baseUrl}${p.replace(/^\.\//, '')}`;
    };
    const normalizeGames = (list: GameEntry[]): GameEntry[] =>
      list.map((g) => ({
        ...g,
        cover: resolveGameAsset(g.cover),
        bg: resolveGameAsset(g.bg),
        url: resolveGameAsset(g.url),
        swf: resolveGameAsset(g.swf),
        rom: g.rom ? resolveGameAsset(g.rom) : '',
        folderGames: g.folderGames ? normalizeGames(g.folderGames) : undefined,
      }));

    const loadGames = async () => {
      try {
        const res = await fetch(`${baseUrl}api/games`, { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (active && Array.isArray(data?.games)) {
            setGames(normalizeGames(data.games));
            setGamesLoaded(true);
            return;
          }
        }
      } catch {
        // fallback to static manifest (e.g. GitHub Pages)
      }
      try {
        const res = await fetch(`${baseUrl}games-manifest.json`, { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (active && Array.isArray(data?.games)) {
            setGames(normalizeGames(data.games));
          }
        }
      } catch {
        // ignore if neither endpoint exists
      } finally {
        if (active) setGamesLoaded(true);
      }
    };
    loadGames();
    return () => {
      active = false;
    };
  }, []);

  // Register on-demand SharedArrayBuffer COOP/COEP Service Worker (required on static hosts like GitHub Pages)
  const swReadyPromiseRef = useRef<Promise<void> | null>(null);
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
    const baseUrl = (import.meta.env.BASE_URL || './').replace(/\/?$/, '/');
    const swUrl = new URL('ps-coi-sw.js', new URL(baseUrl, window.location.href)).href;
    swReadyPromiseRef.current = navigator.serviceWorker
      .register(swUrl)
      .then(async () => {
        await navigator.serviceWorker.ready.catch(() => {});
      })
      .catch(() => {});
  }, []);

  // Compute photo tint when photo changes
  useEffect(() => {
    if (!photo) {
      setPhotoTint(null);
      return;
    }
    const im = new Image();
    im.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = c.height = 8;
        const x = c.getContext('2d');
        if (!x) return;
        x.drawImage(im, 0, 0, 8, 8);
        const d = x.getImageData(0, 0, 8, 8).data;
        let r = 0;
        let g = 0;
        let b = 0;
        for (let i = 0; i < d.length; i += 4) {
          r += d[i];
          g += d[i + 1];
          b += d[i + 2];
        }
        const n = d.length / 4;
        const h = (k: number) =>
          '#' +
          [r / n, g / n, b / n]
            .map((v) => Math.max(0, Math.min(255, Math.round(v * k))).toString(16).padStart(2, '0'))
            .join('');
        setPhotoTint([h(0.45), h(0.22)]);
      } catch {
        setPhotoTint(null);
      }
    };
    im.src = photo;
  }, [photo]);

  // Apply CSS variables and audio settings
  const tileScale = TILE_SIZES[settings.tsize] || 1;

  useEffect(() => {
    configureAudio(settings.sound, settings.vol);
    configureMusic(settings.music, settings.musicVol);
    const T = availableThemes[settings.theme] || availableThemes[0] || THEMES[0];
    const A = ACCENTS[settings.accent] || ACCENTS[0];
    const C1 = COLORS[settings.c1] || COLORS[0];
    const C2 = COLORS[settings.c2] || COLORS[1];
    const R = document.documentElement.style;

    let t1 = T.b;
    let t2 = T.c;
    let tb1 = mixWithWhite(T.a, 0.14);
    let tb2 = T.b;
    if (settings.bgMode === 1) {
      t1 = C1.c;
      t2 = shadeColor(C1.c, -0.5);
      tb1 = mixWithWhite(C1.c, 0.18);
      tb2 = C1.c;
    } else if (settings.bgMode === 2) {
      t1 = C1.c;
      t2 = C2.c;
      tb1 = mixWithWhite(C1.c, 0.16);
      tb2 = C2.c;
    } else if (settings.bgMode === 3 && photoTint) {
      t1 = photoTint[0];
      t2 = photoTint[1];
      tb1 = mixWithWhite(photoTint[0], 0.16);
      tb2 = photoTint[1];
    }

    R.setProperty('--t1', t1);
    R.setProperty('--t2', t2);
    R.setProperty('--tb1', tb1);
    R.setProperty('--tb2', tb2);
    R.setProperty('--ac', A.b);
    R.setProperty('--acg', A.g);
    R.setProperty('--tk', String(tileScale));
    R.setProperty(
      '--ff',
      customFont ? customFont.familyCss : (FONTS[settings.font] || FONTS[0]).f
    );
    document.body.classList.toggle('noanim', !settings.anim);
  }, [settings, availableThemes, customFont, photoTint, tileScale]);

  useEffect(() => {
    if (typeof navigator !== 'undefined' && isFireTvUserAgent(navigator.userAgent || '')) {
      document.body.classList.add('hidepad');
    }
  }, []);

  // Apply imported custom font via FontFace API or Google Fonts stylesheet
  useEffect(() => {
    const linkId = 'ps-custom-font-link';
    let cancelled = false;
    const existingLink = document.getElementById(linkId) as HTMLLinkElement | null;

    if (!customFont) {
      if (existingLink) existingLink.remove();
      return;
    }

    if (customFont.source === 'url' && customFont.stylesheetUrl) {
      if (existingLink) {
        if (existingLink.href !== customFont.stylesheetUrl) {
          existingLink.href = customFont.stylesheetUrl;
        }
      } else {
        const link = document.createElement('link');
        link.id = linkId;
        link.rel = 'stylesheet';
        link.href = customFont.stylesheetUrl;
        document.head.appendChild(link);
      }
      return;
    }

    if (existingLink) existingLink.remove();

    if (customFont.source === 'file' && customFont.dataUrl && typeof FontFace !== 'undefined') {
      const face = new FontFace(customFont.name, `url("${customFont.dataUrl}")`);
      face
        .load()
        .then((loaded) => {
          if (cancelled) return;
          document.fonts.add(loaded);
        })
        .catch(() => {
          // keep fallback stack gracefully
        });
    }

    return () => {
      cancelled = true;
    };
  }, [customFont]);

  // Smoothly duck background music based on the active screen
  useEffect(() => {
    if (mode === 'play') {
      setMusicDuckMode('muted');
    } else if (mode === 'launch' || mode === 'web') {
      setMusicDuckMode('low');
    } else if (
      mode === 'profile' ||
      mode === 'news' ||
      mode === 'library' ||
      mode === 'folder' ||
      mode === 'store' ||
      mode === 'app' ||
      mode === 'about' ||
      mode === 'menu'
    ) {
      setMusicDuckMode('soft');
    } else {
      setMusicDuckMode('full');
    }
  }, [mode]);

  // Pause/fade music when tab is hidden and unlock playback on first gesture
  useEffect(() => {
    const onVisibility = () => {
      setMusicTabHidden(document.hidden);
    };
    const onFirstGesture = () => {
      unlockAudio();
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('keydown', onFirstGesture);
    };
    onVisibility();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pointerdown', onFirstGesture, { passive: true });
    window.addEventListener('keydown', onFirstGesture, { passive: true });
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('keydown', onFirstGesture);
    };
  }, []);

  // Resize listener for --u
  useEffect(() => {
    const onResize = () => {
      const u = Math.min(window.innerHeight / 100, window.innerWidth * 0.005625);
      setUnitPx(u);
      document.documentElement.style.setProperty('--u', `${u}px`);
    };
    onResize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const allBaseGames = useMemo<GameEntry[]>(() => {
    const installedEntries = installedUgcToGameEntries(installedUgc);
    return [...games, ...installedEntries];
  }, [games, installedUgc]);

  const mergedFolders = useMemo(
    () => mergeGamesWithUserFolders(allBaseGames, userFolders),
    [allBaseGames, userFolders]
  );

  const menuGames = mergedFolders.menuGames;
  const activeFolder = useMemo(
    () => menuGames.find((g) => g.kind === 'folder' && g.id === activeFolderId) || null,
    [activeFolderId, menuGames]
  );

  const activeUnreadCount = useMemo(
    () => (authUser ? groupNotifications(notifications).filter((g) => !g.read).length : 0),
    [authUser, notifications]
  );

  const items = useMemo<TileItem[]>(() => {
    const gameTiles: TileItem[] =
      menuGames.length > 0
        ? menuGames.map((g) => ({
            id: g.id,
            name: g.name,
            desc: g.desc,
            game: true,
            kind: g.kind,
            c1: g.c1,
            c2: g.c2,
            cover: g.cover,
            bg: g.bg,
            url: g.url,
            swf: g.swf,
            rom: g.rom,
            core: g.core,
            platformLabel: g.platformLabel,
            folderGames: g.folderGames,
            isUserFolder: g.isUserFolder,
            isUgc: g.isUgc,
            sandboxed: g.sandboxed,
            htmlContent: g.htmlContent,
          }))
        : gamesLoaded
        ? [
            {
              id: 'empty_slot',
              name: 'Adicionar Jogos',
              desc: 'Coloque ROMs (GBA, SNES, N64, NDS, PS1, PSP, Mega Drive, NES), .swf ou .html na pasta jogos/ ou baixe jogos na Play Store.',
              game: true,
              emptySlot: true,
              c1: '#ff8a1f',
              c2: '#4a0e8f',
            },
          ]
        : [];

    const newsBadge = formatBadgeCount(activeUnreadCount);

    return [
      ...gameTiles,
      {
        id: 'store',
        sys: true,
        name: 'Play Store',
        icon: 'store',
        desc: 'Hot, mais tempo jogado no mundo e jogos HTML da comunidade.',
      },
      {
        id: 'lib',
        sys: true,
        name: 'Biblioteca',
        icon: 'lib',
        desc: 'Todos os jogos em grade, pastas, busca rápida e recentes.',
      },
      {
        id: 'news',
        sys: true,
        name: 'Novidades',
        icon: 'news',
        badge: newsBadge || undefined,
        desc: 'Mensagens de amigos, amizades aceitas, removidas e visitas ao perfil.',
      },
      {
        id: 'prof',
        sys: true,
        name: 'Perfil e Amigos',
        icon: 'prof',
        desc: 'Perfil, banner, status, tempo jogado, amigos e chat.',
      },
      {
        id: 'web',
        sys: true,
        name: 'Navegador',
        icon: 'web',
        desc: 'Navegue na internet.',
      },
      {
        id: 'per',
        sys: true,
        name: 'Personalizar',
        icon: 'per',
        desc: 'Mude o fundo, banner, foto, cores e o visual do PS.',
      },
      {
        id: 'cfg',
        sys: true,
        name: 'Configurações',
        icon: 'cfg',
        desc: 'Ajuste o PS do seu jeito.',
      },
    ];
  }, [activeUnreadCount, gamesLoaded, menuGames]);

  useEffect(() => {
    if (sel >= items.length) {
      setSel(Math.max(0, items.length - 1));
    }
  }, [items.length, sel]);

  const selectTile = useCallback(
    (index: number, withSound = true) => {
      const clamped = Math.max(0, Math.min(items.length - 1, index));
      setSel(clamped);
      if (withSound) playMoveSound();
    },
    [items.length]
  );

  const updateSettings = useCallback((updater: (prev: SettingsState) => SettingsState) => {
    setSettings((prev) => {
      const next = updater(prev);
      saveScopedSettings(localStorage, activeScopeRef.current, next);
      return next;
    });
  }, []);

  const openAbout = useCallback(() => {
    setMode('busy');
    setAboutOpen(true);
    requestAnimationFrame(() => {
      runRevealAnim(aboutRef.current, null, settings.anim, () => setMode('about'));
    });
  }, [setMode, settings.anim]);

  const closeAbout = useCallback(() => {
    if (mode !== 'about') return;
    setMode('busy');
    playBackSound();
    runConcealAnim(aboutRef.current, null, settings.anim, () => {
      setAboutOpen(false);
      setMode('app');
    });
  }, [mode, setMode, settings.anim]);

  const openProfile = useCallback(
    (rect: RectBox | null) => {
      appRectRef.current = rect;
      setMode('busy');
      setHomeAway(true);
      setProfileOpen(true);
      requestAnimationFrame(() => {
        runRevealAnim(profileRef.current, rect, settings.anim, () => setMode('profile'));
      });
    },
    [setMode, settings.anim]
  );

  const closeProfile = useCallback(() => {
    if (mode !== 'profile') return;
    setMode('busy');
    playBackSound();
    runConcealAnim(profileRef.current, appRectRef.current, settings.anim, () => {
      setProfileOpen(false);
      setHomeAway(false);
      setMode('home');
    });
  }, [mode, setMode, settings.anim]);

  const openNews = useCallback(
    (rect: RectBox | null) => {
      appRectRef.current = rect;
      setMode('busy');
      setHomeAway(true);
      setNewsOpen(true);
      requestAnimationFrame(() => {
        runRevealAnim(newsRef.current, rect, settings.anim, () => setMode('news'));
      });
    },
    [setMode, settings.anim]
  );

  const closeNews = useCallback(() => {
    if (mode !== 'news') return;
    setMode('busy');
    playBackSound();
    runConcealAnim(newsRef.current, appRectRef.current, settings.anim, () => {
      setNewsOpen(false);
      setHomeAway(false);
      setMode('home');
    });
  }, [mode, setMode, settings.anim]);

  const openLibrary = useCallback(
    (rect: RectBox | null) => {
      appRectRef.current = rect;
      setMode('busy');
      setHomeAway(true);
      setLibraryOpen(true);
      requestAnimationFrame(() => {
        runRevealAnim(libraryRef.current, rect, settings.anim, () => setMode('library'));
      });
    },
    [setMode, settings.anim]
  );

  const closeLibrary = useCallback(() => {
    if (mode !== 'library') return;
    setMode('busy');
    playBackSound();
    runConcealAnim(libraryRef.current, appRectRef.current, settings.anim, () => {
      setLibraryOpen(false);
      setHomeAway(false);
      setMode('home');
    });
  }, [mode, setMode, settings.anim]);

  const openFolder = useCallback(
    (folder: GameEntry, returnTo: 'home' | 'library', rect: RectBox | null) => {
      appRectRef.current = rect;
      folderReturnRef.current = returnTo;
      setActiveFolderId(folder.id);
      setMode('busy');
      setHomeAway(true);
      if (returnTo === 'library') {
        setLibraryOpen(false);
      }
      setFolderOpen(true);
      requestAnimationFrame(() => {
        runRevealAnim(folderRef.current, rect, settings.anim, () => setMode('folder'));
      });
    },
    [setMode, settings.anim]
  );

  const closeFolder = useCallback(() => {
    if (mode !== 'folder') return;
    setMode('busy');
    playBackSound();
    const returnTo = folderReturnRef.current;
    runConcealAnim(folderRef.current, appRectRef.current, settings.anim, () => {
      setFolderOpen(false);
      if (returnTo === 'library') {
        setLibraryOpen(true);
        setHomeAway(true);
        setMode('library');
      } else {
        setHomeAway(false);
        setMode('home');
      }
    });
  }, [mode, setMode, settings.anim]);

  const openStore = useCallback(
    (rect: RectBox | null) => {
      appRectRef.current = rect;
      setMode('busy');
      setHomeAway(true);
      setStoreOpen(true);
      requestAnimationFrame(() => {
        runRevealAnim(storeRef.current, rect, settings.anim, () => setMode('store'));
      });
    },
    [setMode, settings.anim]
  );

  const closeStore = useCallback(() => {
    if (mode !== 'store') return;
    setMode('busy');
    playBackSound();
    runConcealAnim(storeRef.current, appRectRef.current, settings.anim, () => {
      setStoreOpen(false);
      setHomeAway(false);
      setMode('home');
    });
  }, [mode, setMode, settings.anim]);

  const handleNewsNavigateProfile = useCallback(
    (intent: Omit<ProfileNavigationIntent, 'nonce'>) => {
      intentNonceRef.current += 1;
      setProfileIntent({ ...intent, nonce: intentNonceRef.current });
      setNewsOpen(false);
      setHomeAway(true);
      setProfileOpen(true);
      setMode('profile');
    },
    [setMode]
  );

  const handleSettingsSignOut = useCallback(() => {
    void (async () => {
      try {
        if (authUser) {
          await updatePresenceStatus(authUser.uid, 'offline', '').catch(() => {});
          await signOutAccount(authUser.uid);
          setConnectedUids(getConnectedSessionUids());
          setSavedAccountName('');
          applyAccountScope(null);
          showToast('Você saiu da conta');
        } else {
          showToast('Voltando para a tela de conta');
        }
      } catch {
        showToast('Erro ao sair da conta');
        return;
      }
      setAboutOpen(false);
      setProfileOpen(false);
      setNewsOpen(false);
      setActivePanel(null);
      setEditing(false);
      setHomeAway(false);
      setIntroExiting(false);
      setIntroVisible(true);
      setMode('off');
    })();
  }, [applyAccountScope, authUser, setMode, showToast]);

  const handleSettingsSwitchAccount = useCallback(() => {
    setAboutOpen(false);
    setProfileOpen(false);
    setNewsOpen(false);
    setActivePanel(null);
    setEditing(false);
    setHomeAway(false);
    setIntroExiting(false);
    setIntroVisible(true);
    setMode('off');
  }, [setMode]);

  const settingsPanelItems = useMemo<PanelItem[]>(
    () => [
      { k: 'sound', label: 'Sons do menu', desc: 'Liga ou desliga os sons ao navegar.', type: 'bool' },
      {
        k: 'vol',
        label: 'Volume dos sons',
        desc: 'Deslize a barra ou use ‹ › para ajustar.',
        type: 'range',
        min: 0,
        max: 100,
        step: 10,
        fmt: (v) => `${v}%`,
      },
      {
        k: 'music',
        label: 'Música de fundo',
        desc: 'Toca no menu e abaixa automaticamente nas telas e jogos.',
        type: 'bool',
      },
      {
        k: 'musicVol',
        label: 'Volume da música',
        desc: 'Ajusta o volume da música ambiente do console.',
        type: 'range',
        min: 0,
        max: 100,
        step: 5,
        fmt: (v) => `${v}%`,
      },
      {
        k: 'anim',
        label: 'Transições animadas',
        desc: 'Desligue para deixar tudo mais rápido.',
        type: 'bool',
      },
      { k: 'clock', label: 'Mostrar relógio', desc: 'Mostra a hora no topo da tela.', type: 'bool' },
      {
        k: 'emailAccount',
        label: 'Conta de e-mail',
        desc: authUser
          ? 'E-mail conectado ao seu perfil do PS.'
          : 'Ligue sua conta de e-mail para salvar seu nome.',
        type: 'action',
        val: () => (authUser ? maskEmail(authUser.email) || 'Conectada' : 'Ligar conta ›'),
        run: () => {
          if (authUser) {
            showToast(`Conectado: ${maskEmail(authUser.email)}`);
            return;
          }
          void (async () => {
            try {
              const u = await signInWithEmailGoogle();
              setConnectedUids(getConnectedSessionUids());
              const profile = await loadUserProfile(u.uid);
              setLastNameChangeAtMs(profile?.lastNameChangeAtMs ?? null);
              if (profile?.accountName) {
                setSavedAccountName(profile.accountName);
                applyAccountScope(u.uid, profile.accountName);
                rememberAccountSlot(u, profile.accountName);
              } else {
                applyAccountScope(u.uid);
                rememberAccountSlot(
                  u,
                  u.displayName || (u.email?.split('@')[0] ?? 'Player')
                );
              }
              showToast(`Conta ligada: ${maskEmail(u.email)}`);
            } catch (err) {
              showToast(formatAuthErrorMessage(err), 4500);
            }
          })();
        },
      },
      {
        k: 'name',
        label: 'Nome da conta',
        desc: (() => {
          if (!authUser) return 'Toque para editar o nome exibido no topo.';
          const cd = getNameChangeCooldownState(lastNameChangeAtMs);
          return cd.allowed
            ? 'Toque para editar (após trocar, aguarde 7 dias).'
            : `Troca bloqueada: ${formatNameCooldownPt(cd.remainingMs)}.`;
        })(),
        type: 'text',
        readOnly: authUser ? !getNameChangeCooldownState(lastNameChangeAtMs).allowed : false,
      },
      {
        k: 'fs',
        label: 'Tela cheia',
        desc: 'Alterna entre janela e tela cheia.',
        type: 'action',
        val: () => (document.fullscreenElement ? 'Sair' : 'Ativar'),
        run: () => {
          try {
            if (document.fullscreenElement) {
              document.exitFullscreen();
            } else {
              document.documentElement
                .requestFullscreen()
                .catch(() => showToast('Tela cheia não está disponível aqui'));
            }
          } catch {
            showToast('Tela cheia não está disponível aqui');
          }
        },
      },
      {
        k: 'reset',
        label: 'Restaurar padrões',
        desc: 'Volta som, relógio, animações e nome ao início.',
        type: 'action',
        run: () => {
          updateSettings((prev) => ({
            ...prev,
            sound: DEF_SETTINGS.sound,
            vol: DEF_SETTINGS.vol,
            music: DEF_SETTINGS.music,
            musicVol: DEF_SETTINGS.musicVol,
            anim: DEF_SETTINGS.anim,
            clock: DEF_SETTINGS.clock,
            name: DEF_SETTINGS.name,
          }));
          showToast('Configurações restauradas');
        },
      },
      {
        k: 'about',
        label: 'Sobre PS',
        desc: 'Veja informações, controles e aviso legal do projeto.',
        type: 'action',
        val: () => 'Abrir ›',
        run: openAbout,
      },
      {
        k: 'switchAccount',
        label: 'Trocar de conta',
        desc: 'Abre a tela de usuários para escolher ou adicionar outro e-mail.',
        type: 'action',
        val: () => 'Trocar ›',
        run: handleSettingsSwitchAccount,
      },
      {
        k: 'signOut',
        label: 'Sair da Conta',
        desc: authUser
          ? `Desconectar ${maskEmail(authUser.email) || 'sua conta'} e voltar para o início.`
          : 'Voltar para a tela inicial de login.',
        type: 'action',
        variant: 'danger',
        icon: 'door-open',
        run: handleSettingsSignOut,
      },
    ],
    [
      applyAccountScope,
      authUser,
      handleSettingsSignOut,
      handleSettingsSwitchAccount,
      lastNameChangeAtMs,
      openAbout,
      rememberAccountSlot,
      showToast,
      updateSettings,
    ]
  );

  const togglePrivacySetting = useCallback(
    (key: keyof PrivacySettings, label: string) => {
      setPrivacy((prev) => {
        const next: PrivacySettings = { ...prev, [key]: !prev[key] };
        savePrivacySettings(localStorage, activeScopeRef.current, next);
        if (authUser) {
          void updateMyPrivacy(authUser, next).catch(() => {
            showToast('Não foi possível sincronizar privacidade agora.');
          });
        }
        showToast(`${label}: ${next[key] ? 'Visível' : 'Oculto'}`);
        return next;
      });
    },
    [authUser, showToast]
  );

  const securityPanelItems = useMemo<PanelItem[]>(() => {
    const cd = getNameChangeCooldownState(lastNameChangeAtMs);
    return [
      {
        k: 'showPlayedGames',
        label: 'Mostrar jogos jogados',
        desc: 'Permite que outros jogadores vejam sua lista de jogos jogados.',
        type: 'bool',
        boolVal: () => privacy.showPlayedGames,
        run: () => togglePrivacySetting('showPlayedGames', 'Jogos jogados'),
      },
      {
        k: 'showPlayTime',
        label: 'Mostrar tempo de uso',
        desc: 'Exibe seu tempo total jogado para quem visitar seu perfil.',
        type: 'bool',
        boolVal: () => privacy.showPlayTime,
        run: () => togglePrivacySetting('showPlayTime', 'Tempo de uso'),
      },
      {
        k: 'showFollowers',
        label: 'Mostrar seguidores',
        desc: 'Exibe sua contagem e lista de seguidores no perfil.',
        type: 'bool',
        boolVal: () => privacy.showFollowers,
        run: () => togglePrivacySetting('showFollowers', 'Seguidores'),
      },
      {
        k: 'showFriends',
        label: 'Mostrar amizades',
        desc: 'Exibe suas amizades confirmadas para outros jogadores.',
        type: 'bool',
        boolVal: () => privacy.showFriends,
        run: () => togglePrivacySetting('showFriends', 'Amizades'),
      },
      {
        k: 'showFollowing',
        label: 'Mostrar quem sigo',
        desc: 'Permite ver quais perfis você segue.',
        type: 'bool',
        boolVal: () => privacy.showFollowing,
        run: () => togglePrivacySetting('showFollowing', 'Quem sigo'),
      },
      {
        k: 'showProfileViews',
        label: 'Mostrar visitas no perfil',
        desc: 'Mantém seu registro de visitas privado apenas para você.',
        type: 'bool',
        boolVal: () => privacy.showProfileViews,
        run: () => togglePrivacySetting('showProfileViews', 'Visitas no perfil'),
      },
      {
        k: 'showActivityStatus',
        label: 'Mostrar status e jogo atual',
        desc: 'Mostra se você está online ou qual jogo está aberto agora.',
        type: 'bool',
        boolVal: () => privacy.showActivityStatus,
        run: () => togglePrivacySetting('showActivityStatus', 'Status online'),
      },
      {
        k: 'discoverableByEmail',
        label: 'Permitir busca por e-mail',
        desc: 'Controla se sua conta pode ser localizada através do e-mail.',
        type: 'bool',
        boolVal: () => privacy.discoverableByEmail,
        run: () => togglePrivacySetting('discoverableByEmail', 'Busca por e-mail'),
      },
      {
        k: 'nameCooldown',
        label: 'Troca de nome da conta',
        desc: authUser
          ? cd.allowed
            ? 'Você pode alterar seu nome agora. Após trocar, há espera de 7 dias.'
            : `Para evitar spam, aguarde ${formatNameCooldownPt(cd.remainingMs)} para trocar novamente.`
          : 'Conecte sua conta para ativar a proteção de 7 dias na troca de nome.',
        type: 'action',
        readOnly: true,
        val: () => (authUser ? (cd.allowed ? 'Liberada' : formatNameCooldownPt(cd.remainingMs)) : 'Sem conta'),
        run: () => {
          showToast(
            authUser
              ? cd.allowed
                ? 'Troca de nome disponível na aba Geral.'
                : `Aguarde ${formatNameCooldownPt(cd.remainingMs)} para trocar o nome.`
              : 'Conecte uma conta primeiro.'
          );
        },
      },
    ];
  }, [authUser, lastNameChangeAtMs, privacy, showToast, togglePrivacySetting]);

  const personalizePanelItems = useMemo<PanelItem[]>(
    () => [
      {
        k: 'bgMode',
        label: 'Tipo de fundo',
        desc: 'Ondas animadas, cor sólida, degradê ou uma foto sua.',
        type: 'choice',
        opts: ['Ondas animadas', 'Cor sólida', 'Degradê', 'Foto'],
      },
      {
        k: 'photo',
        label: 'Foto de fundo',
        desc: 'Escolha uma imagem da galeria para usar de fundo.',
        type: 'action',
        val: () => (photo ? 'Trocar ›' : 'Escolher ›'),
        run: () => fphotoRef.current?.click(),
      },
      {
        k: 'photoUrl',
        label: 'Foto por link',
        desc: 'Cole o endereço de uma imagem da internet.',
        type: 'url',
        val: () => (photo && !photo.startsWith('data:') ? 'Definida' : 'Colar link ›'),
      },
      {
        k: 'blur',
        label: 'Desfoque da foto',
        desc: 'De 0 a 10. Só vale no fundo com foto.',
        type: 'range',
        min: 0,
        max: 10,
        step: 1,
        fmt: (v) => String(v),
      },
      {
        k: 'dim',
        label: 'Escurecer a foto',
        desc: 'Deixa o menu mais legível sobre a foto.',
        type: 'range',
        min: 0,
        max: 80,
        step: 5,
        fmt: (v) => `${v}%`,
      },
      {
        k: 'theme',
        label: 'Cor das ondas',
        desc: 'Usada no fundo de ondas animadas.',
        type: 'choice',
        opts: availableThemes.map((t) => t.n),
      },
      {
        k: 'c1',
        label: 'Cor 1',
        desc: 'Usada na cor sólida e no degradê.',
        type: 'choice',
        opts: COLORS.map((c) => c.n),
      },
      {
        k: 'c2',
        label: 'Cor 2',
        desc: 'Segunda cor do degradê.',
        type: 'choice',
        opts: COLORS.map((c) => c.n),
      },
      {
        k: 'accent',
        label: 'Cor de destaque',
        desc: 'Borda e brilho do item selecionado.',
        type: 'choice',
        opts: ACCENTS.map((a) => a.n),
      },
      {
        k: 'tsize',
        label: 'Tamanho dos ícones',
        desc: 'Muda o tamanho dos jogos no menu.',
        type: 'choice',
        opts: ['Pequeno', 'Médio', 'Grande'],
      },
      {
        k: 'font',
        label: 'Fonte',
        desc: customFont
          ? `Usando fonte importada "${customFont.name}". Remova para voltar às padrões.`
          : 'Muda o estilo das letras do PS.',
        type: 'choice',
        opts: FONTS.map((f) => f.n),
      },
      {
        k: 'importFontFile',
        label: 'Importar arquivo de fonte',
        desc: 'Envie uma fonte .ttf, .otf, .woff ou .woff2 (até 1,5 MB).',
        type: 'action',
        val: () => (customFont?.source === 'file' ? `${customFont.name} ›` : 'Escolher ›'),
        run: () => ffontRef.current?.click(),
      },
      {
        k: 'importFontUrl',
        label: 'Importar fonte do Google Fonts',
        desc: 'Digite o nome (ex: Orbitron, Cinzel, Bungee) ou cole um link https://fonts.googleapis.com.',
        type: 'url',
        val: () => (customFont?.source === 'url' ? customFont.name : 'Digitar nome ou link ›'),
      },
      ...(customFont
        ? [
            {
              k: 'clearCustomFont',
              label: 'Remover fonte importada',
              desc: `Desativa "${customFont.name}" e volta para a fonte padrão.`,
              type: 'action' as const,
              val: () => 'Remover ›',
              run: () => {
                setCustomFont(null);
                saveCustomFont(localStorage, activeScopeRef.current, null);
                showToast('Fonte importada removida');
              },
            },
          ]
        : []),
      {
        k: 'gamebg',
        label: 'Fundo do jogo ao selecionar',
        desc: 'Mostra o background de cada jogo. Desligue para manter o seu fundo.',
        type: 'bool',
      },
      {
        k: 'avatar',
        label: 'Foto de perfil',
        desc: 'Escolha e recorte a parte exata da sua foto de perfil.',
        type: 'action',
        val: () => (avatar ? 'Trocar ›' : 'Escolher ›'),
        run: () => favatarRef.current?.click(),
      },
      {
        k: 'avatarClear',
        label: 'Remover foto de perfil',
        desc: 'Volta para a letra do seu nome.',
        type: 'action',
        run: () => {
          setAvatar('');
          saveScopedAsset(localStorage, 'ps_avatar', activeScopeRef.current, '');
          if (authUser) {
            void saveProfileAppearance({ user: authUser, photoUrl: '' }).catch(() => {});
          }
          showToast('Foto de perfil removida');
        },
      },
      {
        k: 'banner',
        label: 'Banner do perfil',
        desc: 'Escolha e recorte a imagem de capa do topo do perfil.',
        type: 'action',
        val: () => (banner ? 'Trocar ›' : 'Escolher ›'),
        run: () => fbannerRef.current?.click(),
      },
      {
        k: 'bannerClear',
        label: 'Remover banner do perfil',
        desc: 'Volta ao degradê clássico do PS no topo do perfil.',
        type: 'action',
        run: () => {
          setBanner('');
          saveScopedAsset(localStorage, 'ps_banner', activeScopeRef.current, '');
          if (authUser) {
            void saveProfileAppearance({ user: authUser, bannerUrl: '' }).catch(() => {});
          }
          showToast('Banner removido');
        },
      },
      {
        k: 'profAccent',
        label: 'Cor do perfil',
        desc: 'Destaque do avatar, banner e detalhes do seu perfil.',
        type: 'action',
        val: () => getProfileAccentPreset(profileAccent).label,
        run: () => {
          const idx = PROFILE_ACCENTS.findIndex((p) => p.id === profileAccent);
          const next = PROFILE_ACCENTS[(idx + 1) % PROFILE_ACCENTS.length];
          setProfileAccent(next.id);
          saveProfileAccent(localStorage, activeScopeRef.current, next.id);
          showToast(`Cor do perfil: ${next.label}`);
        },
      },
      {
        k: 'resetLook',
        label: 'Restaurar visual',
        desc: 'Volta o fundo, as cores, a fonte e o tamanho ao padrão.',
        type: 'action',
        run: () => {
          updateSettings((prev) => ({
            ...prev,
            bgMode: DEF_SETTINGS.bgMode,
            theme: DEF_SETTINGS.theme,
            c1: DEF_SETTINGS.c1,
            c2: DEF_SETTINGS.c2,
            blur: DEF_SETTINGS.blur,
            dim: DEF_SETTINGS.dim,
            accent: DEF_SETTINGS.accent,
            tsize: DEF_SETTINGS.tsize,
            font: DEF_SETTINGS.font,
            gamebg: DEF_SETTINGS.gamebg,
          }));
          setPhoto('');
          setPhotoTint(null);
          setCustomFont(null);
          saveCustomFont(localStorage, activeScopeRef.current, null);
          saveScopedAsset(localStorage, 'ps_photo', activeScopeRef.current, '');
          showToast('Visual restaurado');
        },
      },
    ],
    [authUser, availableThemes, photo, avatar, banner, customFont, profileAccent, showToast, updateSettings]
  );

  const currentPanelItems =
    activePanel === 'set'
      ? settingsTab === 'security'
        ? securityPanelItems
        : settingsPanelItems
      : personalizePanelItems;

  const openPanel = useCallback(
    (which: 'set' | 'per', rect: RectBox | null) => {
      appRectRef.current = rect;
      setMode('busy');
      setHomeAway(true);
      setActivePanel(which);
      if (which === 'set') setSettingsTab('general');
      setPanelIdx(0);
      setEditing(false);
      requestAnimationFrame(() => {
        const el = which === 'set' ? setPanelRef.current : perPanelRef.current;
        runRevealAnim(el, rect, settings.anim, () => setMode('app'));
      });
    },
    [setMode, settings.anim]
  );

  const openWeb = useCallback(
    (idx: number) => {
      const rect = idx >= 0 ? getRectFromElement(artRefs.current[idx]) : null;
      appRectRef.current = rect;
      setMode('busy');
      setHomeAway(true);
      setWebResetToken((t) => t + 1);
      setWebOpen(true);
      requestAnimationFrame(() => {
        runRevealAnim(webRef.current, rect, settings.anim, () => setMode('web'));
      });
    },
    [setMode, settings.anim]
  );

  const closeAppOrWeb = useCallback(() => {
    if (mode !== 'app' && mode !== 'web') return;
    const isWeb = mode === 'web';
    const el = isWeb
      ? webRef.current
      : activePanel === 'set'
      ? setPanelRef.current
      : perPanelRef.current;
    setMode('busy');
    playBackSound();
    runConcealAnim(el, appRectRef.current, settings.anim, () => {
      if (isWeb) {
        setWebOpen(false);
      } else {
        setActivePanel(null);
        setEditing(false);
      }
      setHomeAway(false);
      setMode('home');
    });
  }, [activePanel, mode, setMode, settings.anim]);

  const commitActivePlaySession = useCallback(() => {
    const active = playStartRef.current;
    if (!active) return;
    playStartRef.current = null;
    const durationMs = Math.max(1000, Date.now() - active.startedAt);
    const next = recordPlaySession(localStorage, activeScopeRef.current, {
      gameId: active.gameId,
      name: active.name,
      cover: active.cover,
      durationMs,
    });
    setPlayStats(next);
    if (authUser?.emailVerified) {
      void recordGlobalGameSession({
        user: authUser,
        gameId: active.gameId,
        gameName: active.name,
        durationMs,
        sourceKind: active.sourceKind,
        isUgc: active.isUgc,
      });
    }
  }, [authUser]);

  const revokeLocalRomUrl = useCallback(() => {
    if (localRomUrlRef.current) {
      URL.revokeObjectURL(localRomUrlRef.current);
      localRomUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    const onUnload = () => {
      commitActivePlaySession();
      revokeLocalRomUrl();
    };
    window.addEventListener('beforeunload', onUnload);
    return () => {
      window.removeEventListener('beforeunload', onUnload);
      revokeLocalRomUrl();
    };
  }, [commitActivePlaySession, revokeLocalRomUrl]);

  const launchGame = useCallback(
    (game: TileItem, idx: number) => {
      const isTopFrame = (() => {
        try {
          return window.self === window.top;
        } catch {
          return false;
        }
      })();
      if (
        requiresCrossOriginIsolation(game) &&
        !window.crossOriginIsolated &&
        isTopFrame
      ) {
        const targetUrl = buildIsolatedLaunchUrl(window.location.href, game.name);
        const go = () => {
          window.location.replace(targetUrl);
        };
        if ('serviceWorker' in navigator && !navigator.serviceWorker.controller) {
          void Promise.race([
            swReadyPromiseRef.current || navigator.serviceWorker.ready.then(() => {}),
            new Promise<void>((resolve) => setTimeout(resolve, 1000)),
          ]).finally(go);
        } else {
          go();
        }
        return;
      }

      const rect = idx >= 0 ? getRectFromElement(artRefs.current[idx]) : null;
      appRectRef.current = rect;
      setLibraryOpen(false);
      setFolderOpen(false);
      setStoreOpen(false);
      setProfileOpen(false);
      setMode('busy');
      setHomeAway(true);
      setLaunchingGame(game);
      setLaunchProgressReady(false);
      setLaunchEmptyNotice(false);
      setLaunchOpen(true);

      requestAnimationFrame(() => {
        runRevealAnim(launchRef.current, rect, settings.anim, () => {
          setMode('launch');
          requestAnimationFrame(() =>
            requestAnimationFrame(() => setLaunchProgressReady(true))
          );
          clearTimeout(launchTimerRef.current);
          launchTimerRef.current = setTimeout(() => {
            if (game.swf || game.url || game.htmlContent || (game.rom && game.core)) {
              if (!game.emptySlot) {
                playStartRef.current = {
                  gameId: game.id,
                  name: game.name,
                  cover: game.cover,
                  startedAt: Date.now(),
                  sourceKind: game.isUgc ? 'ugc' : game.rom ? 'rom' : 'builtin',
                  isUgc: game.isUgc,
                };
              }
              setPlayClosing(false);
              setPlayOpen(true);
              setMode('play');
              setTimeout(() => setLaunchOpen(false), 450);
            } else {
              setLaunchEmptyNotice(true);
            }
          }, 1600);
        });
      });
    },
    [setMode, settings.anim]
  );

  const autoGameLaunchedRef = useRef(false);
  useEffect(() => {
    if (!gamesLoaded || autoGameLaunchedRef.current) return;
    const targetName = readAutogameParam(window.location.search).toLowerCase();
    if (!targetName) return;

    const findMatch = (list: GameEntry[]): GameEntry | undefined => {
      for (const entry of list) {
        if (entry.kind === 'folder' && entry.folderGames) {
          const nested = findMatch(entry.folderGames);
          if (nested) return nested;
        } else if (
          entry.name.toLowerCase() === targetName ||
          entry.id.toLowerCase() === targetName
        ) {
          return entry;
        }
      }
      return undefined;
    };

    const match = findMatch(games);
    autoGameLaunchedRef.current = true;
    if (!match) return;
    const t = setTimeout(() => {
      launchGame(
        {
          id: match.id,
          name: match.name,
          desc: match.desc,
          game: true,
          c1: match.c1,
          c2: match.c2,
          cover: match.cover,
          bg: match.bg,
          url: match.url,
          swf: match.swf,
          rom: match.rom,
          core: match.core,
          platformLabel: match.platformLabel,
        },
        -1
      );
    }, 60);
    return () => clearTimeout(t);
  }, [games, gamesLoaded, launchGame]);

  const launchGameEntry = useCallback(
    (game: GameEntry) => {
      if (game.kind === 'folder' && game.folderGames) {
        playOkSound();
        openFolder(game, libraryOpen ? 'library' : 'home', null);
        return;
      }
      playStartGameSound();
      launchGame(
        {
          id: game.id,
          name: game.name,
          desc: game.desc,
          game: true,
          c1: game.c1,
          c2: game.c2,
          cover: game.cover,
          bg: game.bg,
          url: game.url,
          swf: game.swf,
          rom: game.rom,
          core: game.core,
          platformLabel: game.platformLabel,
          isUgc: game.isUgc,
          sandboxed: game.sandboxed,
          htmlContent: game.htmlContent,
        },
        -1
      );
    },
    [launchGame, libraryOpen, openFolder]
  );

  const handleOpenLocalRom = useCallback(
    (file: File, coreOverride?: string) => {
      const ext = getFileExtension(file.name);
      const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || file.name;
      if (ext === '.swf') {
        revokeLocalRomUrl();
        const blobUrl = URL.createObjectURL(file);
        localRomUrlRef.current = blobUrl;
        playStartGameSound();
        launchGame(
          {
            id: `local_swf_${baseName.toLowerCase()}`,
            name: baseName,
            desc: 'Flash local',
            game: true,
            c1: '#c2410c',
            c2: '#431407',
            swf: blobUrl,
            platformLabel: 'Flash',
          },
          -1
        );
        return;
      }

      const coreInfo = detectEmulatorCore(file.name, coreOverride);
      if (!coreInfo) {
        if (ext === '.exe') {
          showToast('Arquivos .exe não rodam no navegador. Use ROMs (GBA, SNES, N64, PS1, PSP...) ou .swf.', 4500);
        } else {
          showToast('Formato não suportado. Use GBA, GB, GBC, SNES, NES, N64, NDS, Mega Drive, PS1, PSP ou .swf.', 4500);
        }
        return;
      }

      revokeLocalRomUrl();
      const blobUrl = URL.createObjectURL(file);
      localRomUrlRef.current = blobUrl;
      playStartGameSound();
      launchGame(
        {
          id: `local_rom_${coreInfo.core}_${baseName.toLowerCase()}`,
          name: baseName,
          desc: coreInfo.fullName,
          game: true,
          c1: '#1d4ed8',
          c2: '#0f172a',
          rom: blobUrl,
          core: coreInfo.core,
          platformLabel: coreInfo.label,
        },
        -1
      );
    },
    [launchGame, revokeLocalRomUrl, showToast]
  );

  const closeLaunch = useCallback(() => {
    clearTimeout(launchTimerRef.current);
    setMode('busy');
    playExitGameSound();
    runConcealAnim(launchRef.current, appRectRef.current, settings.anim, () => {
      setLaunchOpen(false);
      setLaunchingGame(null);
      revokeLocalRomUrl();
      setHomeAway(false);
      setMode('home');
    });
  }, [revokeLocalRomUrl, setMode, settings.anim]);

  const exitPlay = useCallback(() => {
    commitActivePlaySession();
    setMode('busy');
    playExitGameSound();
    setPlayClosing(true);
    const hasCoiFlag = new URLSearchParams(window.location.search).get(COI_QUERY_PARAM) === '1';
    setTimeout(() => {
      setPlayOpen(false);
      setPlayClosing(false);
      setLaunchingGame(null);
      revokeLocalRomUrl();
      if (hasCoiFlag) {
        window.location.replace(buildNonIsolatedReturnUrl(window.location.href));
        return;
      }
      setHomeAway(false);
      setMode('home');
    }, 360);
  }, [commitActivePlaySession, revokeLocalRomUrl, setMode]);

  const handleCreateFolder = useCallback(
    (params: { name: string; desc: string; c1: string; c2: string; initialGameIds: string[] }) => {
      setUserFolders((prev) => {
        const res = createUserFolder(prev, params);
        if (!res.folder) return prev;
        saveUserFolders(localStorage, activeScopeRef.current, res.folders);
        showToast(`Pasta "${res.folder.name}" criada no menu`);
        return res.folders;
      });
    },
    [showToast]
  );

  const handleAssignGameToFolder = useCallback(
    (gameId: string, folderId: string | null) => {
      setUserFolders((prev) => {
        const next = assignGameToUserFolder(prev, gameId, folderId);
        saveUserFolders(localStorage, activeScopeRef.current, next);
        return next;
      });
      showToast(folderId ? 'Jogo movido para a pasta' : 'Jogo movido para o menu principal');
    },
    [showToast]
  );

  const handleToggleGameInFolder = useCallback((folderId: string, gameId: string) => {
    setUserFolders((prev) => {
      const res = toggleGameInUserFolder(prev, folderId, gameId);
      saveUserFolders(localStorage, activeScopeRef.current, res.folders);
      return res.folders;
    });
  }, []);

  const handleRenameFolder = useCallback(
    (folderId: string, name: string, desc?: string) => {
      setUserFolders((prev) => {
        const next = renameUserFolder(prev, folderId, { name, desc });
        saveUserFolders(localStorage, activeScopeRef.current, next);
        return next;
      });
      showToast('Pasta renomeada');
    },
    [showToast]
  );

  const handleDeleteFolder = useCallback(
    (folderId: string) => {
      setUserFolders((prev) => {
        const next = deleteUserFolder(prev, folderId);
        saveUserFolders(localStorage, activeScopeRef.current, next);
        return next;
      });
      showToast('Pasta removida (jogos mantidos no menu)');
      closeFolder();
    },
    [closeFolder, showToast]
  );

  const handleInstallUgc = useCallback(
    (ugc: UgcGameRecord) => {
      const res = installUgcRecord(localStorage, activeScopeRef.current, ugc);
      setInstalledUgc(res.records);
      showToast(
        res.saved
          ? `"${ugc.title}" instalado no seu menu!`
          : `"${ugc.title}" adicionado (armazenamento cheio para salvar).`
      );
    },
    [showToast]
  );

  const handleUninstallUgc = useCallback(
    (gameId: string) => {
      const next = uninstallUgcRecord(localStorage, activeScopeRef.current, gameId);
      setInstalledUgc(next);
      showToast('Jogo removido do seu menu');
    },
    [showToast]
  );

  const activateTile = useCallback(
    (it: TileItem, idx: number) => {
      unlockAudio();
      if (it.id === 'store') {
        playOkSound();
        openStore(getRectFromElement(artRefs.current[idx]));
      } else if (it.id === 'lib') {
        playOkSound();
        openLibrary(getRectFromElement(artRefs.current[idx]));
      } else if (it.id === 'news') {
        playOkSound();
        openNews(getRectFromElement(artRefs.current[idx]));
      } else if (it.id === 'prof') {
        playOkSound();
        openProfile(getRectFromElement(artRefs.current[idx]));
      } else if (it.id === 'web') {
        playOkSound();
        openWeb(idx);
      } else if (it.id === 'per') {
        playOkSound();
        openPanel('per', getRectFromElement(artRefs.current[idx]));
      } else if (it.id === 'cfg') {
        playOkSound();
        openPanel('set', getRectFromElement(artRefs.current[idx]));
      } else if (it.kind === 'folder' && it.folderGames) {
        playOkSound();
        openFolder(
          {
            id: it.id,
            name: it.name,
            baseName: it.name,
            kind: 'folder',
            isUserFolder: it.isUserFolder,
            c1: it.c1 || '#1f5bc4',
            c2: it.c2 || '#123a8c',
            cover: it.cover || '',
            bg: it.bg || '',
            url: '',
            swf: '',
            platformLabel: it.platformLabel,
            desc: it.desc,
            folderGames: it.folderGames,
          },
          'home',
          getRectFromElement(artRefs.current[idx])
        );
      } else {
        playStartGameSound();
        launchGame(it, idx);
      }
    },
    [launchGame, openFolder, openLibrary, openNews, openPanel, openProfile, openStore, openWeb]
  );

  const closeMenu = useCallback(
    (withSound = true) => {
      setMenuOpen(false);
      setMode('home');
      if (withSound) playBackSound();
    },
    [setMode]
  );

  const openQuickMenu = useCallback(() => {
    setMode('menu');
    setMenuTitle('Menu rápido');
    setMenuIdx(0);
    setMenuItems([
      {
        label: 'Criar pasta no menu',
        iconName: 'folderNew',
        run: () => {
          closeMenu(false);
          setFolderModalState({ kind: 'create' });
        },
      },
      {
        label: 'Play Store',
        iconName: 'store',
        run: () => {
          closeMenu(false);
          openStore(null);
        },
      },
      {
        label: 'Biblioteca',
        iconName: 'lib',
        run: () => {
          closeMenu(false);
          openLibrary(null);
        },
      },
      {
        label: 'Sons do menu',
        iconName: 'sound',
        on: settings.sound,
        run: (it) => {
          updateSettings((prev) => {
            const next = !prev.sound;
            it.on = next;
            return { ...prev, sound: next };
          });
        },
      },
      {
        label: 'Música de fundo',
        iconName: 'music',
        on: settings.music,
        run: (it) => {
          updateSettings((prev) => {
            const next = !prev.music;
            it.on = next;
            return { ...prev, music: next };
          });
        },
      },
      {
        label: 'Transições animadas',
        iconName: 'anim',
        on: settings.anim,
        run: (it) => {
          updateSettings((prev) => {
            const next = !prev.anim;
            it.on = next;
            return { ...prev, anim: next };
          });
        },
      },
      {
        label: 'Mostrar relógio',
        iconName: 'clock',
        on: settings.clock,
        run: (it) => {
          updateSettings((prev) => {
            const next = !prev.clock;
            it.on = next;
            return { ...prev, clock: next };
          });
        },
      },
      {
        label: 'Perfil e Amigos',
        iconName: 'profile',
        run: () => {
          closeMenu(false);
          openProfile(null);
        },
      },
      {
        label: 'Personalizar',
        iconName: 'personalize',
        run: () => {
          closeMenu(false);
          openPanel('per', null);
        },
      },
      {
        label: 'Configurações',
        iconName: 'settings',
        run: () => {
          closeMenu(false);
          openPanel('set', null);
        },
      },
      {
        label: 'Voltar ao primeiro jogo',
        iconName: 'homeFirst',
        run: () => {
          closeMenu(false);
          selectTile(0, false);
          playBackSound();
        },
      },
    ]);
    setMenuOpen(true);
    playMenuOpenSound();
  }, [closeMenu, openLibrary, openPanel, openProfile, openStore, selectTile, setMode, settings.anim, settings.clock, settings.music, settings.sound, updateSettings]);

  const openTileOptions = useCallback(() => {
    const it = items[sel];
    if (!it) return;
    const isRealGame = Boolean(it.game && !it.emptySlot && it.kind !== 'folder');
    setMode('menu');
    setMenuTitle(it.name);
    setMenuIdx(0);
    setMenuItems([
      {
        label: it.sys || it.kind === 'folder' ? 'Abrir' : 'Iniciar',
        iconName: 'play',
        run: () => {
          closeMenu(false);
          activateTile(it, sel);
        },
      },
      ...(isRealGame
        ? [
            {
              label: 'Mover para pasta...',
              iconName: 'folderMove',
              run: () => {
                closeMenu(false);
                setFolderModalState({ kind: 'move', gameId: it.id, gameName: it.name });
              },
            },
          ]
        : []),
      {
        label: 'Criar pasta no menu',
        iconName: 'folderNew',
        run: () => {
          closeMenu(false);
          setFolderModalState({ kind: 'create', initialGameId: isRealGame ? it.id : undefined });
        },
      },
      {
        label: 'Informações',
        iconName: 'about',
        sub: it.desc,
        run: () => showToast(it.desc || it.name),
      },
    ]);
    setMenuOpen(true);
    playMenuOpenSound();
  }, [activateTile, closeMenu, items, sel, setMode, showToast]);

  const adjustPanelItem = useCallback(
    (index: number, dir: -1 | 1) => {
      const it = currentPanelItems[index];
      if (!it) return;
      if (it.type === 'bool') {
        if (it.boolVal && it.run) {
          it.run();
          playTickSound();
          return;
        }
        updateSettings((prev) => ({
          ...prev,
          [it.k]: !prev[it.k as keyof SettingsState],
        }));
        playTickSound();
        return;
      } else if (it.type === 'range') {
        const min = it.min ?? 0;
        const max = it.max ?? 100;
        const step = it.step ?? 1;
        let nextVolOverride: number | undefined;
        updateSettings((prev) => {
          const nextVal = Math.max(
            min,
            Math.min(max, Number(prev[it.k as keyof SettingsState]) + dir * step)
          );
          if (it.k === 'vol') nextVolOverride = nextVal;
          return { ...prev, [it.k]: nextVal };
        });
        playTickSound(nextVolOverride);
        return;
      } else if (it.type === 'choice' && it.opts) {
        const len = it.opts.length;
        updateSettings((prev) => {
          const nextVal = (Number(prev[it.k as keyof SettingsState]) + dir + len) % len;
          if (it.k === 'bgMode' && nextVal === 3 && !photo) {
            showToast('Agora escolha uma imagem em "Foto de fundo"');
          }
          if (it.k === 'font' && customFont) {
            setCustomFont(null);
            saveCustomFont(localStorage, activeScopeRef.current, null);
          }
          return { ...prev, [it.k]: nextVal };
        });
      } else {
        return;
      }
      playMoveSound();
    },
    [currentPanelItems, customFont, photo, showToast, updateSettings]
  );

  const setPanelRange = useCallback(
    (index: number, value: number) => {
      const it = currentPanelItems[index];
      if (!it || it.type !== 'range') return;
      const min = it.min ?? 0;
      const max = it.max ?? 100;
      const clamped = Math.max(min, Math.min(max, Math.round(value)));
      updateSettings((prev) => ({
        ...prev,
        [it.k]: clamped,
      }));
      playTickSound(it.k === 'vol' ? clamped : undefined);
    },
    [currentPanelItems, updateSettings]
  );

  const activatePanelItem = useCallback(
    (index: number) => {
      const it = currentPanelItems[index];
      if (!it) return;
      if (it.type === 'bool' || it.type === 'choice') {
        adjustPanelItem(index, 1);
      } else if (it.type === 'range') {
        const min = it.min ?? 0;
        const max = it.max ?? 100;
        const step = it.step ?? 1;
        let nextVolOverride: number | undefined;
        updateSettings((prev) => {
          const cur = Number(prev[it.k as keyof SettingsState]);
          const nextVal = cur >= max ? min : cur + step;
          if (it.k === 'vol') nextVolOverride = nextVal;
          return { ...prev, [it.k]: nextVal };
        });
        playTickSound(nextVolOverride);
      } else if (it.type === 'text' || it.type === 'url') {
        if (it.readOnly) {
          const cd = getNameChangeCooldownState(lastNameChangeAtMs);
          showToast(
            it.k === 'name' && !cd.allowed
              ? `Você pode trocar o nome novamente em ${formatNameCooldownPt(cd.remainingMs)}.`
              : 'Esta opção não pode ser alterada agora.'
          );
          return;
        }
        setEditing(true);
      } else if (it.run) {
        playOkSound();
        it.run();
      }
    },
    [adjustPanelItem, currentPanelItems, lastNameChangeAtMs, showToast, updateSettings]
  );

  const commitPanelText = useCallback(
    (it: PanelItem, value: string) => {
      if (it.k === 'name') {
        const clean = value.trim().slice(0, 32);
        if (!clean) return;
        if (authUser && clean !== savedAccountName) {
          const cd = getNameChangeCooldownState(lastNameChangeAtMs);
          if (!cd.allowed) {
            showToast(`Troca de nome bloqueada: ${formatNameCooldownPt(cd.remainingMs)}.`, 4000);
            return;
          }
        }
        if (authUser) {
          void saveUserProfile({ user: authUser, accountName: clean })
            .then((saved) => {
              setSavedAccountName(saved.accountName);
              setLastNameChangeAtMs(saved.lastNameChangeAtMs ?? Date.now());
              updateSettings((prev) => ({ ...prev, name: saved.accountName }));
              rememberAccountSlot(authUser, saved.accountName);
              showToast('Nome atualizado! Próxima troca liberada em 7 dias.');
            })
            .catch((err) => {
              showToast(err instanceof Error ? err.message : 'Erro ao salvar o nome na nuvem', 4000);
            });
          return;
        }
        updateSettings((prev) => ({ ...prev, name: clean }));
      } else if (it.k === 'photoUrl') {
        const safeUrl = sanitizeCssImageUrl(value, true);
        if (!safeUrl) {
          showToast('Use um link HTTPS válido de imagem (sem caracteres inválidos).', 3800);
          return;
        }
        setPhoto(safeUrl);
        setPhotoTint(null);
        updateSettings((prev) => ({ ...prev, bgMode: 3 }));
        saveScopedAsset(localStorage, 'ps_photo', activeScopeRef.current, safeUrl);
        showToast('Foto de fundo aplicada');
      } else if (it.k === 'importFontUrl') {
        const parsed = parseFontUrlOrName(value);
        if (!parsed.ok) {
          showToast(parsed.error, 4000);
          return;
        }
        const record: CustomFontRecord = {
          name: parsed.name,
          source: 'url',
          stylesheetUrl: parsed.stylesheetUrl,
          familyCss: buildFontFamilyCss(parsed.name),
          updatedAt: Date.now(),
        };
        setCustomFont(record);
        saveCustomFont(localStorage, activeScopeRef.current, record);
        showToast(`Fonte "${parsed.name}" aplicada!`);
      }
    },
    [authUser, lastNameChangeAtMs, rememberAccountSlot, savedAccountName, showToast, updateSettings]
  );

  const startApp = useCallback(() => {
    if (mode !== 'off') return;
    unlockAudio();
    playLoginSound();
    setMode('busy');
    setIntroExiting(true);
    setHomeEnter(true);
    setTimeout(() => {
      setIntroVisible(false);
      setMode('home');
    }, settings.anim ? 550 : 0);
  }, [mode, setMode, settings.anim]);

  const handleIntroAddAccount = useCallback(async () => {
    unlockAudio();
    setAuthError('');
    setAuthBusy(true);
    try {
      const user = await signInWithEmailGoogle();
      setConnectedUids(getConnectedSessionUids());
      const profile = await loadUserProfile(user.uid);
      setLastNameChangeAtMs(profile?.lastNameChangeAtMs ?? null);
      if (profile?.accountName) {
        setSavedAccountName(profile.accountName);
        applyAccountScope(user.uid, profile.accountName);
        rememberAccountSlot(user, profile.accountName);
      } else {
        setSavedAccountName('');
        applyAccountScope(user.uid);
        rememberAccountSlot(user, user.displayName || (user.email?.split('@')[0] ?? 'Player'));
      }
      playOkSound();
    } catch (err) {
      const msg = formatAuthErrorMessage(err);
      setAuthError(msg);
      if (introVisible) {
        playErrorSound();
      } else {
        showToast(msg, 4500);
      }
    } finally {
      setAuthBusy(false);
    }
  }, [applyAccountScope, introVisible, rememberAccountSlot, showToast]);

  const handleSelectSavedAccount = useCallback(
    async (slot: SavedAccountSlot) => {
      unlockAudio();
      setAuthError('');
      if (authUser?.uid === slot.uid) {
        const resolvedName = savedAccountName || slot.accountName;
        if (resolvedName) {
          applyAccountScope(slot.uid, resolvedName);
          startApp();
        }
        return;
      }
      setAuthBusy(true);
      try {
        // First try switching to an already-connected independent session (no popup).
        const restored = await switchToSavedSession(slot.uid);
        if (restored) {
          setConnectedUids(getConnectedSessionUids());
          const profile = await loadUserProfile(restored.uid).catch(() => null);
          setLastNameChangeAtMs(profile?.lastNameChangeAtMs ?? null);
          const resolvedName = profile?.accountName || slot.accountName;
          if (resolvedName) {
            setSavedAccountName(resolvedName);
            applyAccountScope(restored.uid, resolvedName);
            rememberAccountSlot(restored, resolvedName);
            startApp();
          } else {
            setSavedAccountName('');
            applyAccountScope(restored.uid);
            rememberAccountSlot(
              restored,
              restored.displayName || (restored.email?.split('@')[0] ?? 'Player')
            );
          }
          playOkSound();
          return;
        }

        // Fallback to Google sign-in only if this slot is not currently connected.
        const user = await signInWithEmailGoogle();
        setConnectedUids(getConnectedSessionUids());
        const profile = await loadUserProfile(user.uid);
        setLastNameChangeAtMs(profile?.lastNameChangeAtMs ?? null);
        if (profile?.accountName) {
          setSavedAccountName(profile.accountName);
          applyAccountScope(user.uid, profile.accountName);
          rememberAccountSlot(user, profile.accountName);
          if (user.uid === slot.uid) {
            startApp();
          }
        } else {
          setSavedAccountName('');
          applyAccountScope(user.uid);
          rememberAccountSlot(user, user.displayName || (user.email?.split('@')[0] ?? 'Player'));
        }
        playOkSound();
      } catch (err) {
        const msg = formatAuthErrorMessage(err);
        setAuthError(msg);
        if (introVisible) {
          playErrorSound();
        } else {
          showToast(msg, 4500);
        }
      } finally {
        setAuthBusy(false);
      }
    },
    [applyAccountScope, authUser, introVisible, rememberAccountSlot, savedAccountName, showToast, startApp]
  );

  const handleRemoveSavedAccount = useCallback(
    (uid: string) => {
      const next = removeSavedAccount(localStorage, uid);
      setSavedAccounts(next);
      showToast('Conta removida da tela inicial');
      void (async () => {
        try {
          if (authUser?.uid === uid || getConnectedSessionUids().includes(uid)) {
            await updatePresenceStatus(uid, 'offline', '').catch(() => {});
            await signOutAccount(uid);
          }
        } finally {
          setConnectedUids(getConnectedSessionUids());
          if (authUser?.uid === uid) {
            setSavedAccountName('');
            applyAccountScope(null);
          }
        }
      })();
    },
    [applyAccountScope, authUser, showToast]
  );

  const handleIntroContinueGuest = useCallback(async () => {
    unlockAudio();
    setAuthError('');
    switchToGuestSession();
    setConnectedUids(getConnectedSessionUids());
    setSavedAccountName('');
    applyAccountScope(null);
    startApp();
  }, [applyAccountScope, startApp]);

  const handleIntroSaveNameAndStart = useCallback(
    async (chosenName: string) => {
      const clean = chosenName.trim().slice(0, 32);
      if (!clean) return;
      if (!authUser) {
        startApp();
        return;
      }
      setAuthError('');
      setAuthBusy(true);
      try {
        const saved = await saveUserProfile({ user: authUser, accountName: clean });
        setSavedAccountName(saved.accountName);
        applyAccountScope(authUser.uid, saved.accountName);
        rememberAccountSlot(authUser, saved.accountName);
        startApp();
      } catch {
        playErrorSound();
        setAuthError('Não foi possível salvar o nome da conta. Verifique sua conexão.');
      } finally {
        setAuthBusy(false);
      }
    },
    [applyAccountScope, authUser, rememberAccountSlot, startApp]
  );

  const handleIntroSignOut = useCallback(async () => {
    setAuthBusy(true);
    setAuthError('');
    try {
      if (authUser) {
        await updatePresenceStatus(authUser.uid, 'offline', '').catch(() => {});
        await signOutAccount(authUser.uid);
      } else {
        await signOutAccount();
      }
      setConnectedUids(getConnectedSessionUids());
      setSavedAccountName('');
      applyAccountScope(null);
    } catch {
      playErrorSound();
      setAuthError('Erro ao sair da conta.');
    } finally {
      setAuthBusy(false);
    }
  }, [applyAccountScope, authUser]);

  const resolvedAvatar = useMemo(
    () => resolveProfileMediaUrl(avatar, allSagaPresets, games) || authUser?.photoURL || '',
    [allSagaPresets, authUser?.photoURL, avatar, games]
  );

  const accountAvatars = useMemo(() => {
    const map: Record<string, string> = {};
    savedAccounts.forEach((slot) => {
      const raw =
        authUser?.uid === slot.uid
          ? avatar
          : loadScopedAsset(localStorage, 'ps_avatar', getStorageScope(slot.uid));
      map[slot.uid] =
        resolveProfileMediaUrl(raw, allSagaPresets, games) ||
        resolveProfileMediaUrl(slot.photoUrl, allSagaPresets, games);
    });
    return map;
  }, [allSagaPresets, authUser?.uid, avatar, games, savedAccounts]);

  const guestAvatar = useMemo(() => {
    const raw = !authUser
      ? avatar
      : loadScopedAsset(localStorage, 'ps_avatar', getStorageScope(null));
    return resolveProfileMediaUrl(raw, allSagaPresets, games);
  }, [allSagaPresets, authUser, avatar, games]);

  const pressAction = useCallback(
    (a: ControllerAction) => {
      if (mode === 'off') {
        startApp();
        return;
      }
      if (mode === 'busy' || editing || secretModalOpen) return;
      unlockAudio();

      if (mode === 'home') {
        if (a === 'left') selectTile(sel - 1);
        else if (a === 'right') selectTile(sel + 1);
        else if (a === 'up' || a === 'down') playMoveSound();
        else if (a === 'cross') activateTile(items[sel], sel);
        else if (a === 'triangle') openTileOptions();
        else if (a === 'ps') openQuickMenu();
        else if (a === 'circle' && sel !== 0) {
          selectTile(0, false);
          playBackSound();
        }
      } else if (mode === 'menu') {
        if (a === 'up') {
          setMenuIdx((i) => (i + menuItems.length - 1) % menuItems.length);
          playMoveSound();
        } else if (a === 'down') {
          setMenuIdx((i) => (i + 1) % menuItems.length);
          playMoveSound();
        } else if (a === 'cross') {
          const item = menuItems[menuIdx];
          if (item) {
            playOkSound();
            item.run(item);
          }
        } else if (a === 'circle' || a === 'ps' || a === 'triangle') {
          closeMenu();
        }
      } else if (mode === 'app') {
        if (a === 'up') {
          setPanelIdx((i) => (i + currentPanelItems.length - 1) % currentPanelItems.length);
          playMoveSound();
        } else if (a === 'down') {
          setPanelIdx((i) => (i + 1) % currentPanelItems.length);
          playMoveSound();
        } else if (a === 'left') adjustPanelItem(panelIdx, -1);
        else if (a === 'right') adjustPanelItem(panelIdx, 1);
        else if (a === 'cross') activatePanelItem(panelIdx);
        else if (a === 'circle' || a === 'ps') closeAppOrWeb();
      } else if (mode === 'about') {
        if (a === 'circle' || a === 'ps') closeAbout();
      } else if (mode === 'profile') {
        if (a === 'circle' || a === 'ps') closeProfile();
      } else if (mode === 'news') {
        if (a === 'circle' || a === 'ps') closeNews();
      } else if (mode === 'library') {
        if (a === 'circle' || a === 'ps') closeLibrary();
      } else if (mode === 'folder') {
        if (a === 'circle' || a === 'ps') closeFolder();
      } else if (mode === 'store') {
        if (a === 'circle' || a === 'ps') closeStore();
      } else if (mode === 'web') {
        if (a === 'ps') closeAppOrWeb();
      } else if (mode === 'launch') {
        if (a === 'circle' || a === 'ps') closeLaunch();
      } else if (mode === 'play') {
        if (a === 'ps') exitPlay();
      }
    },
    [
      activatePanelItem,
      activateTile,
      adjustPanelItem,
      closeAbout,
      closeAppOrWeb,
      closeFolder,
      closeLaunch,
      closeLibrary,
      closeMenu,
      closeNews,
      closeProfile,
      closeStore,
      currentPanelItems.length,
      editing,
      exitPlay,
      items,
      menuIdx,
      menuItems,
      mode,
      openQuickMenu,
      openTileOptions,
      panelIdx,
      sel,
      selectTile,
      startApp,
    ]
  );

  const pressActionRef = useRef(pressAction);
  pressActionRef.current = pressAction;
  const modeRef = useRef(mode);
  modeRef.current = mode;

  // Global keyboard & wheel handlers
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      if (e.key === 'k' || e.key === 'K') {
        document.body.classList.toggle('showpad');
        return;
      }
      if (modeRef.current === 'off') {
        return;
      }
      if (modeRef.current === 'play') {
        if (e.key === 'Escape') {
          exitPlay();
          return;
        }
        const kc = e.keyCode || e.which || 0;
        const isRemoteNav = Boolean(resolveFireStickAction(e.key || '', kc, e.code || ''));
        if (isRemoteNav) {
          e.preventDefault();
          const frame = document.getElementById('frame') as HTMLIFrameElement | null;
          if (frame) {
            const origin = window.location.origin === 'null' ? '*' : window.location.origin;
            try {
              frame.focus();
              frame.contentWindow?.postMessage(
                { type: 'ps-remote-key', phase: 'keydown', key: e.key, code: e.code, keyCode: kc },
                origin
              );
            } catch {
              // ignore cross-origin postMessage restrictions
            }
          }
        }
        return;
      }
      if (modeRef.current === 'web') {
        if (e.key === 'Escape') {
          e.preventDefault();
          closeAppOrWeb();
        }
        return;
      }
      if (
        modeRef.current === 'home' ||
        modeRef.current === 'about' ||
        modeRef.current === 'menu'
      ) {
        const res = matchSecretKeyBuffer(secretKeyBufRef.current, e.key);
        secretKeyBufRef.current = res.nextBuffer;
        if (res.matched) {
          e.preventDefault();
          if (modeRef.current === 'menu') {
            setMenuOpen(false);
            setMode('home');
          }
          unlockAudio();
          playNotifySound();
          setSecretModalOpen(true);
          return;
        }
      }
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const action = KEY_MAP[k];
      if (action) {
        e.preventDefault();
        pressActionRef.current(action);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (modeRef.current !== 'play') return;
      const kc = e.keyCode || e.which || 0;
      const isRemoteNav = Boolean(resolveFireStickAction(e.key || '', kc, e.code || ''));
      if (isRemoteNav) {
        e.preventDefault();
        const frame = document.getElementById('frame') as HTMLIFrameElement | null;
        const origin = window.location.origin === 'null' ? '*' : window.location.origin;
        try {
          frame?.contentWindow?.postMessage(
            { type: 'ps-remote-key', phase: 'keyup', key: e.key, code: e.code, keyCode: kc },
            origin
          );
        } catch {
          // ignore
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (modeRef.current !== 'home') return;
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(d) < 8) return;
      pressActionRef.current(d > 0 ? 'right' : 'left');
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('wheel', onWheel, { passive: true });
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp, true);
      window.removeEventListener('wheel', onWheel);
    };
  }, [closeAppOrWeb, exitPlay, startApp]);

  // Gamepad API polling
  useEffect(() => {
    let ok = true;
    let rafId = 0;
    const gst: Record<string, number> = {};

    const gpress = (key: string, down: boolean, action: ControllerAction, rep: boolean) => {
      const now = performance.now();
      if (!down) {
        gst[key] = 0;
        return;
      }
      if (!gst[key]) {
        gst[key] = now + (rep ? 380 : 1e9);
        pressActionRef.current(action);
      } else if (rep && now > gst[key]) {
        gst[key] = now + 110;
        pressActionRef.current(action);
      }
    };

    const poll = () => {
      if (!ok) return;
      let gps: Array<Gamepad | null> = [];
      try {
        gps = navigator.getGamepads ? Array.from(navigator.getGamepads()) : [];
      } catch {
        ok = false;
        return;
      }
      for (const g of gps) {
        if (!g) continue;
        for (const [bStr, action] of Object.entries(GP_MAP)) {
          const b = Number(bStr);
          gpress(
            `${g.index}b${b}`,
            Boolean(g.buttons[b] && g.buttons[b].pressed),
            action,
            action === 'up' || action === 'down' || action === 'left' || action === 'right'
          );
        }
        const ax = g.axes[0] || 0;
        const ay = g.axes[1] || 0;
        gpress(`${g.index}axl`, ax < -0.6, 'left', true);
        gpress(`${g.index}axr`, ax > 0.6, 'right', true);
        gpress(`${g.index}axu`, ay < -0.6, 'up', true);
        gpress(`${g.index}axd`, ay > 0.6, 'down', true);
      }
      rafId = requestAnimationFrame(poll);
    };

    const onConnect = () => showToast('Controle conectado');
    window.addEventListener('gamepadconnected', onConnect);
    rafId = requestAnimationFrame(poll);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('gamepadconnected', onConnect);
    };
  }, [showToast]);

  return (
    <>
      <div id="app">
        <WaveCanvas
          settings={settings}
          photo={photo}
          selectedItem={introVisible ? undefined : items[sel]}
          themes={availableThemes}
          paused={
            playOpen ||
            webOpen ||
            aboutOpen ||
            profileOpen ||
            newsOpen ||
            libraryOpen ||
            folderOpen ||
            storeOpen ||
            secretModalOpen ||
            Boolean(activePanel) ||
            (!introVisible && Boolean(items[sel]?.game && settings.gamebg))
          }
        />

        <div
          id="home"
          className={`${homeEnter ? 'enter ' : ''}${homeAway ? 'away' : ''}`.trim()}
        >
          <TopBar
            playerName={settings.name}
            userEmail={authUser?.email || ''}
            avatar={resolvedAvatar}
            showClock={settings.clock}
            statusColor={getPresenceMeta(customPresence.mode).color}
            statusLabel={getPresenceMeta(customPresence.mode).label}
            statusNote={customPresence.note}
            unreadCount={activeUnreadCount}
            onUserClick={() => {
              unlockAudio();
              playOkSound();
              openProfile(null);
            }}
            onOpenStore={() => openStore(null)}
            onOpenNews={() => openNews(null)}
            onOpenLibrary={() => openLibrary(null)}
            onOpenWeb={() => openWeb(items.findIndex((x) => x.id === 'web'))}
            onOpenPersonalize={() => openPanel('per', null)}
            onOpenSettings={() => openPanel('set', null)}
          />
          <TileRow
            items={items}
            selectedIndex={sel}
            unitPx={unitPx}
            tileScale={tileScale}
            mode={mode}
            onSelect={(idx) => {
              unlockAudio();
              selectTile(idx);
            }}
            onActivate={activateTile}
            artRefs={artRefs}
          />
        </div>

        <VirtualPad onAction={pressAction} />

        <QuickMenu
          open={menuOpen}
          title={menuTitle}
          items={menuItems}
          selectedIndex={menuIdx}
          onHover={setMenuIdx}
          onSelectItem={(idx) => {
            setMenuIdx(idx);
            const item = menuItems[idx];
            if (item) {
              playOkSound();
              item.run(item);
            }
          }}
          onClose={() => closeMenu(true)}
        />

        <SettingsPanel
          id="set"
          title="Configurações"
          open={activePanel === 'set'}
          items={settingsTab === 'security' ? securityPanelItems : settingsPanelItems}
          selectedIndex={panelIdx}
          settings={settings}
          editing={editing}
          sidebarTabs={[
            { id: 'general', label: 'Geral', desc: 'Áudio, conta e tela', icon: 'general' },
            { id: 'security', label: 'Segurança', desc: 'Privacidade e proteção', icon: 'security' },
          ]}
          activeSidebarTab={settingsTab}
          onSelectSidebarTab={(tabId) => {
            const next = tabId === 'security' ? 'security' : 'general';
            if (next === settingsTab) return;
            setSettingsTab(next);
            setPanelIdx(0);
            setEditing(false);
          }}
          onSetEditing={setEditing}
          onHover={setPanelIdx}
          onAdjust={adjustPanelItem}
          onSetRange={setPanelRange}
          onActivate={activatePanelItem}
          onCommitText={commitPanelText}
          onBack={closeAppOrWeb}
          panelRef={setPanelRef}
        />

        <SettingsPanel
          id="per"
          title="Personalizar"
          open={activePanel === 'per'}
          items={personalizePanelItems}
          selectedIndex={panelIdx}
          settings={settings}
          editing={editing}
          onSetEditing={setEditing}
          onHover={setPanelIdx}
          onAdjust={adjustPanelItem}
          onSetRange={setPanelRange}
          onActivate={activatePanelItem}
          onCommitText={commitPanelText}
          onBack={closeAppOrWeb}
          panelRef={perPanelRef}
        />

        <input
          ref={fphotoRef}
          type="file"
          id="fphoto"
          accept="image/*"
          hidden
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            try {
              const dataUrl = await readImageDataUrl(file, 1600);
              setPhoto(dataUrl);
              setPhotoTint(null);
              updateSettings((prev) => ({ ...prev, bgMode: 3 }));
              const ok = saveScopedAsset(localStorage, 'ps_photo', activeScopeRef.current, dataUrl);
              if (!ok) {
                showToast('Foto aplicada, mas é grande demais para ficar salva');
                return;
              }
              showToast('Foto de fundo aplicada');
            } catch {
              showToast('Não foi possível ler essa imagem');
            }
          }}
        />

        <input
          ref={favatarRef}
          type="file"
          id="favatar"
          accept="image/*"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => {
              if (typeof reader.result === 'string') {
                setCropState({ open: true, kind: 'avatar', src: reader.result });
              }
            };
            reader.onerror = () => showToast('Não foi possível ler essa imagem');
            reader.readAsDataURL(file);
          }}
        />

        <input
          ref={fbannerRef}
          type="file"
          id="fbanner"
          accept="image/*"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => {
              if (typeof reader.result === 'string') {
                setCropState({ open: true, kind: 'banner', src: reader.result });
              }
            };
            reader.onerror = () => showToast('Não foi possível ler essa imagem');
            reader.readAsDataURL(file);
          }}
        />

        <input
          ref={ffontRef}
          type="file"
          id="ffont"
          accept=".ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            if (file.size > MAX_CUSTOM_FONT_BYTES) {
              showToast('Arquivo muito grande (máximo 1,5 MB). Prefira .woff2 ou importe pelo nome.', 4500);
              return;
            }
            const reader = new FileReader();
            reader.onload = () => {
              const dataUrl = typeof reader.result === 'string' ? reader.result : '';
              const res = buildCustomFontFromFile(file.name, file.size, dataUrl);
              if (!res.ok) {
                showToast(res.error, 4000);
                return;
              }
              setCustomFont(res.record);
              const saved = saveCustomFont(localStorage, activeScopeRef.current, res.record);
              showToast(
                saved
                  ? `Fonte "${res.record.name}" importada!`
                  : `Fonte "${res.record.name}" aplicada (espaço cheio para salvar).`,
                3500
              );
            };
            reader.onerror = () => showToast('Não foi possível ler o arquivo de fonte');
            reader.readAsDataURL(file);
          }}
        />

        <AboutScreen
          open={aboutOpen}
          onClose={closeAbout}
          aboutRef={aboutRef}
          onUnlockSecretTutorial={() => setSecretModalOpen(true)}
        />

        <LibraryScreen
          open={libraryOpen}
          games={menuGames}
          playStats={playStats}
          onLaunchGame={launchGameEntry}
          onOpenLocalRom={handleOpenLocalRom}
          onCreateFolder={() => setFolderModalState({ kind: 'create' })}
          onMoveToFolder={(g) =>
            setFolderModalState({ kind: 'move', gameId: g.id, gameName: g.name })
          }
          onClose={closeLibrary}
          libraryRef={libraryRef}
        />

        <FolderScreen
          open={folderOpen}
          folder={activeFolder}
          selectableGames={mergedFolders.selectableGames}
          onLaunchGame={launchGameEntry}
          onToggleGameInFolder={handleToggleGameInFolder}
          onRenameFolder={handleRenameFolder}
          onDeleteFolder={handleDeleteFolder}
          onClose={closeFolder}
          folderRef={folderRef}
        />

        <StoreScreen
          open={storeOpen}
          authUser={authUser}
          playerName={settings.name}
          builtinGames={games}
          localPlayStats={playStats}
          installedUgcIds={installedUgc.map((u) => u.id)}
          onLaunchGame={launchGameEntry}
          onInstallUgc={handleInstallUgc}
          onUninstallUgc={handleUninstallUgc}
          onConnectEmail={handleIntroAddAccount}
          onShowToast={showToast}
          onClose={closeStore}
          storeRef={storeRef}
        />

        <FolderModal
          state={folderModalState}
          folders={userFolders}
          selectableGames={mergedFolders.selectableGames}
          gameToFolderMap={mergedFolders.gameToFolderMap}
          onCreateFolder={handleCreateFolder}
          onAssignGameToFolder={handleAssignGameToFolder}
          onClose={() => setFolderModalState(null)}
        />

        <NewsScreen
          open={newsOpen}
          authUser={authUser}
          notifications={notifications}
          onConnectEmail={handleIntroAddAccount}
          onNavigateProfile={handleNewsNavigateProfile}
          onShowToast={showToast}
          onClose={closeNews}
          newsRef={newsRef}
        />

        <ProfileScreen
          open={profileOpen}
          authUser={authUser}
          playerName={settings.name}
          localAvatar={avatar}
          localBanner={banner}
          customPresence={customPresence}
          profileAccent={profileAccent}
          playStats={playStats}
          games={games}
          currentStatus={livePresenceStatus}
          currentGame={livePresenceGame}
          guestBio={guestBio}
          guestFriends={guestFriends}
          onSaveGuestBio={(rawBio) => {
            const check = moderateBio(rawBio);
            if (!check.allowed) {
              return { ok: false, error: check.reason || 'Biografia recusada pela moderação.' };
            }
            saveGuestBio(localStorage, activeScopeRef.current, check.sanitized);
            setGuestBio(check.sanitized);
            showPsBanner(
              {
                kind: 'info',
                title: 'Biografia atualizada',
                body: 'Seu texto foi salvo neste perfil',
              },
              { silent: true, durationMs: 2600 }
            );
            return { ok: true };
          }}
          onAddGuestFriend={(rawName) => {
            const res = addGuestFriendByName(
              localStorage,
              activeScopeRef.current,
              rawName,
              settings.name
            );
            if (res.status === 'added') {
              setGuestFriends(res.friends);
              showPsBanner({
                kind: 'friend_accepted',
                title: 'Amigo adicionado',
                body: `${res.entry?.name || rawName} · chat bloqueado sem e-mail`,
              });
              return { ok: true, msg: res.message };
            }
            showToast(res.message);
            return { ok: false, msg: res.message };
          }}
          onRemoveGuestFriend={(friendId) => {
            const next = removeGuestFriend(localStorage, activeScopeRef.current, friendId);
            setGuestFriends(next);
            showToast('Amigo removido da lista');
          }}
          onConnectEmail={handleIntroAddAccount}
          onPickAvatar={() => favatarRef.current?.click()}
          onRemoveAvatar={() => {
            setAvatar('');
            saveScopedAsset(localStorage, 'ps_avatar', activeScopeRef.current, '');
            if (authUser) {
              void saveProfileAppearance({ user: authUser, photoUrl: '' }).catch(() => {});
            }
            showToast('Foto de perfil removida');
          }}
          onPickBanner={() => fbannerRef.current?.click()}
          onRemoveBanner={() => {
            setBanner('');
            saveScopedAsset(localStorage, 'ps_banner', activeScopeRef.current, '');
            if (authUser) {
              void saveProfileAppearance({ user: authUser, bannerUrl: '' }).catch(() => {});
            }
            showToast('Banner removido');
          }}
          onSelectPresetAvatar={(url, label) => {
            const storable =
              toCloudStorableMedia(url, 'avatar', SAGA_AVATAR_PRESETS, games) || url;
            setAvatar(storable);
            saveScopedAsset(localStorage, 'ps_avatar', activeScopeRef.current, storable);
            if (authUser) {
              void saveProfileAppearance({ user: authUser, photoUrl: storable }).catch(() => {});
            }
            showPsBanner(
              {
                kind: 'info',
                title: 'Foto de perfil aplicada',
                body: authUser
                  ? `${label} salva nesta conta e visível para outros`
                  : `${label} salva nesta conta`,
              },
              { silent: true, durationMs: 2600 }
            );
          }}
          onSelectPresetBanner={(url, label) => {
            const storable =
              toCloudStorableMedia(url, 'banner', SAGA_BANNER_PRESETS, games) || url;
            setBanner(storable);
            saveScopedAsset(localStorage, 'ps_banner', activeScopeRef.current, storable);
            if (authUser) {
              void saveProfileAppearance({ user: authUser, bannerUrl: storable }).catch(() => {});
            }
            showPsBanner(
              {
                kind: 'info',
                title: 'Banner aplicado',
                body: authUser
                  ? `${label} salvo na nuvem para outros verem`
                  : `${label} salvo no topo do perfil`,
              },
              { silent: true, durationMs: 2600 }
            );
          }}
          onChangePresence={(next) => {
            setCustomPresence(next);
            saveCustomPresence(localStorage, activeScopeRef.current, next);
            showPsBanner(
              {
                kind: 'info',
                title: `Status: ${getPresenceMeta(next.mode).label}`,
                body: next.note || getPresenceMeta(next.mode).desc,
              },
              { silent: true, durationMs: 2600 }
            );
          }}
          onChangeProfileAccent={(accentId) => {
            setProfileAccent(accentId);
            saveProfileAccent(localStorage, activeScopeRef.current, accentId);
          }}
          onLaunchGame={launchGameEntry}
          onClose={closeProfile}
          onShowToast={showToast}
          initialIntent={profileIntent}
          onIntentHandled={() => setProfileIntent(null)}
          profileRef={profileRef}
        />

        <ImageCropModal
          open={cropState.open}
          kind={cropState.kind}
          src={cropState.src}
          onCancel={() => setCropState((s) => ({ ...s, open: false, src: '' }))}
          onApply={(dataUrl) => {
            if (cropState.kind === 'avatar') {
              setAvatar(dataUrl);
              const ok = saveScopedAsset(localStorage, 'ps_avatar', activeScopeRef.current, dataUrl);
              setCropState((s) => ({ ...s, open: false, src: '' }));
              if (authUser) {
                void saveProfileAppearance({ user: authUser, photoUrl: dataUrl }).catch(() => {
                  showToast('Foto salva localmente (tamanho alto para nuvem)');
                });
              }
              showPsBanner({
                kind: 'info',
                title: 'Foto de perfil atualizada',
                body: ok
                  ? authUser
                    ? 'Seu novo recorte foi salvo nesta conta e na nuvem'
                    : 'Seu novo recorte foi salvo nesta conta'
                  : 'Aplicada agora (espaço de armazenamento cheio)',
              });
            } else {
              setBanner(dataUrl);
              const ok = saveScopedAsset(localStorage, 'ps_banner', activeScopeRef.current, dataUrl);
              setCropState((s) => ({ ...s, open: false, src: '' }));
              if (authUser) {
                void saveProfileAppearance({ user: authUser, bannerUrl: dataUrl }).catch(() => {
                  showToast('Banner salvo localmente (tamanho alto para nuvem)');
                });
              }
              showPsBanner({
                kind: 'info',
                title: 'Banner atualizado',
                body: ok
                  ? authUser
                    ? 'Sua nova capa foi salva no perfil e na nuvem'
                    : 'Sua nova capa já está no topo do perfil'
                  : 'Aplicado agora (espaço de armazenamento cheio)',
              });
            }
          }}
        />

        <SecretTutorialModal
          open={secretModalOpen}
          alreadyUnlocked={unlockedSecretThemes.includes(SECRET_THEME_HYPERCAM_ID)}
          onUnlockTheme={(notify = true) => {
            const res = unlockSecretTheme(localStorage, SECRET_THEME_HYPERCAM_ID);
            setUnlockedSecretThemes(res.unlocked);
            const nextThemes = getThemesForUnlocked(res.unlocked);
            const hypercamIdx = nextThemes.findIndex((t) => t.secretId === SECRET_THEME_HYPERCAM_ID);
            if (hypercamIdx >= 0) {
              updateSettings((prev) => ({
                ...prev,
                bgMode: 0,
                theme: hypercamIdx,
              }));
            }
            if (notify) {
              showPsBanner({
                kind: 'info',
                title: 'Tema Secreto Desbloqueado!',
                body: 'HyperCam Dourado ★ ativado em Personalizar → Cor das ondas',
              });
            }
          }}
          onClose={() => setSecretModalOpen(false)}
        />

        <WebBrowser
          open={webOpen}
          onClose={closeAppOrWeb}
          webRef={webRef}
          resetToken={webResetToken}
        />

        <GameLaunch
          launchOpen={launchOpen}
          playOpen={playOpen}
          playClosing={playClosing}
          game={launchingGame}
          progressReady={launchProgressReady}
          emptyNotice={launchEmptyNotice}
          onExitPlay={exitPlay}
          onBackLaunch={closeLaunch}
          launchRef={launchRef}
        />

        <PsNotificationBanner
          item={psBanner}
          visible={psBannerVisible}
          onDismiss={dismissPsBanner}
        />

        <PsToast message={toastMsg} visible={toastVisible} />

        <IntroScreen
          visible={introVisible}
          exiting={introExiting}
          authReady={authReady}
          authUser={authUser}
          connectedUids={connectedUids}
          unreadCounts={unreadCounts}
          savedAccountName={savedAccountName}
          savedAccounts={savedAccounts}
          accountAvatars={accountAvatars}
          guestAvatar={guestAvatar}
          authBusy={authBusy}
          authError={authError}
          onAddAccount={handleIntroAddAccount}
          onSelectSavedAccount={handleSelectSavedAccount}
          onRemoveSavedAccount={handleRemoveSavedAccount}
          onSaveNameAndStart={handleIntroSaveNameAndStart}
          onSignOut={handleIntroSignOut}
          onContinueGuest={handleIntroContinueGuest}
        />
      </div>

      <div id="rot">
        Gire o celular para o modo horizontal
        <br />
        para usar o PS.
      </div>
    </>
  );
}
