import { ArrowRight } from 'lucide-react';

interface ArchitectureViewProps {
  diffId: number;
  urlVersion: number;
  cacheHits: number;
  fileLinkCalls: number;
  onJumpToExplorer: () => void;
}

export function ArchitectureView({
  diffId,
  urlVersion,
  cacheHits,
  fileLinkCalls,
  onJumpToExplorer,
}: ArchitectureViewProps) {
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[#242424]">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#FAFAFA]">
            Sync Strategy & Persistent Thumbnail Cache
          </h1>
          <p className="mt-1.5 text-sm text-[#9A9AA0] max-w-2xl">
            How pCloud Direct Gallery stays offline-first, handles expiring signed URLs cleanly, and
            indexes both photos and videos with minimal REST requests.
          </p>
        </div>
        <button
          type="button"
          onClick={onJumpToExplorer}
          className="px-4 py-2 rounded-lg bg-[#121212] border border-[#323232] hover:border-[#FAFAFA]/40 text-xs font-medium text-[#FAFAFA] flex items-center gap-2 whitespace-nowrap transition-colors"
        >
          <span>Inspect Kotlin Layer</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Live Snapshot Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-[#121212] border border-[#242424] rounded-xl p-4">
          <div className="text-xs text-[#9A9AA0]">Thumbnail Resolution</div>
          <div className="mt-1.5 text-lg font-mono tabular-nums font-medium text-[#FAFAFA]">
            512 × 512 px
          </div>
          <div className="mt-1 text-[11px] text-[#6E6E75]">Batched 50 IDs / request</div>
        </div>
        <div className="bg-[#121212] border border-[#242424] rounded-xl p-4">
          <div className="text-xs text-[#9A9AA0]">Coil Disk Cache Cap</div>
          <div className="mt-1.5 text-lg font-mono tabular-nums font-medium text-[#FAFAFA]">
            500 MB
          </div>
          <div className="mt-1 text-[11px] text-[#6E6E75]">25% heap memory cache</div>
        </div>
        <div className="bg-[#121212] border border-[#242424] rounded-xl p-4">
          <div className="text-xs text-[#9A9AA0]">Current Simulator Cursor</div>
          <div className="mt-1.5 text-lg font-mono tabular-nums font-medium text-[#19A7CE]">
            diff #{diffId}
          </div>
          <div className="mt-1 text-[11px] text-[#6E6E75]">URL rotation v{urlVersion}</div>
        </div>
        <div className="bg-[#121212] border border-[#242424] rounded-xl p-4">
          <div className="text-xs text-[#9A9AA0]">Cache Efficiency</div>
          <div className="mt-1.5 text-lg font-mono tabular-nums font-medium text-[#FAFAFA]">
            {cacheHits} hits · {fileLinkCalls} full
          </div>
          <div className="mt-1 text-[11px] text-[#6E6E75]">/getfilelink only on open</div>
        </div>
      </div>

      {/* System Flow Diagram */}
      <div className="bg-[#0A0A0A] border border-[#242424] rounded-2xl p-6 overflow-x-auto oled-scrollbar">
        <h2 className="text-sm font-semibold text-[#FAFAFA] mb-4">
          Offline-First Data Flow (MVVM + Room + Coil)
        </h2>
        <pre className="text-[12px] leading-relaxed text-[#D4D4D8] font-mono">{`┌──────────────────────────┐      ┌───────────────────────────────┐
│ LoginScreen              │      │ pCloud REST (US / EU Host)    │
│  Token or Email/Password │─────►│  GET /userinfo?getauth=1      │
└────────────┬─────────────┘      └───────────────┬───────────────┘
             │ EncryptedSharedPreferences         │
             ▼                                    ▼
┌──────────────────────────┐      ┌───────────────────────────────┐
│ FoldersScreen            │      │ GalleryRepository             │
│  Room Flow<FolderCount>  │◄────►│  1st run: /diff?last=1        │
│  Manual Sync Trigger     │      │           /listfolder?rec=1   │
└────────────┬─────────────┘      │  Later:   /diff?diffid=CURSOR │
             │                    └───────────────┬───────────────┘
             ▼                                    │
┌──────────────────────────┐                      ▼
│ MediaGridScreen (3-Col)  │      ┌───────────────────────────────┐
│  All · Photos · Videos   │◄────►│ Coil ImageLoader (500 MB)     │
│  Key: thumb_id_hash      │      │  Hit? Serve from Disk/Mem     │
└────────────┬─────────────┘      │  Miss? Batch /getthumbslinks  │
             │ Tap item           └───────────────────────────────┘
             ▼
┌──────────────────────────┐      ┌───────────────────────────────┐
│ FullScreenViewerScreen   │      │ Lazy Full-Resolution Link     │
│  Pinch/Double-Tap Zoom   │─────►│  GET /getfilelink?fileid=...  │
│  Metadata + Video Stream │      │  Only fired when item opens   │
└──────────────────────────┘      └───────────────────────────────┘`}</pre>
      </div>

      {/* Room Schema Table */}
      <div className="bg-[#121212] border border-[#242424] rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#242424]">
          <h2 className="text-sm font-semibold text-[#FAFAFA]">Room Database Schema (v1)</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#242424] text-[#9A9AA0]">
                <th className="py-3 px-6 font-medium">Table</th>
                <th className="py-3 px-6 font-medium">Primary Key</th>
                <th className="py-3 px-6 font-medium">Key Columns</th>
                <th className="py-3 px-6 font-medium">Purpose</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E1E1E] font-mono">
              <tr>
                <td className="py-3.5 px-6 text-[#19A7CE]">folders</td>
                <td className="py-3.5 px-6 text-[#FAFAFA]">folderId</td>
                <td className="py-3.5 px-6 text-[#D4D4D8]">parentFolderId, name, path, modified</td>
                <td className="py-3.5 px-6 font-sans text-[#9A9AA0]">
                  Album metadata joined with item counts and latest cover hash
                </td>
              </tr>
              <tr>
                <td className="py-3.5 px-6 text-[#19A7CE]">media_items</td>
                <td className="py-3.5 px-6 text-[#FAFAFA]">fileId</td>
                <td className="py-3.5 px-6 text-[#D4D4D8]">
                  parentFolderId, name, contentType, isVideo, durationSeconds, hash, modified, width, height
                </td>
                <td className="py-3.5 px-6 font-sans text-[#9A9AA0]">
                  Photos and videos with immutable hash driving permanent thumbnail cache keys
                </td>
              </tr>
              <tr>
                <td className="py-3.5 px-6 text-[#19A7CE]">sync_state</td>
                <td className="py-3.5 px-6 text-[#FAFAFA]">id = 1</td>
                <td className="py-3.5 px-6 text-[#D4D4D8]">lastDiffId, lastSyncTimestamp, activeRegion</td>
                <td className="py-3.5 px-6 font-sans text-[#9A9AA0]">
                  Incremental cursor with automatic 6-month compaction fallback to full sync
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Key Engineering Guarantees */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="border-t border-[#242424] pt-4">
          <h3 className="text-sm font-semibold text-[#FAFAFA]">Expiring URL Immunity</h3>
          <p className="mt-2 text-xs leading-relaxed text-[#9A9AA0]">
            Cached thumbnails are checked in Coil memory and disk cache under{' '}
            <code className="text-[#FAFAFA]">thumb_{'{fileId}'}_{'{hash}'}</code> before any{' '}
            <code className="text-[#FAFAFA]">/getthumbslinks</code> request is issued. When signed
            URLs expire hours later, previously viewed folders remain instant offline.
          </p>
        </div>
        <div className="border-t border-[#242424] pt-4">
          <h3 className="text-sm font-semibold text-[#FAFAFA]">Dynamic US / EU Host Routing</h3>
          <p className="mt-2 text-xs leading-relaxed text-[#9A9AA0]">
            An OkHttp interceptor rewrites every request host at runtime to{' '}
            <code className="text-[#FAFAFA]">api.pcloud.com</code> or{' '}
            <code className="text-[#FAFAFA]">eapi.pcloud.com</code> based on the encrypted region
            saved at sign-in—no Retrofit rebuild required.
          </p>
        </div>
        <div className="border-t border-[#242424] pt-4">
          <h3 className="text-sm font-semibold text-[#FAFAFA]">Safe 6-Month Diff Compaction</h3>
          <p className="mt-2 text-xs leading-relaxed text-[#9A9AA0]">
            pCloud retains delta history for 6 months. If the local cursor age exceeds 180 days or
            the user switches regions, <code className="text-[#FAFAFA]">GalleryRepository</code>{' '}
            transparently falls back to a fresh recursive <code className="text-[#FAFAFA]">/listfolder</code>.
          </p>
        </div>
      </div>
    </div>
  );
}
