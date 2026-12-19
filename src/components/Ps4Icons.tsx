import React from 'react';
import {
  Activity,
  Bell,
  Clock,
  DoorOpen,
  Eye,
  FileUp,
  FolderInput,
  FolderPlus,
  Gamepad2,
  Globe,
  Image as ImageIcon,
  Info,
  Link2,
  ListChecks,
  Lock,
  LogOut,
  Mail,
  Maximize2,
  Monitor,
  Music,
  Palette,
  Play,
  RotateCcw,
  Shield,
  Sliders,
  Sparkles,
  SunMedium,
  Trash2,
  Type,
  User as UserIcon,
  UserCheck,
  UserPlus,
  Users,
  Volume2,
  Waves,
} from 'lucide-react';

/* ── PS4 DualShock 4 Button Glyphs ── */

export const Ps4CrossGlyph: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="10.2" fill="rgba(0,0,0,0.42)" stroke="#7cb6ff" strokeWidth="1.6" />
    <path d="M8.2 8.2l7.6 7.6M15.8 8.2l-7.6 7.6" stroke="#9ecaff" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

export const Ps4CircleGlyph: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="10.2" fill="rgba(0,0,0,0.42)" stroke="#ff7a8b" strokeWidth="1.6" />
    <circle cx="12" cy="12" r="4.6" fill="none" stroke="#ff96a3" strokeWidth="2.1" />
  </svg>
);

export const Ps4TriangleGlyph: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="10.2" fill="rgba(0,0,0,0.42)" stroke="#4ae3b5" strokeWidth="1.6" />
    <path d="M12 7.2l4.8 8.3H7.2L12 7.2z" fill="none" stroke="#75f0c9" strokeWidth="2" strokeLinejoin="round" />
  </svg>
);

export const Ps4SquareGlyph: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="10.2" fill="rgba(0,0,0,0.42)" stroke="#f29ae0" strokeWidth="1.6" />
    <rect x="8.1" y="8.1" width="7.8" height="7.8" fill="none" stroke="#f7b6ea" strokeWidth="2" />
  </svg>
);

/* ── PS4 System & Function Area Icons (20+ authentic Orbis OS silhouettes) ── */

export const Ps4StoreIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <path
      d="M22.5 21.5v-4c0-5.4 4.2-9.5 9.5-9.5s9.5 4.1 9.5 9.5v4"
      fill="none"
      stroke="currentColor"
      strokeWidth="3.8"
      strokeLinecap="round"
    />
    <path
      d="M13 21.5h38l-3.2 31.5a2 2 0 0 1-2 1.8H18.2a2 2 0 0 1-2-1.8L13 21.5z"
      fill="rgba(255,255,255,0.16)"
      stroke="currentColor"
      strokeWidth="3.6"
      strokeLinejoin="round"
    />
    <path
      d="M14.2 28.5h35.6"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      opacity="0.55"
    />
    <path
      d="M26 33.5v13.5M26 33.5h6.8a4.6 4.6 0 0 1 0 9.2H26"
      fill="none"
      stroke="currentColor"
      strokeWidth="3.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const Ps4LibraryIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <rect x="10" y="10" width="19" height="19" rx="1.5" fill="rgba(255,255,255,0.18)" stroke="currentColor" strokeWidth="3.4" />
    <rect x="35" y="10" width="19" height="19" rx="1.5" fill="rgba(255,255,255,0.08)" stroke="currentColor" strokeWidth="3.4" />
    <rect x="10" y="35" width="19" height="19" rx="1.5" fill="rgba(255,255,255,0.08)" stroke="currentColor" strokeWidth="3.4" />
    <rect x="35" y="35" width="19" height="19" rx="1.5" fill="rgba(255,255,255,0.18)" stroke="currentColor" strokeWidth="3.4" />
    <path d="M19.5 14.5l4.4 7.8H15.1l4.4-7.8z" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
    <circle cx="44.5" cy="19.5" r="4" fill="none" stroke="currentColor" strokeWidth="2.1" />
    <path d="M16 41l7 7M23 41l-7 7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    <rect x="40.8" y="40.8" width="7.4" height="7.4" fill="none" stroke="currentColor" strokeWidth="2.1" />
  </svg>
);

export const Ps4WhatsNewIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <path
      d="M11 26c0-5.4 2.1-10.4 5.6-14M53 26c0-5.4-2.1-10.4-5.6-14"
      fill="none"
      stroke="currentColor"
      strokeWidth="3.4"
      strokeLinecap="round"
      opacity="0.72"
    />
    <path
      d="M32 10.5c-8.6 0-14.6 6.2-14.6 15.5v10l-4.4 7.3a1.7 1.7 0 0 0 1.5 2.5h35a1.7 1.7 0 0 0 1.5-2.5L46.6 36V26c0-9.3-6-15.5-14.6-15.5z"
      fill="rgba(255,255,255,0.16)"
      stroke="currentColor"
      strokeWidth="3.6"
      strokeLinejoin="round"
    />
    <path
      d="M25.5 46.2c1.1 4.1 3.5 6.3 6.5 6.3s5.4-2.2 6.5-6.3"
      fill="none"
      stroke="currentColor"
      strokeWidth="3.6"
      strokeLinecap="round"
    />
    <circle cx="32" cy="24" r="3" fill="currentColor" opacity="0.85" />
  </svg>
);

export const Ps4FriendsProfileIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <circle cx="24.5" cy="22.5" r="8.5" fill="rgba(255,255,255,0.16)" stroke="currentColor" strokeWidth="3.6" />
    <path
      d="M9.5 50.5c0-8.2 6.5-13.5 15-13.5s15 5.3 15 13.5"
      fill="rgba(255,255,255,0.12)"
      stroke="currentColor"
      strokeWidth="3.6"
      strokeLinecap="round"
    />
    <circle cx="44.5" cy="24.5" r="6" fill="none" stroke="currentColor" strokeWidth="3.4" />
    <path
      d="M41.5 37.5c6.5 1 11.8 5.2 12.8 12.2"
      fill="none"
      stroke="currentColor"
      strokeWidth="3.4"
      strokeLinecap="round"
    />
  </svg>
);

export const Ps4ThemesBrushIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <path
      d="M46.5 11.5L52.5 17.5 29.5 40.5 23.5 34.5 46.5 11.5z"
      fill="rgba(255,255,255,0.18)"
      stroke="currentColor"
      strokeWidth="3.5"
      strokeLinejoin="round"
    />
    <path
      d="M23.5 34.5c-4.8 1.2-7.8 4.4-8.2 8.7-.3 3.2-2.6 5.2-5.3 6.3 4.8 2.8 11.6 3.1 16-.9 2.4-2.2 3.5-5 3.5-8.1"
      fill="rgba(255,255,255,0.12)"
      stroke="currentColor"
      strokeWidth="3.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M14 19a4 4 0 1 0 0 .1M18 11a3 3 0 1 0 0 .1M47 45a4 4 0 1 0 0 .1"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      opacity="0.82"
    />
  </svg>
);

export const Ps4BrowserGlobeIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <circle
      cx="32"
      cy="32"
      r="20.5"
      fill="rgba(255,255,255,0.14)"
      stroke="currentColor"
      strokeWidth="3.6"
    />
    <ellipse
      cx="32"
      cy="32"
      rx="9.5"
      ry="20.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.8"
    />
    <path
      d="M12.5 25.5h39M12.5 38.5h39"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
    />
    <path
      d="M8.5 38.5c7.5 6.8 39.5-6.2 47-13"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      opacity="0.82"
    />
  </svg>
);

export const Ps4SettingsToolboxIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <path
      d="M23 21v-5.5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2V21"
      fill="none"
      stroke="currentColor"
      strokeWidth="3.8"
      strokeLinejoin="round"
    />
    <rect
      x="9"
      y="21"
      width="46"
      height="31"
      rx="2.5"
      fill="rgba(255,255,255,0.16)"
      stroke="currentColor"
      strokeWidth="3.8"
    />
    <path d="M9 33.5h46" fill="none" stroke="currentColor" strokeWidth="3.2" />
    <rect x="20" y="30" width="6.5" height="7" rx="1" fill="currentColor" />
    <rect x="37.5" y="30" width="6.5" height="7" rx="1" fill="currentColor" />
  </svg>
);

export const Ps4PowerIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path d="M12 3v9" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    <path
      d="M7.3 5.8a8.2 8.2 0 1 0 9.4 0"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
  </svg>
);

export const Ps4TrophyIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      d="M7 4h10v5a5 5 0 0 1-10 0V4zM7 6H4.5a1.5 1.5 0 0 0-1.5 1.5v1A3.5 3.5 0 0 0 6.5 12H7M17 6h2.5A1.5 1.5 0 0 1 21 7.5v1a3.5 3.5 0 0 1-3.5 3.5H17M12 14v4M8 20h8"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/* ── Row Icon Mapper for SettingsPanel (#set / #per) & QuickMenu ── */

export const Ps4RowIcon: React.FC<{ name: string; className?: string }> = ({ name, className }) => {
  switch (name) {
    case 'sound':
      return <Volume2 className={className} aria-hidden="true" />;
    case 'vol':
    case 'musicVol':
      return <Sliders className={className} aria-hidden="true" />;
    case 'music':
      return <Music className={className} aria-hidden="true" />;
    case 'anim':
      return <Sparkles className={className} aria-hidden="true" />;
    case 'clock':
      return <Clock className={className} aria-hidden="true" />;
    case 'emailAccount':
      return <Mail className={className} aria-hidden="true" />;
    case 'name':
      return <UserIcon className={className} aria-hidden="true" />;
    case 'fs':
      return <Maximize2 className={className} aria-hidden="true" />;
    case 'reset':
    case 'resetLook':
    case 'clearCustomFont':
      return <RotateCcw className={className} aria-hidden="true" />;
    case 'about':
      return <Info className={className} aria-hidden="true" />;
    case 'switchAccount':
      return <Users className={className} aria-hidden="true" />;
    case 'signOut':
      return <DoorOpen className={className} aria-hidden="true" />;
    case 'bgMode':
    case 'theme':
      return <Waves className={className} aria-hidden="true" />;
    case 'photo':
    case 'avatar':
    case 'banner':
      return <ImageIcon className={className} aria-hidden="true" />;
    case 'photoUrl':
      return <Link2 className={className} aria-hidden="true" />;
    case 'blur':
    case 'dim':
      return <SunMedium className={className} aria-hidden="true" />;
    case 'c1':
    case 'c2':
    case 'accent':
    case 'profAccent':
      return <Palette className={className} aria-hidden="true" />;
    case 'tsize':
      return <Monitor className={className} aria-hidden="true" />;
    case 'font':
      return <Type className={className} aria-hidden="true" />;
    case 'importFontFile':
      return <FileUp className={className} aria-hidden="true" />;
    case 'importFontUrl':
      return <Globe className={className} aria-hidden="true" />;
    case 'gamebg':
      return <Gamepad2 className={className} aria-hidden="true" />;
    case 'avatarClear':
    case 'bannerClear':
      return <Trash2 className={className} aria-hidden="true" />;
    case 'store':
      return <Ps4StoreIcon className={className} />;
    case 'lib':
      return <Ps4LibraryIcon className={className} />;
    case 'profile':
      return <Ps4FriendsProfileIcon className={className} />;
    case 'personalize':
      return <Ps4ThemesBrushIcon className={className} />;
    case 'settings':
      return <Ps4SettingsToolboxIcon className={className} />;
    case 'folderNew':
      return <FolderPlus className={className} aria-hidden="true" />;
    case 'folderMove':
      return <FolderInput className={className} aria-hidden="true" />;
    case 'play':
      return <Play className={className} aria-hidden="true" />;
    case 'homeFirst':
      return <RotateCcw className={className} aria-hidden="true" />;
    case 'showPlayedGames':
      return <Gamepad2 className={className} aria-hidden="true" />;
    case 'showPlayTime':
      return <Clock className={className} aria-hidden="true" />;
    case 'showFollowers':
      return <Users className={className} aria-hidden="true" />;
    case 'showFriends':
      return <UserCheck className={className} aria-hidden="true" />;
    case 'showFollowing':
      return <UserPlus className={className} aria-hidden="true" />;
    case 'showProfileViews':
      return <Eye className={className} aria-hidden="true" />;
    case 'discoverableByEmail':
      return <Mail className={className} aria-hidden="true" />;
    case 'showActivityStatus':
      return <Activity className={className} aria-hidden="true" />;
    case 'nameCooldown':
      return <Lock className={className} aria-hidden="true" />;
    case 'security':
      return <Shield className={className} aria-hidden="true" />;
    case 'power':
      return <LogOut className={className} aria-hidden="true" />;
    default:
      return <ListChecks className={className} aria-hidden="true" />;
  }
};
