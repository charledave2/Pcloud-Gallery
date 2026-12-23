import { useCallback, useState } from 'react';
import { Check, Download } from 'lucide-react';
import { GallerySimulator } from './components/GallerySimulator';
import { SourceExplorer } from './components/SourceExplorer';
import { ArchitectureView } from './components/ArchitectureView';
import { CiBuildView } from './components/CiBuildView';
import { downloadAndroidProjectZip } from './data/androidProject';
import {
  INITIAL_DIFF_LOG,
  INITIAL_FOLDERS,
  INITIAL_MEDIA,
} from './data/simulatorData';
import type {
  DiffLogEntry,
  PCloudRegion,
  SimulatorMediaItem,
  StudioTab,
} from './types/studio';

const NAV_ITEMS: { id: StudioTab; label: string }[] = [
  { id: 'simulator', label: 'Simulator' },
  { id: 'explorer', label: 'Source Explorer' },
  { id: 'architecture', label: 'Sync & Cache' },
  { id: 'ci', label: 'CI Build' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<StudioTab>('simulator');
  const [region, setRegion] = useState<PCloudRegion>('us');
  const [mediaItems, setMediaItems] = useState<SimulatorMediaItem[]>(INITIAL_MEDIA);
  const [diffId, setDiffId] = useState<number>(40918);
  const [diffLog, setDiffLog] = useState<DiffLogEntry[]>(INITIAL_DIFF_LOG);
  const [urlVersion, setUrlVersion] = useState<number>(1);
  const [cacheHits, setCacheHits] = useState<number>(INITIAL_MEDIA.length);
  const [fileLinkCalls, setFileLinkCalls] = useState<number>(0);
  const [isExporting, setIsExporting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2400);
  }, []);

  const handleDownloadZip = useCallback(async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      await downloadAndroidProjectZip();
      showToast('Downloaded pcloud-direct-gallery-android.zip');
    } catch {
      showToast('Failed to assemble project ZIP archive');
    } finally {
      setIsExporting(false);
    }
  }, [isExporting, showToast]);

  const handleSyncDiff = useCallback((newItem?: SimulatorMediaItem) => {
    setDiffId((prev) => {
      const nextDiff = prev + 3;
      if (newItem) {
        setMediaItems((current) => [newItem, ...current]);
        setDiffLog((current) => [
          {
            diffId: nextDiff,
            event: 'createfile',
            target: newItem.name,
            timestamp: newItem.modified,
          },
          ...current.slice(0, 11),
        ]);
      }
      return nextDiff;
    });
  }, []);

  const handleExpireUrls = useCallback(() => {
    setUrlVersion((v) => v + 1);
    setCacheHits((h) => h + mediaItems.length);
    setMediaItems((current) =>
      current.map((item) => ({
        ...item,
        urlVersion: item.urlVersion + 1,
      }))
    );
    showToast(`Rotated signed URLs — ${mediaItems.length} thumbnails served from cache`);
  }, [mediaItems.length, showToast]);

  const handleRecordCacheHit = useCallback(() => {
    setCacheHits((h) => h + 3);
  }, []);

  const handleRecordFileLinkCall = useCallback((fileId: number) => {
    setFileLinkCalls((c) => c + 1);
    setMediaItems((current) =>
      current.map((item) =>
        item.fileId === fileId ? { ...item, fullResLoaded: true } : item
      )
    );
  }, []);

  return (
    <div className="min-h-screen bg-black text-[#FAFAFA] flex flex-col">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-black/95 backdrop-blur-md border-b border-[#1E1E1E]">
        <div className="max-w-[1360px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('simulator')}
            className="font-display text-[16px] sm:text-[17px] font-semibold tracking-tight text-[#FAFAFA] whitespace-nowrap shrink-0 cursor-pointer"
          >
            pCloud Direct Gallery
          </button>

          <nav
            aria-label="Workspace sections"
            className="hidden md:flex items-center gap-7 text-[13px] font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 whitespace-nowrap shrink-0 border-b transition-colors cursor-pointer ${
                    active
                      ? 'text-[#FAFAFA] border-[#19A7CE]'
                      : 'text-[#9A9AA0] border-transparent hover:text-[#FAFAFA]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={handleDownloadZip}
            disabled={isExporting}
            className="px-4 py-2 rounded-lg bg-[#19A7CE] hover:bg-[#2BB8DF] text-black text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isExporting ? 'Packing…' : 'Download ZIP'}</span>
          </button>
        </div>

        {/* Mobile Tab Strip */}
        <nav
          aria-label="Mobile workspace sections"
          className="md:hidden flex items-center gap-5 px-5 py-2.5 border-t border-[#181818] overflow-x-auto phone-scrollbar text-xs font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`whitespace-nowrap shrink-0 transition-colors ${
                  active ? 'text-[#19A7CE]' : 'text-[#9A9AA0]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1360px] w-full mx-auto px-5 sm:px-8 py-8 sm:py-10">
        {activeTab === 'simulator' && (
          <GallerySimulator
            folders={INITIAL_FOLDERS}
            mediaItems={mediaItems}
            diffId={diffId}
            diffLog={diffLog}
            region={region}
            urlVersion={urlVersion}
            cacheHits={cacheHits}
            fileLinkCalls={fileLinkCalls}
            onRegionChange={setRegion}
            onSyncDiff={handleSyncDiff}
            onExpireUrls={handleExpireUrls}
            onRecordCacheHit={handleRecordCacheHit}
            onRecordFileLinkCall={handleRecordFileLinkCall}
          />
        )}

        {activeTab === 'explorer' && (
          <SourceExplorer
            onDownloadZip={handleDownloadZip}
            onCopySuccess={(label) => showToast(`Copied ${label}`)}
          />
        )}

        {activeTab === 'architecture' && (
          <ArchitectureView
            diffId={diffId}
            urlVersion={urlVersion}
            cacheHits={cacheHits}
            fileLinkCalls={fileLinkCalls}
            onJumpToExplorer={() => setActiveTab('explorer')}
          />
        )}

        {activeTab === 'ci' && (
          <CiBuildView
            onDownloadZip={handleDownloadZip}
            onCopySuccess={(label) => showToast(`Copied ${label}`)}
          />
        )}
      </main>

      {/* Minimal Footer */}
      <footer className="border-t border-[#1A1A1A] py-5">
        <div className="max-w-[1360px] mx-auto px-5 sm:px-8 flex flex-wrap items-center justify-between gap-2 text-xs text-[#6E6E75]">
          <span>com.pcloud.directgallery · Kotlin 2.0.0 · Compose · Room · Coil 2.7.0</span>
          <span className="font-mono tabular-nums">minSdk 26 · targetSdk 34 · Gradle 8.7</span>
        </div>
      </footer>

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg bg-[#181818] border border-[#323232] text-xs text-[#FAFAFA] flex items-center gap-2 shadow-xl"
        >
          <Check className="w-3.5 h-3.5 text-[#19A7CE] shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
