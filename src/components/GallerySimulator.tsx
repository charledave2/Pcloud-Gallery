import { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Info,
  LogOut,
  Play,
  RefreshCw,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import type {
  AuthMode,
  DiffLogEntry,
  MediaFilter,
  PCloudRegion,
  SimulatorFolder,
  SimulatorMediaItem,
  SimulatorScreen,
} from '../types/studio';
import {
  IMG_ALPINE,
  IMG_CABIN,
  IMG_COAST,
  IMG_DUNES,
  IMG_TOKYO,
  formatBytes,
  formatDuration,
} from '../data/simulatorData';

interface GallerySimulatorProps {
  folders: SimulatorFolder[];
  mediaItems: SimulatorMediaItem[];
  diffId: number;
  diffLog: DiffLogEntry[];
  region: PCloudRegion;
  urlVersion: number;
  cacheHits: number;
  fileLinkCalls: number;
  onRegionChange: (region: PCloudRegion) => void;
  onSyncDiff: (newItem?: SimulatorMediaItem) => void;
  onExpireUrls: () => void;
  onRecordCacheHit: () => void;
  onRecordFileLinkCall: (fileId: number) => void;
}

const INCOMING_SAMPLES: Omit<SimulatorMediaItem, 'fileId' | 'urlVersion' | 'isCached' | 'fullResLoaded'>[] = [
  {
    parentFolderId: 1001,
    name: 'Granite_Peak_Sunrise.jpg',
    contentType: 'image/jpeg',
    isVideo: false,
    hash: 'c7e19b44',
    sizeBytes: 6150200,
    modified: '2026-12-23 08:41',
    width: 4032,
    height: 3024,
    assetUrl: IMG_ALPINE,
  },
  {
    parentFolderId: 1002,
    name: 'Evening_Rain_Loop.mp4',
    contentType: 'video/mp4',
    isVideo: true,
    durationSeconds: 31,
    hash: 'e4b02f17',
    sizeBytes: 36400000,
    modified: '2026-12-23 08:52',
    width: 3840,
    height: 2160,
    assetUrl: IMG_TOKYO,
  },
  {
    parentFolderId: 1003,
    name: 'Spruce_Trail_Morning.jpg',
    contentType: 'image/jpeg',
    isVideo: false,
    hash: '91da66c3',
    sizeBytes: 5412800,
    modified: '2026-12-23 09:00',
    width: 4032,
    height: 3024,
    assetUrl: IMG_CABIN,
  },
  {
    parentFolderId: 1004,
    name: 'Dune_Wind_Clip.mp4',
    contentType: 'video/mp4',
    isVideo: true,
    durationSeconds: 24,
    hash: '5f82a10d',
    sizeBytes: 28900000,
    modified: '2026-12-23 09:01',
    width: 3840,
    height: 2160,
    assetUrl: IMG_DUNES,
  },
  {
    parentFolderId: 1001,
    name: 'Low_Tide_Basalt.jpg',
    contentType: 'image/jpeg',
    isVideo: false,
    hash: '33ce0a78',
    sizeBytes: 5890100,
    modified: '2026-12-23 09:02',
    width: 4000,
    height: 3000,
    assetUrl: IMG_COAST,
  },
];

export function GallerySimulator({
  folders,
  mediaItems,
  diffId,
  diffLog,
  region,
  urlVersion,
  cacheHits,
  fileLinkCalls,
  onRegionChange,
  onSyncDiff,
  onExpireUrls,
  onRecordCacheHit,
  onRecordFileLinkCall,
}: GallerySimulatorProps) {
  const [screen, setScreen] = useState<SimulatorScreen>('login');
  const [authMode, setAuthMode] = useState<AuthMode>('token');
  const [accessToken, setAccessToken] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const [selectedFolderId, setSelectedFolderId] = useState<number>(folders[0]?.folderId ?? 1001);
  const [mediaFilter, setMediaFilter] = useState<MediaFilter>('all');
  const [selectedFileId, setSelectedFileId] = useState<number>(mediaItems[0]?.fileId ?? 88201);

  const [viewerLoadingFullRes, setViewerLoadingFullRes] = useState(false);
  const [showViewerChrome, setShowViewerChrome] = useState(true);
  const [showDetails, setShowDetails] = useState(true);
  const [videoPlaying, setVideoPlaying] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragStartRef = useRef<{ x: number; y: number; originX: number; originY: number } | null>(
    null
  );
  const sampleCounterRef = useRef(0);

  const selectedFolder = folders.find((f) => f.folderId === selectedFolderId) ?? folders[0];

  const folderMedia = useMemo(() => {
    const items = mediaItems.filter((item) => item.parentFolderId === selectedFolderId);
    if (mediaFilter === 'image') return items.filter((i) => !i.isVideo);
    if (mediaFilter === 'video') return items.filter((i) => i.isVideo);
    return items;
  }, [mediaItems, selectedFolderId, mediaFilter]);

  const activeViewerItem = useMemo(
    () => mediaItems.find((item) => item.fileId === selectedFileId) ?? mediaItems[0],
    [mediaItems, selectedFileId]
  );

  const activeViewerIndex = folderMedia.findIndex((i) => i.fileId === activeViewerItem?.fileId);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (authMode === 'token' && !accessToken.trim()) {
      setLoginError('Enter a pCloud access token or use the demo session.');
      return;
    }
    if (authMode === 'credentials' && (!email.trim() || !password.trim())) {
      setLoginError('Enter both email and password or use the demo session.');
      return;
    }
    setLoginError(null);
    setIsLoggingIn(true);
    setTimeout(() => {
      setIsLoggingIn(false);
      setScreen('folders');
    }, 350);
  };

  const handleDemoFill = () => {
    setLoginError(null);
    if (authMode === 'token') {
      setAccessToken('pcl_live_demo_8f42b9d1e7c0a3');
    } else {
      setEmail('alex.morgan@example.com');
      setPassword('••••••••••••');
    }
  };

  const handleTriggerSync = () => {
    if (isSyncing) return;
    setIsSyncing(true);
    setSyncNotice(null);
    setTimeout(() => {
      const template = INCOMING_SAMPLES[sampleCounterRef.current % INCOMING_SAMPLES.length];
      sampleCounterRef.current += 1;
      const newItem: SimulatorMediaItem = {
        ...template,
        fileId: 89000 + sampleCounterRef.current,
        urlVersion,
        isCached: true,
        fullResLoaded: false,
      };
      onSyncDiff(newItem);
      setIsSyncing(false);
      setSyncNotice(`Applied 1 new entry · diff #${diffId + 3}`);
    }, 450);
  };

  const openViewer = (fileId: number) => {
    setSelectedFileId(fileId);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setVideoPlaying(false);
    setShowViewerChrome(true);
    setShowDetails(true);
    setScreen('viewer');

    const item = mediaItems.find((i) => i.fileId === fileId);
    if (item && !item.fullResLoaded) {
      setViewerLoadingFullRes(true);
      setTimeout(() => {
        onRecordFileLinkCall(fileId);
        setViewerLoadingFullRes(false);
      }, 420);
    }
  };

  const openFolder = (folderId: number) => {
    setSelectedFolderId(folderId);
    setMediaFilter('all');
    onRecordCacheHit();
    setScreen('grid');
  };

  const navigateViewer = (dir: -1 | 1) => {
    if (folderMedia.length === 0) return;
    const base = activeViewerIndex >= 0 ? activeViewerIndex : 0;
    const nextIdx = (base + dir + folderMedia.length) % folderMedia.length;
    openViewer(folderMedia[nextIdx].fileId);
  };

  const handleViewerDoubleClick = () => {
    if (zoom > 1) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
    } else {
      setZoom(2.4);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (zoom <= 1) return;
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      originX: pan.x,
      originY: pan.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current || zoom <= 1) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setPan({
      x: Math.max(-180, Math.min(180, dragStartRef.current.originX + dx)),
      y: Math.max(-220, Math.min(220, dragStartRef.current.originY + dy)),
    });
  };

  const handlePointerUp = () => {
    dragStartRef.current = null;
  };

  const regionHost = region === 'us' ? 'api.pcloud.com' : 'eapi.pcloud.com';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
      {/* Left: Interactive OLED Phone Simulator */}
      <div className="lg:col-span-5 flex flex-col items-center justify-center bg-[#0A0A0A] border border-[#242424] rounded-2xl p-6 sm:p-8">
        {/* Phone Bezel */}
        <div className="w-full max-w-[360px] h-[680px] bg-black rounded-[38px] border border-[#2A2A2E] overflow-hidden flex flex-col shadow-2xl">
          {/* Android Status Bar */}
          <div className="h-9 px-6 bg-black flex items-center justify-between text-[11px] font-mono tabular-nums text-[#FAFAFA]/80 shrink-0 select-none">
            <span>9:41</span>
            <div className="w-16 h-3.5 rounded-full bg-[#121212]" />
            <span>5G · 94%</span>
          </div>

          {/* Screen Viewport */}
          <div className="flex-1 min-h-0 flex flex-col bg-black relative overflow-hidden">
            {screen === 'login' && (
              <form
                onSubmit={handleLogin}
                className="flex-1 overflow-y-auto phone-scrollbar px-5 py-8 flex flex-col justify-center"
              >
                <div className="mb-7">
                  <h2 className="text-[22px] font-semibold tracking-tight text-[#FAFAFA] font-display">
                    pCloud Direct Gallery
                  </h2>
                  <p className="mt-1.5 text-[12px] leading-relaxed text-[#9A9AA0]">
                    Offline-first OLED gallery backed directly by your pCloud account.
                  </p>
                </div>

                {/* Auth Mode */}
                <label className="text-[11px] font-mono text-[#9A9AA0] mb-1.5">
                  Authentication
                </label>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#121212] border border-[#242424] mb-4">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('token');
                      setLoginError(null);
                    }}
                    className={`py-2 px-2 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors ${
                      authMode === 'token'
                        ? 'bg-[#FAFAFA] text-black'
                        : 'text-[#9A9AA0] hover:text-[#FAFAFA]'
                    }`}
                  >
                    Access Token
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('credentials');
                      setLoginError(null);
                    }}
                    className={`py-2 px-2 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors ${
                      authMode === 'credentials'
                        ? 'bg-[#FAFAFA] text-black'
                        : 'text-[#9A9AA0] hover:text-[#FAFAFA]'
                    }`}
                  >
                    Email & Password
                  </button>
                </div>

                {/* Region */}
                <label className="text-[11px] font-mono text-[#9A9AA0] mb-1.5">
                  pCloud Region
                </label>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#121212] border border-[#242424] mb-5">
                  <button
                    type="button"
                    onClick={() => onRegionChange('us')}
                    className={`py-2 px-2 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors ${
                      region === 'us'
                        ? 'bg-[#FAFAFA] text-black'
                        : 'text-[#9A9AA0] hover:text-[#FAFAFA]'
                    }`}
                  >
                    US · api.pcloud
                  </button>
                  <button
                    type="button"
                    onClick={() => onRegionChange('eu')}
                    className={`py-2 px-2 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors ${
                      region === 'eu'
                        ? 'bg-[#FAFAFA] text-black'
                        : 'text-[#9A9AA0] hover:text-[#FAFAFA]'
                    }`}
                  >
                    EU · eapi.pcloud
                  </button>
                </div>

                {/* Credential Inputs */}
                {authMode === 'token' ? (
                  <div className="mb-4">
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-[11px] text-[#9A9AA0]">Access Token</label>
                      <button
                        type="button"
                        onClick={handleDemoFill}
                        className="text-[11px] text-[#19A7CE] hover:underline whitespace-nowrap"
                      >
                        Fill demo token
                      </button>
                    </div>
                    <input
                      type="text"
                      value={accessToken}
                      onChange={(e) => {
                        setAccessToken(e.target.value);
                        setLoginError(null);
                      }}
                      placeholder="Paste pCloud OAuth token"
                      className="w-full h-11 px-3 rounded-lg bg-[#121212] border border-[#242424] focus:border-[#19A7CE] focus:outline-none text-[12px] font-mono text-[#FAFAFA] placeholder:text-[#6E6E75]"
                    />
                    <p className="mt-1.5 text-[11px] text-[#6E6E75]">
                      Recommended for accounts with 2FA enabled.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3 mb-4">
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-[11px] text-[#9A9AA0]">Email</label>
                        <button
                          type="button"
                          onClick={handleDemoFill}
                          className="text-[11px] text-[#19A7CE] hover:underline whitespace-nowrap"
                        >
                          Fill demo login
                        </button>
                      </div>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          setLoginError(null);
                        }}
                        placeholder="you@example.com"
                        className="w-full h-11 px-3 rounded-lg bg-[#121212] border border-[#242424] focus:border-[#19A7CE] focus:outline-none text-[12px] text-[#FAFAFA] placeholder:text-[#6E6E75]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#9A9AA0] mb-1.5">Password</label>
                      <input
                        type="password"
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          setLoginError(null);
                        }}
                        placeholder="••••••••"
                        className="w-full h-11 px-3 rounded-lg bg-[#121212] border border-[#242424] focus:border-[#19A7CE] focus:outline-none text-[12px] text-[#FAFAFA] placeholder:text-[#6E6E75]"
                      />
                    </div>
                  </div>
                )}

                {loginError && (
                  <p className="mb-3 text-[11px] text-red-400">{loginError}</p>
                )}

                <button
                  type="submit"
                  disabled={isLoggingIn}
                  className="w-full h-12 rounded-lg bg-[#19A7CE] hover:bg-[#2BB8DF] text-black text-[13px] font-semibold transition-colors flex items-center justify-center whitespace-nowrap"
                >
                  {isLoggingIn ? 'Connecting via /userinfo…' : 'Connect & Sync'}
                </button>
                <p className="mt-3 text-center text-[10px] font-mono text-[#6E6E75]">
                  EncryptedSharedPreferences · {regionHost}
                </p>
              </form>
            )}

            {screen === 'folders' && (
              <div className="flex-1 min-h-0 flex flex-col">
                <div className="px-4 py-3 flex items-center justify-between border-b border-[#1A1A1A] shrink-0">
                  <div className="min-w-0">
                    <h2 className="text-[18px] font-semibold text-[#FAFAFA] leading-tight">
                      Albums
                    </h2>
                    <p className="text-[10px] font-mono tabular-nums text-[#9A9AA0]">
                      diff #{diffId} · {region.toUpperCase()}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={handleTriggerSync}
                      disabled={isSyncing}
                      aria-label="Sync library"
                      className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#FAFAFA] hover:bg-[#181818] transition-colors"
                    >
                      <RefreshCw
                        className={`w-4 h-4 ${isSyncing ? 'animate-spin text-[#19A7CE]' : ''}`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => setScreen('login')}
                      aria-label="Sign out"
                      className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#9A9AA0] hover:text-[#FAFAFA] hover:bg-[#181818] transition-colors"
                    >
                      <LogOut className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {syncNotice && (
                  <div className="px-4 py-2 bg-[#121212] border-b border-[#1F1F1F] text-[11px] font-mono text-[#19A7CE]">
                    {syncNotice}
                  </div>
                )}

                <div className="flex-1 overflow-y-auto phone-scrollbar p-4">
                  <div className="grid grid-cols-2 gap-3.5">
                    {folders.map((folder) => {
                      const items = mediaItems.filter((m) => m.parentFolderId === folder.folderId);
                      const cover = items[0];
                      const videosCount = items.filter((m) => m.isVideo).length;
                      return (
                        <button
                          key={folder.folderId}
                          type="button"
                          onClick={() => openFolder(folder.folderId)}
                          className="text-left group focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#19A7CE] rounded-xl"
                        >
                          <div className="aspect-square rounded-xl overflow-hidden bg-[#121212] border border-[#242424] mb-2">
                            {cover ? (
                              <img
                                src={cover.assetUrl}
                                alt={folder.name}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                              />
                            ) : (
                              <div className="w-full h-full bg-[#121212]" />
                            )}
                          </div>
                          <div className="text-[13px] font-medium text-[#FAFAFA] truncate">
                            {folder.name}
                          </div>
                          <div className="text-[11px] text-[#9A9AA0] tabular-nums">
                            {items.length} items{videosCount > 0 ? ` · ${videosCount} video` : ''}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {screen === 'grid' && (
              <div className="flex-1 min-h-0 flex flex-col">
                <div className="px-2 py-2 flex items-center gap-2 border-b border-[#1A1A1A] shrink-0">
                  <button
                    type="button"
                    onClick={() => setScreen('folders')}
                    aria-label="Back to albums"
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#FAFAFA] hover:bg-[#181818] transition-colors shrink-0"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-[15px] font-semibold text-[#FAFAFA] truncate leading-tight">
                      {selectedFolder?.name}
                    </h2>
                    <p className="text-[10px] font-mono tabular-nums text-[#9A9AA0]">
                      {folderMedia.length} items · 512×512 cached
                    </p>
                  </div>
                </div>

                <div className="px-3 py-2 flex items-center gap-1.5 border-b border-[#141414] shrink-0">
                  {(['all', 'image', 'video'] as MediaFilter[]).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setMediaFilter(f)}
                      className={`px-3 py-1 rounded-md text-[11px] font-medium whitespace-nowrap transition-colors ${
                        mediaFilter === f
                          ? 'bg-[#FAFAFA] text-black'
                          : 'bg-[#121212] text-[#9A9AA0] hover:text-[#FAFAFA]'
                      }`}
                    >
                      {f === 'all' ? 'All' : f === 'image' ? 'Photos' : 'Videos'}
                    </button>
                  ))}
                </div>

                <div className="flex-1 overflow-y-auto phone-scrollbar p-0.5">
                  <div className="grid grid-cols-3 gap-0.5">
                    {folderMedia.map((item) => (
                      <button
                        key={item.fileId}
                        type="button"
                        onClick={() => openViewer(item.fileId)}
                        className="relative aspect-square bg-[#121212] overflow-hidden group focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#19A7CE]"
                      >
                        <img
                          src={item.assetUrl}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                        />
                        {item.isVideo && (
                          <div className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/75 flex items-center gap-0.5 text-[9px] font-mono tabular-nums text-white">
                            <Play className="w-2.5 h-2.5 fill-white" />
                            <span>{formatDuration(item.durationSeconds)}</span>
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {screen === 'viewer' && activeViewerItem && (
              <div className="flex-1 min-h-0 flex flex-col relative bg-black select-none">
                {/* Media Canvas */}
                <div
                  className="flex-1 relative overflow-hidden flex items-center justify-center cursor-grab active:cursor-grabbing"
                  onDoubleClick={handleViewerDoubleClick}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerLeave={handlePointerUp}
                  onWheel={(e) => {
                    e.preventDefault();
                    setZoom((prev) =>
                      Math.max(1, Math.min(4, Number((prev + (e.deltaY < 0 ? 0.25 : -0.25)).toFixed(2))))
                    );
                  }}
                >
                  <img
                    src={activeViewerItem.assetUrl}
                    alt={activeViewerItem.name}
                    draggable={false}
                    referrerPolicy="no-referrer"
                    onClick={() => setShowViewerChrome((v) => !v)}
                    style={{
                      transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                      transition: dragStartRef.current ? 'none' : 'transform 160ms ease-out',
                    }}
                    className="max-w-full max-h-full object-contain"
                  />

                  {activeViewerItem.isVideo && (
                    <button
                      type="button"
                      onClick={() => setVideoPlaying((p) => !p)}
                      className="px-4 py-2 rounded-lg bg-black/75 border border-white/15 text-[#FAFAFA] text-[12px] font-medium flex items-center gap-2 hover:bg-black/90 transition-colors absolute"
                    >
                      <Play className="w-3.5 h-3.5 fill-white" />
                      <span>
                        {videoPlaying ? 'Pause Stream Preview' : 'Stream Video'}
                      </span>
                    </button>
                  )}

                  {showViewerChrome && folderMedia.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() => navigateViewer(-1)}
                        aria-label="Previous item"
                        className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => navigateViewer(1)}
                        aria-label="Next item"
                        className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>

                {/* Top Viewer Bar */}
                {showViewerChrome && (
                  <div className="absolute top-0 left-0 right-0 px-2 py-2 bg-gradient-to-b from-black/85 via-black/50 to-transparent flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setScreen('grid')}
                      aria-label="Back to grid"
                      className="w-9 h-9 flex items-center justify-center rounded-lg text-white hover:bg-white/10 shrink-0"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="text-[12px] font-medium text-white truncate">
                        {activeViewerItem.name}
                      </div>
                      <div className="text-[10px] font-mono tabular-nums text-white/70">
                        {viewerLoadingFullRes
                          ? 'Resolving /getfilelink…'
                          : activeViewerItem.isVideo
                            ? `Stream ready · ${formatDuration(activeViewerItem.durationSeconds)}`
                            : `Full-res ready · ${zoom.toFixed(1)}×`}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setZoom((z) => Math.min(4, Number((z + 0.5).toFixed(1))))}
                      aria-label="Zoom in"
                      className="w-8 h-8 flex items-center justify-center rounded-lg text-white/80 hover:text-white hover:bg-white/10"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setZoom(1);
                        setPan({ x: 0, y: 0 });
                      }}
                      aria-label="Reset zoom"
                      className="w-8 h-8 flex items-center justify-center rounded-lg text-white/80 hover:text-white hover:bg-white/10"
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowDetails((d) => !d)}
                      aria-label="Toggle details"
                      className={`w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white/10 ${
                        showDetails ? 'text-[#19A7CE]' : 'text-white/80'
                      }`}
                    >
                      <Info className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {/* Bottom Details Sheet */}
                {showDetails && showViewerChrome && (
                  <div className="bg-[#121212] border-t border-[#242424] px-4 py-3.5 space-y-1.5 shrink-0">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[#9A9AA0]">Resolution</span>
                      <span className="font-mono tabular-nums text-[#FAFAFA]">
                        {activeViewerItem.width} × {activeViewerItem.height}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[#9A9AA0]">Modified</span>
                      <span className="font-mono tabular-nums text-[#FAFAFA]">
                        {activeViewerItem.modified}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[#9A9AA0]">Size · Type</span>
                      <span className="font-mono tabular-nums text-[#FAFAFA]">
                        {formatBytes(activeViewerItem.sizeBytes)} · {activeViewerItem.contentType}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[#9A9AA0]">Coil Cache Key</span>
                      <span className="font-mono tabular-nums text-[#19A7CE]">
                        thumb_{activeViewerItem.fileId}_{activeViewerItem.hash}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[#9A9AA0]">/getfilelink</span>
                      <span className="font-mono text-[#FAFAFA]">
                        {viewerLoadingFullRes ? 'Fetching…' : 'Lazy-loaded on open'}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Android Gesture Pill */}
          <div className="h-5 bg-black flex items-center justify-center shrink-0">
            <div className="w-24 h-1 rounded-full bg-white/25" />
          </div>
        </div>
      </div>

      {/* Right: Companion Engineering Control Panel */}
      <div className="lg:col-span-7 flex flex-col gap-6">
        <div className="bg-[#121212] border border-[#242424] rounded-2xl p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-[28px] font-semibold tracking-tight text-[#FAFAFA]">
                Interactive OLED Gallery Simulator
              </h1>
              <p className="mt-2 text-sm text-[#9A9AA0] max-w-xl leading-relaxed">
                Step through the exact Jetpack Compose screens included in your downloadable Android
                project. Toggle regions, trigger incremental <code className="text-[#FAFAFA]">/diff</code> syncs,
                and rotate temporary CDN URLs while thumbnails stay pinned by{' '}
                <code className="text-[#19A7CE]">thumb_{'{fileId}'}_{'{hash}'}</code>.
              </p>
            </div>
          </div>

          {/* Quick Screen Switcher */}
          <div className="mt-6 flex flex-wrap items-center gap-1 p-1 bg-black border border-[#242424] rounded-lg w-fit">
            {([
              ['login', '1. Login'],
              ['folders', '2. Albums'],
              ['grid', '3. 3-Col Grid'],
              ['viewer', '4. Viewer'],
            ] as [SimulatorScreen, string][]).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  if (id === 'viewer') {
                    openViewer(activeViewerItem?.fileId ?? 88201);
                  } else {
                    setScreen(id);
                  }
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                  screen === id
                    ? 'bg-[#FAFAFA] text-black'
                    : 'text-[#9A9AA0] hover:text-[#FAFAFA]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Key Runtime Metrics */}
          <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-4 pt-6 border-t border-[#242424]">
            <div>
              <div className="text-xs text-[#9A9AA0]">Stored diffid</div>
              <div className="mt-1 text-xl font-mono tabular-nums font-medium text-[#FAFAFA]">
                #{diffId}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#9A9AA0]">Indexed media</div>
              <div className="mt-1 text-xl font-mono tabular-nums font-medium text-[#FAFAFA]">
                {mediaItems.length}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#9A9AA0]">Thumb cache hits</div>
              <div className="mt-1 text-xl font-mono tabular-nums font-medium text-[#19A7CE]">
                {cacheHits}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#9A9AA0]">/getfilelink calls</div>
              <div className="mt-1 text-xl font-mono tabular-nums font-medium text-[#FAFAFA]">
                {fileLinkCalls}
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="mt-6 pt-6 border-t border-[#242424] flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleTriggerSync}
              disabled={isSyncing}
              className="px-4 py-2 rounded-lg bg-[#19A7CE] hover:bg-[#2BB8DF] text-black text-xs font-semibold flex items-center gap-2 whitespace-nowrap transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Polling /diff…' : 'Simulate /diff Update'}</span>
            </button>
            <button
              type="button"
              onClick={onExpireUrls}
              className="px-4 py-2 rounded-lg bg-black border border-[#323232] hover:border-[#FAFAFA]/40 text-[#FAFAFA] text-xs font-medium flex items-center gap-2 whitespace-nowrap transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Expire Signed URLs (v{urlVersion})</span>
            </button>
          </div>
        </div>

        {/* Diff Cursor & URL Rotation Log */}
        <div className="bg-[#121212] border border-[#242424] rounded-2xl p-6 flex-1 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-[#FAFAFA]">
              Incremental Sync Event Log
            </h2>
            <span className="text-xs font-mono tabular-nums text-[#9A9AA0]">
              {regionHost} · 512×512 · 500 MB cap
            </span>
          </div>
          <div className="divide-y divide-[#1E1E1E] overflow-y-auto oled-scrollbar flex-1">
            {diffLog.map((entry) => (
              <div
                key={`${entry.diffId}-${entry.target}`}
                className="py-2.5 flex items-center justify-between gap-4 text-xs"
              >
                <div className="min-w-0 flex items-center gap-3">
                  <span className="font-mono tabular-nums text-[#19A7CE] shrink-0">
                    #{entry.diffId}
                  </span>
                  <span className="font-mono text-[#9A9AA0] shrink-0">{entry.event}</span>
                  <span className="text-[#FAFAFA] truncate">{entry.target}</span>
                </div>
                <span className="font-mono tabular-nums text-[#6E6E75] shrink-0 hidden sm:inline">
                  {entry.timestamp}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-4 pt-4 border-t border-[#242424] flex flex-wrap items-center justify-between gap-2 text-xs text-[#9A9AA0]">
            <span>
              URL rotation count: <strong className="font-mono tabular-nums text-[#FAFAFA]">v{urlVersion}</strong> (0 thumbnails re-downloaded)
            </span>
            <span className="font-mono text-[#9A9AA0]">Key format: thumb_fileId_hash</span>
          </div>
        </div>
      </div>
    </div>
  );
}
