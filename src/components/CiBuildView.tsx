import { Check, Copy, Download } from 'lucide-react';
import { useState } from 'react';
import { allProjectFiles } from '../data/androidProject';

interface CiBuildViewProps {
  onDownloadZip: () => void;
  onCopySuccess: (label: string) => void;
}

const TOOLCHAIN_ROWS = [
  ['Package ID', 'com.pcloud.directgallery'],
  ['SDK Targets', 'minSdk 26 · compileSdk 34 · targetSdk 34'],
  ['Java & Gradle', 'JDK 17 (Temurin) · Gradle 8.7 (setup-gradle@v4)'],
  ['AGP & Kotlin', 'AGP 8.5.2 · Kotlin 2.0.0 · Compose Compiler Plugin 2.0.0'],
  ['Annotation Processing', 'KSP 2.0.0-1.0.21 (Room 2.6.1 schema export enabled)'],
  ['Networking & Images', 'Retrofit 2.11.0 · OkHttp 4.12.0 · Gson · Coil 2.7.0'],
  ['Auth & Persistence', 'EncryptedSharedPreferences · Room KTX · Coroutines 1.8.1'],
  ['Build Output', 'app/build/outputs/apk/debug/app-debug.apk'],
];

export function CiBuildView({ onDownloadZip, onCopySuccess }: CiBuildViewProps) {
  const [copiedWorkflow, setCopiedWorkflow] = useState(false);
  const workflowFile = allProjectFiles.find((f) => f.path === '.github/workflows/build-apk.yml');

  const handleCopyWorkflow = async () => {
    if (!workflowFile) return;
    try {
      await navigator.clipboard.writeText(workflowFile.content);
      setCopiedWorkflow(true);
      onCopySuccess('.github/workflows/build-apk.yml');
      setTimeout(() => setCopiedWorkflow(false), 1600);
    } catch {
      onCopySuccess('Unable to access clipboard');
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[#242424]">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#FAFAFA]">
            GitHub Actions Cloud APK Build
          </h1>
          <p className="mt-1.5 text-sm text-[#9A9AA0] max-w-2xl">
            No local Android Studio or <code className="text-[#FAFAFA]">gradlew</code> wrapper
            required. Extract the ZIP, push to GitHub, and let Actions compile your debug APK.
          </p>
        </div>
        <button
          type="button"
          onClick={onDownloadZip}
          className="px-4 py-2 rounded-lg bg-[#19A7CE] hover:bg-[#2BB8DF] text-black text-xs font-semibold flex items-center gap-2 whitespace-nowrap transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Download Project ZIP</span>
        </button>
      </div>

      {/* 3-Step Launch Checklist */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-[#121212] border border-[#242424] rounded-2xl p-6">
          <div className="text-xs font-mono text-[#19A7CE]">01</div>
          <h2 className="mt-2 text-base font-semibold text-[#FAFAFA]">Extract & Push</h2>
          <p className="mt-2 text-xs leading-relaxed text-[#9A9AA0]">
            Download <code className="text-[#FAFAFA]">pcloud-direct-gallery-android.zip</code>,
            unzip it, and push the entire folder (including hidden{' '}
            <code className="text-[#FAFAFA]">.github/</code>) to a new GitHub repository.
          </p>
        </div>
        <div className="bg-[#121212] border border-[#242424] rounded-2xl p-6">
          <div className="text-xs font-mono text-[#19A7CE]">02</div>
          <h2 className="mt-2 text-base font-semibold text-[#FAFAFA]">Run Workflow</h2>
          <p className="mt-2 text-xs leading-relaxed text-[#9A9AA0]">
            Pushing to <code className="text-[#FAFAFA]">main</code> triggers{' '}
            <strong className="text-[#FAFAFA]">Build Android APK</strong> automatically using{' '}
            <code className="text-[#FAFAFA]">gradle/actions/setup-gradle@v4</code> with Gradle 8.7.
          </p>
        </div>
        <div className="bg-[#121212] border border-[#242424] rounded-2xl p-6">
          <div className="text-xs font-mono text-[#19A7CE]">03</div>
          <h2 className="mt-2 text-base font-semibold text-[#FAFAFA]">Install APK</h2>
          <p className="mt-2 text-xs leading-relaxed text-[#9A9AA0]">
            Open the completed run under the Actions tab and download the{' '}
            <strong className="text-[#FAFAFA]">pcloud-direct-gallery-debug</strong> artifact
            containing <code className="text-[#FAFAFA]">app-debug.apk</code>.
          </p>
        </div>
      </div>

      {/* Toolchain Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 bg-[#121212] border border-[#242424] rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#242424]">
            <h2 className="text-sm font-semibold text-[#FAFAFA]">Pinned Toolchain Matrix</h2>
          </div>
          <dl className="divide-y divide-[#1E1E1E]">
            {TOOLCHAIN_ROWS.map(([label, value]) => (
              <div key={label} className="px-6 py-3 flex flex-col gap-0.5">
                <dt className="text-[11px] text-[#9A9AA0]">{label}</dt>
                <dd className="text-xs font-mono text-[#FAFAFA] break-words">{value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="lg:col-span-7 bg-black border border-[#242424] rounded-2xl overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 bg-[#121212] border-b border-[#242424] flex items-center justify-between gap-3">
            <span className="text-xs font-mono text-[#FAFAFA]">
              .github/workflows/build-apk.yml
            </span>
            <button
              type="button"
              onClick={handleCopyWorkflow}
              className="px-3 py-1.5 rounded-md bg-black border border-[#323232] hover:border-[#FAFAFA]/40 text-xs text-[#FAFAFA] flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              {copiedWorkflow ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#19A7CE]" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy YAML</span>
                </>
              )}
            </button>
          </div>
          <pre className="p-5 text-[12px] leading-relaxed font-mono text-[#E4E4E7] overflow-auto oled-scrollbar flex-1">
            {workflowFile?.content}
          </pre>
        </div>
      </div>
    </div>
  );
}
