import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Clock,
  Eye,
  Gamepad2,
  Inbox,
  LayoutGrid,
  MessageCircle,
  Pencil,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  acceptFriendRequest,
  cancelFriendRequest,
  type ChatMessageRecord,
  declineFriendRequest,
  followUserByUid,
  type FriendRequestRecord,
  getPublicProfile,
  loadProfileViews,
  loadSocialData,
  type PlayerStatus,
  type ProfileViewRecord,
  type PublicProfileRecord,
  recordProfileView,
  removeFriendship,
  searchPlayerByName,
  sendChatMessage,
  sendFriendRequest,
  type SocialPerson,
  type SocialSnapshot,
  subscribeChatMessages,
  unfollowUserByUid,
  updateMyBio,
} from '../firebase';
import { MAX_BIO_LENGTH, moderateBio } from '../lib/bioModeration';
import { playOkSound, unlockAudio } from '../lib/psAudio';
import { formatRelativeTimePt } from '../lib/socialHelpers';
import type { ProfileNavigationIntent } from './NewsScreen';

type ProfileSection = 'overview' | 'friends' | 'requests' | 'following' | 'followers' | 'add';

interface ProfileScreenProps {
  open: boolean;
  authUser: User | null;
  playerName: string;
  localAvatar: string;
  currentStatus: PlayerStatus;
  currentGame: string;
  onConnectEmail: () => Promise<void>;
  onClose: () => void;
  onShowToast: (msg: string) => void;
  initialIntent?: ProfileNavigationIntent | null;
  onIntentHandled?: () => void;
  profileRef: React.RefObject<HTMLDivElement | null>;
}

function statusLabel(status: PlayerStatus, currentGame: string): string {
  if (status === 'playing' && currentGame) return `Jogando ${currentGame}`;
  if (status === 'playing') return 'Jogando';
  if (status === 'offline') return 'Offline';
  return 'Online';
}

function relationLabel(p: SocialPerson): string {
  if (p.isFriend) return 'Amigo';
  if (p.requestState === 'incoming') return 'Pedido recebido';
  if (p.requestState === 'outgoing') return 'Pedido enviado';
  if (p.iFollow) return 'Seguindo';
  if (p.followsMe) return 'Seguidor';
  return 'Jogador';
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  open,
  authUser,
  playerName,
  localAvatar,
  currentStatus,
  currentGame,
  onConnectEmail,
  onClose,
  onShowToast,
  initialIntent = null,
  onIntentHandled,
  profileRef,
}) => {
  const [section, setSection] = useState<ProfileSection>('overview');
  const [loading, setLoading] = useState(false);
  const [social, setSocial] = useState<SocialSnapshot | null>(null);
  const [loadError, setLoadError] = useState('');

  const [nameInput, setNameInput] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResult, setSearchResult] = useState<SocialPerson | null>(null);
  const [searchFeedback, setSearchFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  const [editingBio, setEditingBio] = useState(false);
  const [bioDraft, setBioDraft] = useState('');
  const [savingBio, setSavingBio] = useState(false);
  const [bioError, setBioError] = useState('');

  const [selectedPerson, setSelectedPerson] = useState<SocialPerson | null>(null);
  const [selectedLoading, setSelectedLoading] = useState(false);
  const [selectedViewers, setSelectedViewers] = useState<ProfileViewRecord[]>([]);
  const [myViewers, setMyViewers] = useState<ProfileViewRecord[]>([]);

  const [chatFriend, setChatFriend] = useState<SocialPerson | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessageRecord[]>([]);
  const [chatDraft, setChatDraft] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [connectingAccount, setConnectingAccount] = useState(false);

  const selectedUidRef = useRef<string | null>(null);
  selectedUidRef.current = selectedPerson?.uid ?? null;
  const searchUidRef = useRef<string | null>(null);
  searchUidRef.current = searchResult?.uid ?? null;

  const findPersonInSnapshot = useCallback(
    (snap: SocialSnapshot, uid: string): SocialPerson | null =>
      snap.friends.find((p) => p.uid === uid) ||
      snap.incomingRequests.find((r) => r.fromUid === uid)?.person ||
      snap.outgoingRequests.find((r) => r.toUid === uid)?.person ||
      snap.following.find((p) => p.uid === uid) ||
      snap.followers.find((p) => p.uid === uid) ||
      null,
    []
  );

  const refreshSocial = useCallback(async () => {
    if (!authUser) {
      setSocial(null);
      return;
    }
    setLoading(true);
    setLoadError('');
    try {
      const [snap, viewers] = await Promise.all([
        loadSocialData(authUser, playerName),
        loadProfileViews(authUser.uid),
      ]);
      setSocial(snap);
      setMyViewers(viewers);
      setBioDraft(snap.myProfile.bio || '');

      const inspectingUid = selectedUidRef.current;
      if (inspectingUid) {
        const updated = findPersonInSnapshot(snap, inspectingUid);
        if (updated) {
          setSelectedPerson(updated);
        } else {
          const fresh = await getPublicProfile(inspectingUid);
          if (fresh) {
            setSelectedPerson({
              ...fresh,
              iFollow: false,
              followsMe: false,
              isFriend: false,
              requestState: 'none',
            });
          }
        }
      }

      const searchedUid = searchUidRef.current;
      if (searchedUid) {
        const updatedSearch = findPersonInSnapshot(snap, searchedUid);
        if (updatedSearch) {
          setSearchResult(updatedSearch);
        } else {
          const freshSearch = await getPublicProfile(searchedUid);
          if (freshSearch) {
            setSearchResult({
              ...freshSearch,
              iFollow: false,
              followsMe: false,
              isFriend: false,
              requestState: 'none',
            });
          }
        }
      }
    } catch {
      setLoadError('Não foi possível carregar seu perfil e amigos agora.');
    } finally {
      setLoading(false);
    }
  }, [authUser, playerName, findPersonInSnapshot]);

  const prevAuthUidRef = useRef<string | null>(authUser?.uid ?? null);
  useEffect(() => {
    const nextUid = authUser?.uid ?? null;
    if (prevAuthUidRef.current !== nextUid) {
      prevAuthUidRef.current = nextUid;
      setSocial(null);
      setSelectedPerson(null);
      setSelectedViewers([]);
      setMyViewers([]);
      setChatFriend(null);
      setChatMessages([]);
      setChatDraft('');
      setSearchResult(null);
      setSearchFeedback(null);
      setNameInput('');
      setEditingBio(false);
      setBioDraft('');
      setBioError('');
      setLoadError('');
      setSection('overview');
    }
  }, [authUser?.uid]);

  useEffect(() => {
    if (!open) {
      setSelectedPerson(null);
      setSelectedViewers([]);
      setChatFriend(null);
      setChatMessages([]);
      setChatDraft('');
      setEditingBio(false);
      return;
    }
    setSection('overview');
    setSearchFeedback(null);
    setSearchResult(null);
    setBioError('');
    if (authUser) {
      void refreshSocial();
    }
  }, [open, authUser, refreshSocial]);

  // Subscribe to real-time messages when chatting with a friend
  useEffect(() => {
    if (!open || !authUser || !chatFriend) {
      setChatMessages([]);
      return;
    }
    const unsub = subscribeChatMessages(authUser.uid, chatFriend.uid, (rows) => {
      setChatMessages(rows);
    });
    return () => unsub();
  }, [open, authUser, chatFriend]);

  useEffect(() => {
    if (chatFriend && chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ block: 'end' });
    }
  }, [chatMessages, chatFriend]);

  const handleSearchPlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authUser || searching) return;
    const raw = nameInput.trim();
    if (!raw) return;

    setSearching(true);
    setSearchFeedback(null);
    setSearchResult(null);
    try {
      const res = await searchPlayerByName(authUser, raw);
      if (res.status === 'found' && res.person) {
        setSearchResult(res.person);
        setSearchFeedback({ ok: true, msg: res.message });
      } else {
        setSearchFeedback({ ok: false, msg: res.message });
      }
    } catch {
      setSearchFeedback({
        ok: false,
        msg: 'Erro ao buscar jogador pelo nome. Tente novamente.',
      });
    } finally {
      setSearching(false);
    }
  };

  const handleSendRequest = async (person: SocialPerson) => {
    if (!authUser || busyUid) return;
    setBusyUid(person.uid);
    try {
      const res = await sendFriendRequest(authUser, person.uid, playerName);
      onShowToast(res.message);
      setSearchFeedback({ ok: true, msg: res.message });
      await refreshSocial();
    } catch {
      onShowToast('Não foi possível enviar o pedido agora');
    } finally {
      setBusyUid(null);
    }
  };

  const handleAcceptRequest = async (fromUid: string, accountName: string) => {
    if (!authUser || busyUid) return;
    setBusyUid(fromUid);
    try {
      await acceptFriendRequest(authUser, fromUid, playerName);
      onShowToast(`Você e ${accountName} agora são amigos!`);
      await refreshSocial();
    } catch {
      onShowToast('Não foi possível aceitar o pedido agora');
    } finally {
      setBusyUid(null);
    }
  };

  const handleDeclineRequest = async (fromUid: string, accountName: string) => {
    if (!authUser || busyUid) return;
    setBusyUid(fromUid);
    try {
      await declineFriendRequest(authUser, fromUid);
      onShowToast(`Pedido de ${accountName} recusado`);
      await refreshSocial();
    } catch {
      onShowToast('Não foi possível recusar o pedido agora');
    } finally {
      setBusyUid(null);
    }
  };

  const handleCancelRequest = async (toUid: string, accountName: string) => {
    if (!authUser || busyUid) return;
    setBusyUid(toUid);
    try {
      await cancelFriendRequest(authUser, toUid);
      onShowToast(`Pedido para ${accountName} cancelado`);
      await refreshSocial();
    } catch {
      onShowToast('Não foi possível cancelar o pedido agora');
    } finally {
      setBusyUid(null);
    }
  };

  const handleRemoveFriend = async (person: SocialPerson) => {
    if (!authUser || busyUid) return;
    setBusyUid(person.uid);
    try {
      await removeFriendship(authUser, person.uid, playerName);
      onShowToast(`Amizade com ${person.accountName} removida`);
      await refreshSocial();
    } catch {
      onShowToast('Não foi possível remover a amizade agora');
    } finally {
      setBusyUid(null);
    }
  };

  const handleSaveBio = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authUser || savingBio) return;
    const check = moderateBio(bioDraft);
    if (!check.allowed) {
      setBioError(check.reason || 'Sua biografia foi recusada pela moderação.');
      return;
    }

    setSavingBio(true);
    setBioError('');
    try {
      const updated = await updateMyBio(authUser, check.sanitized);
      setSocial((prev) => (prev ? { ...prev, myProfile: updated } : prev));
      setBioDraft(updated.bio);
      setEditingBio(false);
      onShowToast('Biografia atualizada');
    } catch (err) {
      setBioError(
        err instanceof Error ? err.message : 'Não foi possível salvar a biografia.'
      );
    } finally {
      setSavingBio(false);
    }
  };

  const handleInspectPerson = useCallback(
    async (person: SocialPerson) => {
      setChatFriend(null);
      setSelectedPerson(person);
      setSelectedViewers([]);
      setSelectedLoading(true);
      try {
        if (authUser && person.uid !== authUser.uid) {
          void recordProfileView({
            viewerUser: authUser,
            viewerName: playerName,
            viewerPhotoUrl: authUser.photoURL || undefined,
            targetUid: person.uid,
          }).catch(() => {});
        }
        const [fresh, viewers] = await Promise.all([
          getPublicProfile(person.uid),
          loadProfileViews(person.uid),
        ]);
        if (fresh) {
          setSelectedPerson({
            ...fresh,
            iFollow: person.iFollow,
            followsMe: person.followsMe,
            isFriend: person.isFriend,
            requestState: person.requestState,
            requestId: person.requestId,
          });
        }
        setSelectedViewers(viewers);
      } catch {
        // keep cached snapshot
      } finally {
        setSelectedLoading(false);
      }
    },
    [authUser, playerName]
  );

  const handleOpenChat = useCallback((person: SocialPerson) => {
    unlockAudio();
    playOkSound();
    setSelectedPerson(null);
    setChatFriend(person);
    setChatDraft('');
  }, []);

  const handleSendChatMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authUser || !chatFriend || sendingMsg) return;
    const text = chatDraft.trim();
    if (!text) return;
    setSendingMsg(true);
    try {
      await sendChatMessage({
        user: authUser,
        senderName: playerName,
        friendUid: chatFriend.uid,
        text,
      });
      setChatDraft('');
      playOkSound();
    } catch {
      onShowToast('Não foi possível enviar a mensagem. Verifique se ainda são amigos.');
    } finally {
      setSendingMsg(false);
    }
  };

  // Handle navigation intents coming from Novidades (e.g. clicking a message notification)
  const handledIntentNonceRef = useRef<number>(0);
  useEffect(() => {
    if (!open || !authUser || !initialIntent) return;
    if (handledIntentNonceRef.current === initialIntent.nonce) return;
    handledIntentNonceRef.current = initialIntent.nonce;

    const run = async () => {
      if (initialIntent.kind === 'requests') {
        setChatFriend(null);
        setSelectedPerson(null);
        setSection('requests');
        onIntentHandled?.();
        return;
      }

      const targetUid = initialIntent.uid;
      if (!targetUid) {
        onIntentHandled?.();
        return;
      }

      let person = social ? findPersonInSnapshot(social, targetUid) : null;
      if (!person) {
        const fresh = await getPublicProfile(targetUid);
        if (fresh) {
          person = {
            ...fresh,
            iFollow: false,
            followsMe: false,
            isFriend: initialIntent.kind === 'chat',
            requestState: initialIntent.kind === 'chat' ? 'accepted' : 'none',
          };
        }
      }

      if (person) {
        if (initialIntent.kind === 'chat') {
          handleOpenChat(person);
        } else {
          await handleInspectPerson(person);
        }
      }
      onIntentHandled?.();
    };

    void run();
  }, [
    open,
    authUser,
    initialIntent,
    social,
    findPersonInSnapshot,
    handleInspectPerson,
    handleOpenChat,
    onIntentHandled,
  ]);

  const handleToggleFollow = async (person: SocialPerson) => {
    if (!authUser || busyUid) return;
    setBusyUid(person.uid);
    try {
      if (person.iFollow) {
        await unfollowUserByUid(authUser, person.uid);
        onShowToast(`Você deixou de seguir ${person.accountName}`);
      } else {
        await followUserByUid(authUser, person.uid);
        onShowToast(
          person.followsMe
            ? `Vocês agora são amigos! (${person.accountName})`
            : `Agora você segue ${person.accountName}`
        );
      }
      await refreshSocial();
    } catch {
      onShowToast('Não foi possível atualizar agora');
    } finally {
      setBusyUid(null);
    }
  };

  const handleConnectClick = async () => {
    if (connectingAccount) return;
    setConnectingAccount(true);
    try {
      await onConnectEmail();
    } finally {
      setConnectingAccount(false);
    }
  };

  const startEditingBio = () => {
    setBioDraft(social?.myProfile.bio || '');
    setBioError('');
    setSection('overview');
    setEditingBio(true);
  };

  const myProfile: PublicProfileRecord | null = social?.myProfile || null;
  const myAvatarUrl = localAvatar || authUser?.photoURL || myProfile?.photoUrl || '';
  const myName = myProfile?.accountName || playerName || 'Player';
  const liveStatus = currentStatus || myProfile?.status || 'online';
  const liveGame = currentGame || myProfile?.currentGame || '';

  const friendsList = social?.friends || [];
  const followingList = social?.following || [];
  const followersList = social?.followers || [];
  const incomingRequests: FriendRequestRecord[] = social?.incomingRequests || [];
  const outgoingRequests: FriendRequestRecord[] = social?.outgoingRequests || [];

  const friendsCount = friendsList.length;
  const pendingCount = incomingRequests.length;
  const followingCount = social ? followingList.length : myProfile?.followingCount ?? 0;
  const followersCount = social ? followersList.length : myProfile?.followersCount ?? 0;

  const overviewPeopleMap = new Map<string, SocialPerson>();
  [...friendsList, ...followingList].forEach((p) => overviewPeopleMap.set(p.uid, p));
  const overviewPeople = Array.from(overviewPeopleMap.values());

  const liveBioCheck = moderateBio(bioDraft);

  const renderPersonRow = (
    person: SocialPerson,
    options?: { showUnfollow?: boolean; showFriendAction?: boolean }
  ) => {
    const showUnfollow = options?.showUnfollow ?? false;
    const showFriendAction = options?.showFriendAction ?? false;

    return (
      <div key={person.uid} className="ps4p-row">
        <button
          type="button"
          className="ps4p-row-main"
          onClick={() => void handleInspectPerson(person)}
        >
          <div
            className="ps4p-row-av"
            style={
              person.photoUrl
                ? { background: `url("${person.photoUrl}") center/cover` }
                : undefined
            }
          >
            {!person.photoUrl && (
              <span>{(person.accountName || 'P')[0].toUpperCase()}</span>
            )}
          </div>

          <div className="ps4p-row-info">
            <div className="ps4p-row-title">
              <strong>{person.accountName}</strong>
              <span className={`ps4p-rel${person.isFriend ? ' is-friend' : ''}`}>
                {person.isFriend && <UserCheck className="ps4p-ico-sm" aria-hidden="true" />}
                {relationLabel(person)}
              </span>
            </div>
            <div className="ps4p-row-meta">
              <span className={`ps4p-status st-${person.status}`}>
                <i className="ps4p-dot" aria-hidden="true" />
                {person.status === 'playing' && (
                  <Gamepad2 className="ps4p-ico-sm" aria-hidden="true" />
                )}
                <span>{statusLabel(person.status, person.currentGame)}</span>
              </span>
            </div>
          </div>
        </button>

        <div className="ps4p-row-actions">
          {showFriendAction && !person.isFriend && (
            person.requestState === 'incoming' ? (
              <button
                type="button"
                className="ps4p-btn primary sm"
                disabled={busyUid === person.uid}
                onClick={() => void handleAcceptRequest(person.uid, person.accountName)}
              >
                <Check className="ps4p-ico-btn" aria-hidden="true" />
                <span>{busyUid === person.uid ? '...' : 'Aceitar pedido'}</span>
              </button>
            ) : person.requestState === 'outgoing' ? (
              <button
                type="button"
                className="ps4p-btn ghost sm"
                disabled={busyUid === person.uid}
                onClick={() => void handleCancelRequest(person.uid, person.accountName)}
              >
                <X className="ps4p-ico-btn" aria-hidden="true" />
                <span>{busyUid === person.uid ? '...' : 'Cancelar pedido'}</span>
              </button>
            ) : (
              <button
                type="button"
                className="ps4p-btn primary sm"
                disabled={busyUid === person.uid}
                onClick={() => void handleSendRequest(person)}
              >
                <UserPlus className="ps4p-ico-btn" aria-hidden="true" />
                <span>{busyUid === person.uid ? '...' : 'Enviar pedido'}</span>
              </button>
            )
          )}

          {!showFriendAction && !person.iFollow && !person.isFriend && (
            <button
              type="button"
              className="ps4p-btn primary sm"
              disabled={busyUid === person.uid}
              onClick={() => void handleToggleFollow(person)}
            >
              <UserPlus className="ps4p-ico-btn" aria-hidden="true" />
              <span>{busyUid === person.uid ? '...' : 'Seguir de volta'}</span>
            </button>
          )}

          {!showFriendAction && showUnfollow && person.iFollow && (
            <button
              type="button"
              className="ps4p-btn ghost sm"
              disabled={busyUid === person.uid}
              onClick={() => void handleToggleFollow(person)}
            >
              <span>{busyUid === person.uid ? '...' : 'Deixar de seguir'}</span>
            </button>
          )}

          {person.isFriend && (
            <button
              type="button"
              className="ps4p-btn primary sm"
              onClick={() => handleOpenChat(person)}
            >
              <MessageCircle className="ps4p-ico-btn" aria-hidden="true" />
              <span>Chat</span>
            </button>
          )}

          <button
            type="button"
            className="ps4p-btn ghost sm"
            onClick={() => void handleInspectPerson(person)}
          >
            <UserIcon className="ps4p-ico-sm" aria-hidden="true" />
            <span>Ver perfil</span>
            <ChevronRight className="ps4p-ico-sm" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  };

  const renderRequestRow = (req: FriendRequestRecord, direction: 'incoming' | 'outgoing') => {
    const person = req.person;
    return (
      <div key={req.id} className="ps4p-row">
        <button
          type="button"
          className="ps4p-row-main"
          onClick={() => void handleInspectPerson(person)}
        >
          <div
            className="ps4p-row-av"
            style={
              person.photoUrl
                ? { background: `url("${person.photoUrl}") center/cover` }
                : undefined
            }
          >
            {!person.photoUrl && (
              <span>{(person.accountName || 'P')[0].toUpperCase()}</span>
            )}
          </div>

          <div className="ps4p-row-info">
            <div className="ps4p-row-title">
              <strong>{person.accountName}</strong>
              <span className="ps4p-rel">
                {direction === 'incoming' ? (
                  <>
                    <Inbox className="ps4p-ico-sm" aria-hidden="true" />
                    Recebido
                  </>
                ) : (
                  <>
                    <Clock className="ps4p-ico-sm" aria-hidden="true" />
                    Enviado
                  </>
                )}
              </span>
            </div>
            <div className="ps4p-row-meta">
              <span className={`ps4p-status st-${person.status}`}>
                <i className="ps4p-dot" aria-hidden="true" />
                {person.status === 'playing' && (
                  <Gamepad2 className="ps4p-ico-sm" aria-hidden="true" />
                )}
                <span>{statusLabel(person.status, person.currentGame)}</span>
              </span>
            </div>
          </div>
        </button>

        <div className="ps4p-row-actions">
          {direction === 'incoming' ? (
            <>
              <button
                type="button"
                className="ps4p-btn primary sm"
                disabled={busyUid === req.fromUid}
                onClick={() => void handleAcceptRequest(req.fromUid, person.accountName)}
              >
                <Check className="ps4p-ico-btn" aria-hidden="true" />
                <span>{busyUid === req.fromUid ? '...' : 'Aceitar'}</span>
              </button>
              <button
                type="button"
                className="ps4p-btn ghost sm"
                disabled={busyUid === req.fromUid}
                onClick={() => void handleDeclineRequest(req.fromUid, person.accountName)}
              >
                <X className="ps4p-ico-btn" aria-hidden="true" />
                <span>Recusar</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              className="ps4p-btn ghost sm"
              disabled={busyUid === req.toUid}
              onClick={() => void handleCancelRequest(req.toUid, person.accountName)}
            >
              <X className="ps4p-ico-btn" aria-hidden="true" />
              <span>{busyUid === req.toUid ? '...' : 'Cancelar'}</span>
            </button>
          )}
        </div>
      </div>
    );
  };

  const bannerCover = (
    <div className="ps4p-banner" aria-hidden="true">
      <div className="ps4p-banner-beam ps4p-beam-a" />
      <div className="ps4p-banner-beam ps4p-beam-b" />
      <div className="ps4p-banner-scrim" />
    </div>
  );

  // Guest state (no email copy or email displays in Profile)
  if (!authUser) {
    return (
      <div id="profile" ref={profileRef} className={open ? 'lay on' : 'lay'}>
        <div className="ps4p-scroll">
          {bannerCover}

          <div className="ps4p-topbar">
            <button type="button" className="ps4p-back" onClick={onClose}>
              <ArrowLeft className="ps4p-ico-btn" aria-hidden="true" />
              <span>Voltar</span>
            </button>
            <span className="ps4p-screen-label">Perfil</span>
          </div>

          <div className="ps4p-hero">
            <div className="ps4p-avatar ps4p-avatar-guest">
              <Users className="ps4p-avatar-icon" aria-hidden="true" />
            </div>

            <div className="ps4p-identity">
              <h1>Convidado</h1>
              <div className="ps4p-meta-line">
                <span className="ps4p-status st-offline">
                  <i className="ps4p-dot" aria-hidden="true" />
                  <span>Perfil online desconectado</span>
                </span>
              </div>
              <div className="ps4p-counts">
                <span><b>0</b> Amigos</span>
                <span className="ps4p-sep" aria-hidden="true">·</span>
                <span><b>0</b> Pedidos</span>
                <span className="ps4p-sep" aria-hidden="true">·</span>
                <span><b>0</b> Seguindo</span>
                <span className="ps4p-sep" aria-hidden="true">·</span>
                <span><b>0</b> Seguidores</span>
              </div>
            </div>

            <div className="ps4p-hero-actions">
              <button
                type="button"
                className="ps4p-btn primary"
                disabled={connectingAccount}
                onClick={handleConnectClick}
              >
                <UserPlus className="ps4p-ico-btn" aria-hidden="true" />
                <span>{connectingAccount ? 'Conectando...' : 'Conectar conta'}</span>
              </button>
            </div>
          </div>

          <div className="ps4p-body">
            <nav className="ps4p-rail" aria-label="Seções do perfil">
              <button type="button" className="ps4p-rail-item on">
                <span className="ps4p-rail-label">
                  <LayoutGrid className="ps4p-ico-sm" aria-hidden="true" />
                  <span>Visão Geral</span>
                </span>
              </button>
              <button type="button" className="ps4p-rail-item" onClick={handleConnectClick}>
                <span className="ps4p-rail-label">
                  <Users className="ps4p-ico-sm" aria-hidden="true" />
                  <span>Amigos</span>
                </span>
                <b className="ps4p-rail-num">0</b>
              </button>
              <button type="button" className="ps4p-rail-item" onClick={handleConnectClick}>
                <span className="ps4p-rail-label">
                  <Inbox className="ps4p-ico-sm" aria-hidden="true" />
                  <span>Pedidos</span>
                </span>
                <b className="ps4p-rail-num">0</b>
              </button>
              <button type="button" className="ps4p-rail-item" onClick={handleConnectClick}>
                <span className="ps4p-rail-label">
                  <UserCheck className="ps4p-ico-sm" aria-hidden="true" />
                  <span>Seguindo</span>
                </span>
                <b className="ps4p-rail-num">0</b>
              </button>
              <button type="button" className="ps4p-rail-item" onClick={handleConnectClick}>
                <span className="ps4p-rail-label">
                  <Sparkles className="ps4p-ico-sm" aria-hidden="true" />
                  <span>Seguidores</span>
                </span>
                <b className="ps4p-rail-num">0</b>
              </button>
            </nav>

            <main className="ps4p-content">
              <section className="ps4p-section">
                <h2 className="ps4p-sec-title">Conecte sua conta para ativar o Perfil</h2>
                <p className="ps4p-lead">
                  Entre na sua conta para criar seu perfil público, adicionar amigos pelo nome,
                  enviar e aceitar pedidos de amizade, ver o jogo atual de cada jogador e editar sua
                  biografia moderada.
                </p>
              </section>

              <section className="ps4p-section">
                <div className="ps4p-feature-list">
                  <div className="ps4p-feature-row">
                    <Search className="ps4p-ico-sec" aria-hidden="true" />
                    <div>
                      <strong>Amigos pelo nome</strong>
                      <p>Encontre jogadores digitando apenas o nome da conta — nenhum e-mail aparece no perfil.</p>
                    </div>
                  </div>
                  <div className="ps4p-feature-row">
                    <Inbox className="ps4p-ico-sec" aria-hidden="true" />
                    <div>
                      <strong>Pedidos de amizade</strong>
                      <p>Envie convites e escolha aceitar, recusar ou cancelar pedidos direto na aba Pedidos.</p>
                    </div>
                  </div>
                  <div className="ps4p-feature-row">
                    <ShieldCheck className="ps4p-ico-sec" aria-hidden="true" />
                    <div>
                      <strong>Biografia moderada</strong>
                      <p>Filtro automático contra links, contatos externos e linguagem imprópria.</p>
                    </div>
                  </div>
                </div>
              </section>

            </main>
          </div>
        </div>
      </div>
    );
  }

  // Real-time 1-to-1 Friend Chat screen (PS4 dynamic glassy aesthetic)
  if (chatFriend) {
    const quickStarters = ['E aí! Bora jogar?', 'Qual jogo tu tá jogando?', 'GG!'];
    return (
      <div id="profile" ref={profileRef} className={open ? 'lay on' : 'lay'}>
        <div className="ps-ambient" aria-hidden="true">
          <i className="ps-beam ps-beam-1" />
          <i className="ps-beam ps-beam-2" />
        </div>
        <div className="ps4p-chat-shell">
          <header className="ps4p-chat-head">
            <button
              type="button"
              className="ps4p-back"
              onClick={() => {
                setChatFriend(null);
                setSection('friends');
              }}
            >
              <ArrowLeft className="ps4p-ico-btn" aria-hidden="true" />
              <span>Voltar</span>
            </button>

            <button
              type="button"
              className="ps4p-chat-peer"
              onClick={() => void handleInspectPerson(chatFriend)}
            >
              <div className={`ps4p-chat-av-wrap st-${chatFriend.status}`}>
                <div
                  className="ps4p-chat-av"
                  style={
                    chatFriend.photoUrl
                      ? { background: `url("${chatFriend.photoUrl}") center/cover` }
                      : undefined
                  }
                >
                  {!chatFriend.photoUrl && (
                    <span>{(chatFriend.accountName || 'P')[0].toUpperCase()}</span>
                  )}
                </div>
                <i className="ps4p-chat-status-dot" aria-hidden="true" />
              </div>
              <div className="ps4p-chat-peer-info">
                <strong>{chatFriend.accountName}</strong>
                <span className={`ps4p-status st-${chatFriend.status}`}>
                  {chatFriend.status === 'playing' && (
                    <Gamepad2 className="ps4p-ico-sm" aria-hidden="true" />
                  )}
                  <span>{statusLabel(chatFriend.status, chatFriend.currentGame)}</span>
                </span>
              </div>
            </button>

            <button
              type="button"
              className="ps4p-btn ghost sm ps4p-chat-prof-btn"
              onClick={() => void handleInspectPerson(chatFriend)}
            >
              <UserIcon className="ps4p-ico-sm" aria-hidden="true" />
              <span>Perfil</span>
            </button>
          </header>

          <div className="ps4p-chat-messages" role="log" aria-live="polite">
            {chatMessages.length === 0 ? (
              <div className="ps4p-chat-empty">
                <div className="ps4p-chat-empty-orb" aria-hidden="true">
                  <MessageCircle />
                </div>
                <h3>Conversa com {chatFriend.accountName}</h3>
                <p>Envie uma mensagem para começar o papo.</p>
                <div className="ps4p-chat-starters">
                  {quickStarters.map((txt) => (
                    <button
                      key={txt}
                      type="button"
                      className="ps4p-starter-chip"
                      onClick={() => setChatDraft(txt)}
                    >
                      <Sparkles className="ps4p-ico-sm" aria-hidden="true" />
                      <span>{txt}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              chatMessages.map((m, idx) => {
                const mine = m.senderUid === authUser.uid;
                const prev = idx > 0 ? chatMessages[idx - 1] : null;
                const showAvatar = !mine && (!prev || prev.senderUid !== m.senderUid);
                return (
                  <div
                    key={m.id}
                    className={`ps4p-msg${mine ? ' mine' : ' peer'}${showAvatar ? ' with-av' : ''}`}
                  >
                    {!mine && (
                      <div
                        className={`ps4p-msg-av${showAvatar ? '' : ' ghost'}`}
                        style={
                          showAvatar && chatFriend.photoUrl
                            ? { background: `url("${chatFriend.photoUrl}") center/cover` }
                            : undefined
                        }
                        aria-hidden={!showAvatar}
                      >
                        {showAvatar && !chatFriend.photoUrl && (
                          <span>{(chatFriend.accountName || 'P')[0].toUpperCase()}</span>
                        )}
                      </div>
                    )}
                    <div className="ps4p-msg-bubble">
                      <p>{m.text}</p>
                      <span className="ps4p-msg-time">
                        {m.createdAtMs ? formatRelativeTimePt(m.createdAtMs) : 'Enviando...'}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={chatEndRef} />
          </div>

          <form className="ps4p-chat-form" onSubmit={(e) => void handleSendChatMessage(e)}>
            <div className="ps4p-chat-input-wrap">
              <MessageCircle className="ps4p-chat-input-ico" aria-hidden="true" />
              <input
                type="text"
                className="ps4p-chat-input"
                placeholder={`Mensagem para ${chatFriend.accountName}...`}
                maxLength={500}
                value={chatDraft}
                onChange={(e) => setChatDraft(e.target.value)}
              />
              {chatDraft.length > 350 && (
                <span className="ps4p-chat-counter">{chatDraft.length}/500</span>
              )}
            </div>
            <button
              type="submit"
              className={`ps4p-chat-send${chatDraft.trim() ? ' ready' : ''}`}
              disabled={sendingMsg || !chatDraft.trim()}
              aria-label="Enviar mensagem"
            >
              <Send aria-hidden="true" />
              <span>{sendingMsg ? '...' : 'Enviar'}</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Friend / player profile inspection state (NO email displayed)
  if (selectedPerson) {
    return (
      <div id="profile" ref={profileRef} className={open ? 'lay on' : 'lay'}>
        <div className="ps4p-scroll">
          {bannerCover}

          <div className="ps4p-topbar">
            <button
              type="button"
              className="ps4p-back"
              onClick={() => setSelectedPerson(null)}
            >
              <ArrowLeft className="ps4p-ico-btn" aria-hidden="true" />
              <span>Voltar para lista</span>
            </button>
            <span className="ps4p-screen-label">
              {selectedPerson.isFriend ? 'Perfil de Amigo' : 'Perfil'}
            </span>
          </div>

          <div className="ps4p-hero">
            <div
              className="ps4p-avatar"
              style={
                selectedPerson.photoUrl
                  ? { background: `url("${selectedPerson.photoUrl}") center/cover` }
                  : undefined
              }
            >
              {!selectedPerson.photoUrl && (
                <span>{(selectedPerson.accountName || 'P')[0].toUpperCase()}</span>
              )}
            </div>

            <div className="ps4p-identity">
              <h1>{selectedPerson.accountName}</h1>
              <div className="ps4p-meta-line">
                <span className={`ps4p-status st-${selectedPerson.status}`}>
                  <i className="ps4p-dot" aria-hidden="true" />
                  {selectedPerson.status === 'playing' && (
                    <Gamepad2 className="ps4p-ico-sm" aria-hidden="true" />
                  )}
                  <span>
                    {selectedLoading
                      ? 'Atualizando...'
                      : statusLabel(selectedPerson.status, selectedPerson.currentGame)}
                  </span>
                </span>
                <span className="ps4p-sep" aria-hidden="true">·</span>
                <span className={selectedPerson.isFriend ? 'ps4p-rel is-friend' : 'ps4p-rel'}>
                  {selectedPerson.isFriend ? 'Amigo' : relationLabel(selectedPerson)}
                </span>
              </div>
              <div className="ps4p-counts">
                <span><b>{selectedPerson.followersCount}</b> Seguidores</span>
                <span className="ps4p-sep" aria-hidden="true">·</span>
                <span><b>{selectedPerson.followingCount}</b> Seguindo</span>
              </div>
            </div>

            <div className="ps4p-hero-actions">
              {selectedPerson.isFriend ? (
                <>
                  <button
                    type="button"
                    className="ps4p-btn primary"
                    onClick={() => handleOpenChat(selectedPerson)}
                  >
                    <MessageCircle className="ps4p-ico-btn" aria-hidden="true" />
                    <span>Conversar</span>
                  </button>
                  <button
                    type="button"
                    className="ps4p-btn ghost"
                    disabled={busyUid === selectedPerson.uid}
                    onClick={() => void handleRemoveFriend(selectedPerson)}
                  >
                    <UserMinus className="ps4p-ico-btn" aria-hidden="true" />
                    <span>{busyUid === selectedPerson.uid ? '...' : 'Remover amigo'}</span>
                  </button>
                </>
              ) : selectedPerson.requestState === 'incoming' ? (
                <>
                  <button
                    type="button"
                    className="ps4p-btn primary"
                    disabled={busyUid === selectedPerson.uid}
                    onClick={() =>
                      void handleAcceptRequest(selectedPerson.uid, selectedPerson.accountName)
                    }
                  >
                    <Check className="ps4p-ico-btn" aria-hidden="true" />
                    <span>{busyUid === selectedPerson.uid ? '...' : 'Aceitar pedido'}</span>
                  </button>
                  <button
                    type="button"
                    className="ps4p-btn ghost"
                    disabled={busyUid === selectedPerson.uid}
                    onClick={() =>
                      void handleDeclineRequest(selectedPerson.uid, selectedPerson.accountName)
                    }
                  >
                    <X className="ps4p-ico-btn" aria-hidden="true" />
                    <span>Recusar</span>
                  </button>
                </>
              ) : selectedPerson.requestState === 'outgoing' ? (
                <button
                  type="button"
                  className="ps4p-btn ghost"
                  disabled={busyUid === selectedPerson.uid}
                  onClick={() =>
                    void handleCancelRequest(selectedPerson.uid, selectedPerson.accountName)
                  }
                >
                  <X className="ps4p-ico-btn" aria-hidden="true" />
                  <span>{busyUid === selectedPerson.uid ? '...' : 'Cancelar pedido'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  className="ps4p-btn primary"
                  disabled={busyUid === selectedPerson.uid}
                  onClick={() => void handleSendRequest(selectedPerson)}
                >
                  <UserPlus className="ps4p-ico-btn" aria-hidden="true" />
                  <span>{busyUid === selectedPerson.uid ? '...' : 'Enviar pedido'}</span>
                </button>
              )}

              <button
                type="button"
                className="ps4p-btn ghost"
                disabled={busyUid === selectedPerson.uid}
                onClick={() => void handleToggleFollow(selectedPerson)}
              >
                <span>
                  {busyUid === selectedPerson.uid
                    ? '...'
                    : selectedPerson.iFollow
                    ? 'Deixar de seguir'
                    : selectedPerson.followsMe
                    ? 'Seguir de volta'
                    : 'Seguir'}
                </span>
              </button>
            </div>
          </div>

          <div className="ps4p-body">
            <nav className="ps4p-rail" aria-label="Informações do jogador">
              <button type="button" className="ps4p-rail-item on">
                <span>Visão Geral</span>
              </button>
              <button
                type="button"
                className="ps4p-rail-item"
                onClick={() => setSelectedPerson(null)}
              >
                <span>Voltar aos meus amigos</span>
              </button>
            </nav>

            <main className="ps4p-content">
              <section className="ps4p-section">
                <div className="ps4p-sec-head">
                  <h2 className="ps4p-sec-title">Sobre mim</h2>
                  <span className="ps4p-mod-note">
                    <ShieldCheck className="ps4p-ico-sm" aria-hidden="true" />
                    Biografia moderada
                  </span>
                </div>
                <p className={`ps4p-bio-text${selectedPerson.bio ? '' : ' muted'}`}>
                  {selectedPerson.bio || 'Este jogador ainda não escreveu uma biografia.'}
                </p>
              </section>

              <section className="ps4p-section">
                <h2 className="ps4p-sec-title">Atividade atual</h2>
                <div className="ps4p-activity-row">
                  <Gamepad2 className="ps4p-ico-sec" aria-hidden="true" />
                  <div>
                    <strong className={`st-${selectedPerson.status}`}>
                      {statusLabel(selectedPerson.status, selectedPerson.currentGame)}
                    </strong>
                    <p>
                      {selectedPerson.status === 'playing' && selectedPerson.currentGame
                        ? `Em sessão agora no ${selectedPerson.currentGame}.`
                        : selectedPerson.status === 'online'
                        ? 'Disponível no launcher.'
                        : 'Fora do launcher no momento.'}
                    </p>
                  </div>
                </div>
              </section>
            </main>
          </div>
        </div>
      </div>
    );
  }

  // Authenticated own PS4 Profile screen (NO email displayed)
  const sectionRows =
    section === 'friends'
      ? friendsList
      : section === 'following'
      ? followingList
      : section === 'followers'
      ? followersList
      : [];

  const sectionEmptyMsg =
    section === 'friends'
      ? 'Você ainda não tem amigos. Use "Adicionar Amigo" para buscar pelo nome e enviar um pedido.'
      : section === 'following'
      ? 'Você ainda não segue ninguém. Busque um jogador pelo nome em "Adicionar Amigo".'
      : 'Você ainda não tem seguidores.';

  return (
    <div id="profile" ref={profileRef} className={open ? 'lay on' : 'lay'}>
      <div className="ps4p-scroll">
        {bannerCover}

        <div className="ps4p-topbar">
          <button type="button" className="ps4p-back" onClick={onClose}>
            <ArrowLeft className="ps4p-ico-btn" aria-hidden="true" />
            <span>Voltar</span>
          </button>
          <span className="ps4p-screen-label">Perfil</span>
        </div>

        <div className="ps4p-hero">
          <div
            className="ps4p-avatar"
            style={
              myAvatarUrl ? { background: `url("${myAvatarUrl}") center/cover` } : undefined
            }
          >
            {!myAvatarUrl && <span>{myName[0].toUpperCase()}</span>}
          </div>

          <div className="ps4p-identity">
            <h1>{myName}</h1>
            <div className="ps4p-meta-line">
              <span className={`ps4p-status st-${liveStatus}`}>
                <i className="ps4p-dot" aria-hidden="true" />
                {liveStatus === 'playing' && (
                  <Gamepad2 className="ps4p-ico-sm" aria-hidden="true" />
                )}
                <span>{statusLabel(liveStatus, liveGame)}</span>
              </span>
            </div>
            <div className="ps4p-counts">
              <button
                type="button"
                className="ps4p-count-btn"
                onClick={() => setSection('friends')}
              >
                <b>{friendsCount}</b> Amigos
              </button>
              <span className="ps4p-sep" aria-hidden="true">·</span>
              <button
                type="button"
                className="ps4p-count-btn"
                onClick={() => setSection('requests')}
              >
                <b>{pendingCount}</b> Pedidos
              </button>
              <span className="ps4p-sep" aria-hidden="true">·</span>
              <button
                type="button"
                className="ps4p-count-btn"
                onClick={() => setSection('following')}
              >
                <b>{followingCount}</b> Seguindo
              </button>
              <span className="ps4p-sep" aria-hidden="true">·</span>
              <button
                type="button"
                className="ps4p-count-btn"
                onClick={() => setSection('followers')}
              >
                <b>{followersCount}</b> Seguidores
              </button>
            </div>
          </div>

          <div className="ps4p-hero-actions">
            <button
              type="button"
              className="ps4p-btn ghost"
              onClick={startEditingBio}
            >
              <Pencil className="ps4p-ico-btn" aria-hidden="true" />
              <span>Editar bio</span>
            </button>
            <button
              type="button"
              className="ps4p-icon-btn"
              title="Atualizar perfil e amigos"
              aria-label="Atualizar perfil e amigos"
              disabled={loading}
              onClick={() => void refreshSocial()}
            >
              <RefreshCw className={loading ? 'ps4p-spin' : ''} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="ps4p-body">
          <nav className="ps4p-rail" aria-label="Menu do perfil">
            <button
              type="button"
              className={`ps4p-rail-item${section === 'overview' ? ' on' : ''}`}
              onClick={() => setSection('overview')}
            >
              <span className="ps4p-rail-label">
                <LayoutGrid className="ps4p-ico-sm" aria-hidden="true" />
                <span>Visão Geral</span>
              </span>
            </button>
            <button
              type="button"
              className={`ps4p-rail-item${section === 'friends' ? ' on' : ''}`}
              onClick={() => setSection('friends')}
            >
              <span className="ps4p-rail-label">
                <Users className="ps4p-ico-sm" aria-hidden="true" />
                <span>Amigos</span>
              </span>
              <b className="ps4p-rail-num">{friendsCount}</b>
            </button>
            <button
              type="button"
              className={`ps4p-rail-item${section === 'requests' ? ' on' : ''}`}
              onClick={() => setSection('requests')}
            >
              <span className="ps4p-rail-label">
                <Inbox className="ps4p-ico-sm" aria-hidden="true" />
                <span>Pedidos</span>
              </span>
              {pendingCount > 0 ? (
                <b className="ps4p-rail-badge">{pendingCount}</b>
              ) : (
                <b className="ps4p-rail-num">0</b>
              )}
            </button>
            <button
              type="button"
              className={`ps4p-rail-item${section === 'following' ? ' on' : ''}`}
              onClick={() => setSection('following')}
            >
              <span className="ps4p-rail-label">
                <UserCheck className="ps4p-ico-sm" aria-hidden="true" />
                <span>Seguindo</span>
              </span>
              <b className="ps4p-rail-num">{followingCount}</b>
            </button>
            <button
              type="button"
              className={`ps4p-rail-item${section === 'followers' ? ' on' : ''}`}
              onClick={() => setSection('followers')}
            >
              <span className="ps4p-rail-label">
                <Sparkles className="ps4p-ico-sm" aria-hidden="true" />
                <span>Seguidores</span>
              </span>
              <b className="ps4p-rail-num">{followersCount}</b>
            </button>
            <button
              type="button"
              className={`ps4p-rail-item${section === 'add' ? ' on' : ''}`}
              onClick={() => setSection('add')}
            >
              <span className="ps4p-rail-label">
                <UserPlus className="ps4p-ico-sm" aria-hidden="true" />
                <span>Adicionar Amigo</span>
              </span>
            </button>
          </nav>

          <main key={section} className="ps4p-content ps4p-content-anim">
            {loadError && <p className="ps4p-feedback err">{loadError}</p>}

            {section === 'overview' && (
              <>
                <section className="ps4p-section">
                  <div className="ps4p-sec-head">
                    <h2 className="ps4p-sec-title">Sobre mim</h2>
                    <span className="ps4p-mod-note">
                      <ShieldCheck className="ps4p-ico-sm" aria-hidden="true" />
                      Moderação ativa
                    </span>
                  </div>

                  {editingBio ? (
                    <form className="ps4p-bio-form" onSubmit={handleSaveBio}>
                      <textarea
                        className="ps4p-textarea"
                        maxLength={MAX_BIO_LENGTH}
                        rows={3}
                        placeholder="Escreva sobre você ou quais jogos retrô você mais curte..."
                        value={bioDraft}
                        onChange={(e) => {
                          setBioDraft(e.target.value);
                          setBioError('');
                        }}
                      />
                      <div className="ps4p-bio-meta">
                        <span className="ps4p-char-count">
                          {bioDraft.trim().length}/{MAX_BIO_LENGTH}
                        </span>
                        {!liveBioCheck.allowed && (
                          <span className="ps4p-err-text">{liveBioCheck.reason}</span>
                        )}
                        {bioError && liveBioCheck.allowed && (
                          <span className="ps4p-err-text">{bioError}</span>
                        )}
                      </div>
                      <div className="ps4p-bio-actions">
                        <button
                          type="submit"
                          className="ps4p-btn primary sm"
                          disabled={savingBio || !liveBioCheck.allowed}
                        >
                          <Check className="ps4p-ico-btn" aria-hidden="true" />
                          <span>{savingBio ? 'Salvando...' : 'Salvar biografia'}</span>
                        </button>
                        <button
                          type="button"
                          className="ps4p-btn ghost sm"
                          disabled={savingBio}
                          onClick={() => {
                            setEditingBio(false);
                            setBioDraft(myProfile?.bio || '');
                            setBioError('');
                          }}
                        >
                          Cancelar
                        </button>
                      </div>
                    </form>
                  ) : (
                    <p className={`ps4p-bio-text${myProfile?.bio ? '' : ' muted'}`}>
                      {myProfile?.bio ||
                        'Nenhuma biografia escrita ainda. Clique em "Editar bio" para adicionar a sua.'}
                    </p>
                  )}
                </section>

                <section className="ps4p-section">
                  <div className="ps4p-sec-head">
                    <h2 className="ps4p-sec-title">Agora</h2>
                  </div>
                  <div className="ps4p-activity-row">
                    <Gamepad2 className="ps4p-ico-sec" aria-hidden="true" />
                    <div>
                      <strong className={`st-${liveStatus}`}>
                        {statusLabel(liveStatus, liveGame)}
                      </strong>
                      <p>
                        {liveStatus === 'playing' && liveGame
                          ? `Seus amigos e seguidores veem que você está jogando ${liveGame}.`
                          : 'Visível para seus amigos e seguidores em tempo real.'}
                      </p>
                    </div>
                  </div>
                </section>

                {pendingCount > 0 && (
                  <section className="ps4p-section">
                    <div className="ps4p-sec-head">
                      <h2 className="ps4p-sec-title">Pedidos recebidos ({pendingCount})</h2>
                      <button
                        type="button"
                        className="ps4p-link-btn"
                        onClick={() => setSection('requests')}
                      >
                        Ver todos ›
                      </button>
                    </div>
                    <div className="ps4p-list">
                      {incomingRequests.slice(0, 3).map((r) => renderRequestRow(r, 'incoming'))}
                    </div>
                  </section>
                )}

                <section className="ps4p-section">
                  <div className="ps4p-sec-head">
                    <h2 className="ps4p-sec-title">Amigos e Seguindo</h2>
                    <button
                      type="button"
                      className="ps4p-link-btn"
                      onClick={() => setSection('add')}
                    >
                      + Buscar por nome
                    </button>
                  </div>

                  {loading && !social ? (
                    <p className="ps4p-empty">Carregando amigos...</p>
                  ) : overviewPeople.length === 0 ? (
                    <p className="ps4p-empty">
                      Você ainda não adicionou nenhum amigo. Use &ldquo;Adicionar Amigo&rdquo; para
                      buscar pelo nome da conta e enviar um pedido.
                    </p>
                  ) : (
                    <div className="ps4p-list">
                      {overviewPeople.slice(0, 4).map((p) => renderPersonRow(p))}
                    </div>
                  )}
                </section>

                <section className="ps4p-section">
                  <div className="ps4p-sec-head">
                    <h2 className="ps4p-sec-title">Quem analisou seu perfil ({myViewers.length})</h2>
                    <span className="ps4p-mod-note">
                      <Eye className="ps4p-ico-sm" aria-hidden="true" />
                      Público
                    </span>
                  </div>
                  {myViewers.length === 0 ? (
                    <p className="ps4p-empty">Ninguém analisou seu perfil ainda.</p>
                  ) : (
                    <div className="ps4p-list">
                      {myViewers.slice(0, 8).map((v) => (
                        <div key={v.id} className="ps4p-row">
                          <div className="ps4p-row-main">
                            <div
                              className="ps4p-row-av"
                              style={
                                v.viewerPhotoUrl
                                  ? { background: `url("${v.viewerPhotoUrl}") center/cover` }
                                  : undefined
                              }
                            >
                              {!v.viewerPhotoUrl && (
                                <span>{(v.viewerName || 'P')[0].toUpperCase()}</span>
                              )}
                            </div>
                            <div className="ps4p-row-info">
                              <div className="ps4p-row-title">
                                <strong>{v.viewerName}</strong>
                              </div>
                              <div className="ps4p-row-meta">
                                <span className="ps4p-status st-offline">
                                  Analisou · {formatRelativeTimePt(v.viewedAtMs)}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </>
            )}

            {section === 'requests' && (
              <section className="ps4p-section">
                <div className="ps4p-sec-head">
                  <h2 className="ps4p-sec-title">Pedidos de amizade</h2>
                  <button
                    type="button"
                    className="ps4p-link-btn"
                    onClick={() => setSection('add')}
                  >
                    + Enviar novo pedido
                  </button>
                </div>

                <div className="ps4p-req-group">
                  <h3 className="ps4p-subhead">Recebidos ({incomingRequests.length})</h3>
                  {loading && !social ? (
                    <p className="ps4p-empty">Carregando pedidos...</p>
                  ) : incomingRequests.length === 0 ? (
                    <p className="ps4p-empty">Nenhum pedido recebido no momento.</p>
                  ) : (
                    <div className="ps4p-list">
                      {incomingRequests.map((r) => renderRequestRow(r, 'incoming'))}
                    </div>
                  )}
                </div>

                <div className="ps4p-req-group">
                  <h3 className="ps4p-subhead">Enviados ({outgoingRequests.length})</h3>
                  {loading && !social ? (
                    <p className="ps4p-empty">Carregando pedidos...</p>
                  ) : outgoingRequests.length === 0 ? (
                    <p className="ps4p-empty">
                      Você não tem pedidos enviados pendentes. Busque um jogador em &ldquo;Adicionar
                      Amigo&rdquo;.
                    </p>
                  ) : (
                    <div className="ps4p-list">
                      {outgoingRequests.map((r) => renderRequestRow(r, 'outgoing'))}
                    </div>
                  )}
                </div>
              </section>
            )}

            {(section === 'friends' || section === 'following' || section === 'followers') && (
              <section className="ps4p-section">
                <div className="ps4p-sec-head">
                  <h2 className="ps4p-sec-title">
                    {section === 'friends'
                      ? `Amigos (${friendsCount})`
                      : section === 'following'
                      ? `Seguindo (${followingCount})`
                      : `Seguidores (${followersCount})`}
                  </h2>
                </div>

                {loading && !social ? (
                  <p className="ps4p-empty">Carregando lista...</p>
                ) : sectionRows.length === 0 ? (
                  <p className="ps4p-empty">{sectionEmptyMsg}</p>
                ) : (
                  <div className="ps4p-list">
                    {sectionRows.map((p) =>
                      renderPersonRow(p, { showUnfollow: section === 'following' })
                    )}
                  </div>
                )}
              </section>
            )}

            {section === 'add' && (
              <section className="ps4p-section">
                <div className="ps4p-sec-head">
                  <h2 className="ps4p-sec-title">Adicionar amigo pelo nome</h2>
                </div>
                <p className="ps4p-lead">
                  Não precisa de e-mail: digite o nome exato da conta do jogador para encontrar o
                  perfil e enviar um pedido de amizade. Quando a pessoa aceitar na aba Pedidos,
                  vocês viram amigos.
                </p>

                <form className="ps4p-add-form" onSubmit={handleSearchPlayer}>
                  <label htmlFor="prof-friend-name" className="ps4p-field-label">
                    Nome da conta do jogador
                  </label>
                  <div className="ps4p-add-row">
                    <input
                      id="prof-friend-name"
                      type="text"
                      className="ps4p-input"
                      placeholder="Ex.: PlayerOne"
                      maxLength={32}
                      value={nameInput}
                      onChange={(e) => {
                        setNameInput(e.target.value);
                        if (searchFeedback) setSearchFeedback(null);
                      }}
                    />
                    <button
                      type="submit"
                      className="ps4p-btn primary"
                      disabled={searching || !nameInput.trim()}
                    >
                      <Search className="ps4p-ico-btn" aria-hidden="true" />
                      <span>{searching ? 'Buscando...' : 'Buscar'}</span>
                    </button>
                  </div>
                  {searchFeedback && (
                    <p className={`ps4p-feedback ${searchFeedback.ok ? 'ok' : 'err'}`}>
                      {searchFeedback.msg}
                    </p>
                  )}
                </form>

                {searchResult && (
                  <div className="ps4p-search-card">
                    {renderPersonRow(searchResult, { showFriendAction: true })}
                  </div>
                )}
              </section>
            )}
          </main>
        </div>
      </div>
    </div>
  );
};
