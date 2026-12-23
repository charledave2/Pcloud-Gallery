import { useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2, Search } from 'lucide-react';
import type { FileCategory, ProjectFile } from '../types/studio';
import { allProjectFiles, getProjectStats } from '../data/androidProject';

interface SourceExplorerProps {
  onDownloadZip: () => void;
  onCopySuccess: (label: string) => void;
}

type CategoryFilter = 'all' | FileCategory;
type PartFilter = 'all' | 1 | 2;

const CATEGORY_LABELS: Record<CategoryFilter, string> = {
  all: 'All',
  build: 'Build & CI',
  resources: 'Manifest & XML',
  data: 'API & Room',
  ui: 'Compose UI',
};

export function SourceExplorer({ onDownloadZip, onCopySuccess }: SourceExplorerProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [part, setPart] = useState<PartFilter>('all');
  const [selectedPath, setSelectedPath] = useState<string>(allProjectFiles[0].path);
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  const stats = useMemo(() => getProjectStats(), []);

  const filteredFiles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allProjectFiles.filter((file) => {
      if (category !== 'all' && file.category !== category) return false;
      if (part !== 'all' && file.part !== part) return false;
      if (!q) return true;
      return (
        file.path.toLowerCase().includes(q) ||
        file.summary.toLowerCase().includes(q) ||
        file.content.toLowerCase().includes(q)
      );
    });
  }, [search, category, part]);

  const activeFile: ProjectFile | undefined =
    filteredFiles.find((f) => f.path === selectedPath) ?? filteredFiles[0];

  const handleCopyFile = async (file: ProjectFile) => {
    try {
      await navigator.clipboard.writeText(file.content);
      setCopiedPath(file.path);
      onCopySuccess(file.path);
      setTimeout(() => setCopiedPath((prev) => (prev === file.path ? null : prev)), 1600);
    } catch {
      onCopySuccess('Unable to access clipboard');
    }
  };

  const lines = activeFile ? activeFile.content.replace(/\n$/, '').split('\n') : [];

  return (
    <div className="space-y-6">
      {/* Header Summary */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[#242424]">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#FAFAFA]">
            Complete Android Source Explorer
          </h1>
          <p className="mt-1.5 text-sm text-[#9A9AA0] tabular-nums">
            {stats.totalFiles} complete files · {stats.kotlinFiles} Kotlin sources ·{' '}
            {stats.totalLines.toLocaleString()} lines · Zero placeholders or TODOs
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

      {/* Filters Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#121212] border border-[#242424]">
            {(['all', 'build', 'resources', 'data', 'ui'] as CategoryFilter[]).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                  category === c
                    ? 'bg-[#FAFAFA] text-black'
                    : 'text-[#9A9AA0] hover:text-[#FAFAFA]'
                }`}
              >
                {CATEGORY_LABELS[c]}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#121212] border border-[#242424]">
            <button
              type="button"
              onClick={() => setPart('all')}
              className={`px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                part === 'all' ? 'bg-[#FAFAFA] text-black' : 'text-[#9A9AA0] hover:text-[#FAFAFA]'
              }`}
            >
              All Parts
            </button>
            <button
              type="button"
              onClick={() => setPart(1)}
              className={`px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                part === 1 ? 'bg-[#FAFAFA] text-black' : 'text-[#9A9AA0] hover:text-[#FAFAFA]'
              }`}
            >
              Part 1 ({stats.part1Count})
            </button>
            <button
              type="button"
              onClick={() => setPart(2)}
              className={`px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                part === 2 ? 'bg-[#FAFAFA] text-black' : 'text-[#9A9AA0] hover:text-[#FAFAFA]'
              }`}
            >
              Part 2 ({stats.part2Count})
            </button>
          </div>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-[#6E6E75] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter path or symbol…"
            className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#121212] border border-[#242424] focus:border-[#19A7CE] focus:outline-none text-xs text-[#FAFAFA] placeholder:text-[#6E6E75]"
          />
        </div>
      </div>

      {/* Split Explorer Pane */}
      <div className="grid grid-cols-1 lg:grid-cols-12 border border-[#242424] rounded-2xl overflow-hidden bg-[#0A0A0A]">
        {/* File List Sidebar */}
        <aside className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-[#242424] bg-[#0D0D0D] max-h-[300px] lg:max-h-[680px] overflow-y-auto oled-scrollbar">
          {filteredFiles.length === 0 ? (
            <div className="p-6 text-xs text-[#9A9AA0]">
              No files match your filter. Clear the search query to view all files.
            </div>
          ) : (
            <div className="divide-y divide-[#181818]">
              {filteredFiles.map((file) => {
                const isSelected = activeFile?.path === file.path;
                const shortName = file.path.split('/').pop() ?? file.path;
                const dir = file.path.includes('/')
                  ? file.path.slice(0, file.path.lastIndexOf('/'))
                  : 'root';
                return (
                  <button
                    key={file.path}
                    type="button"
                    onClick={() => setSelectedPath(file.path)}
                    className={`w-full text-left px-4 py-3 transition-colors flex items-start gap-3 ${
                      isSelected
                        ? 'bg-[#181818] text-[#FAFAFA]'
                        : 'text-[#9A9AA0] hover:bg-[#121212] hover:text-[#FAFAFA]'
                    }`}
                  >
                    <FileCode2
                      className={`w-4 h-4 mt-0.5 shrink-0 ${
                        isSelected ? 'text-[#19A7CE]' : 'text-[#6E6E75]'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-mono font-medium truncate">
                        {shortName}
                      </div>
                      <div className="text-[11px] font-mono text-[#6E6E75] truncate mt-0.5">
                        {dir}
                      </div>
                    </div>
                    <span className="text-[10px] font-mono text-[#6E6E75] shrink-0">
                      P{file.part}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {/* Code Viewer */}
        <section className="lg:col-span-8 flex flex-col bg-black min-h-[420px] max-h-[680px]">
          {activeFile ? (
            <>
              <div className="px-4 py-3 bg-[#121212] border-b border-[#242424] flex flex-wrap items-center justify-between gap-3 shrink-0">
                <div className="min-w-0">
                  <div className="text-xs font-mono text-[#FAFAFA] truncate">
                    {activeFile.path}
                  </div>
                  <div className="text-[11px] text-[#9A9AA0] mt-0.5 truncate">
                    {activeFile.summary}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyFile(activeFile)}
                  className="px-3 py-1.5 rounded-md bg-black border border-[#323232] hover:border-[#FAFAFA]/40 text-xs text-[#FAFAFA] flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                >
                  {copiedPath === activeFile.path ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#19A7CE]" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy File</span>
                    </>
                  )}
                </button>
              </div>

              <div className="flex-1 overflow-auto oled-scrollbar p-4">
                <table className="w-full border-collapse text-[12px] leading-[1.65] font-mono">
                  <tbody>
                    {lines.map((line, idx) => (
                      <tr key={idx} className="hover:bg-[#111111]">
                        <td className="select-none pr-4 text-right text-[#4E4E56] tabular-nums align-top w-10">
                          {idx + 1}
                        </td>
                        <td className="whitespace-pre text-[#E4E4E7] align-top">
                          {line || ' '}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center p-8 text-sm text-[#9A9AA0]">
              Select a file to inspect its full source code.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
