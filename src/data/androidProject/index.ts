import JSZip from 'jszip';
import type { ProjectFile } from '../../types/studio';
import { part1Files } from './part1BuildAndData';
import { part2Files } from './part2UiAndApp';

export const allProjectFiles: ProjectFile[] = [...part1Files, ...part2Files];

export function getProjectStats() {
  const totalFiles = allProjectFiles.length;
  const totalLines = allProjectFiles.reduce(
    (sum, file) => sum + file.content.split('\n').length,
    0
  );
  const kotlinFiles = allProjectFiles.filter((f) => f.language === 'kotlin').length;
  const part1Count = part1Files.length;
  const part2Count = part2Files.length;
  return { totalFiles, totalLines, kotlinFiles, part1Count, part2Count };
}

export async function downloadAndroidProjectZip(): Promise<void> {
  const zip = new JSZip();
  for (const file of allProjectFiles) {
    zip.file(file.path, file.content);
  }
  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'pcloud-direct-gallery-android.zip';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
