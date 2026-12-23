export type StudioTab = 'simulator' | 'explorer' | 'architecture' | 'ci';

export type FileCategory = 'build' | 'resources' | 'data' | 'ui';

export type ProjectPart = 1 | 2;

export interface ProjectFile {
  path: string;
  language: 'kotlin' | 'xml' | 'yaml' | 'properties' | 'proguard' | 'markdown';
  category: FileCategory;
  part: ProjectPart;
  summary: string;
  content: string;
}

export type PCloudRegion = 'us' | 'eu';

export type AuthMode = 'token' | 'credentials';

export type SimulatorScreen = 'login' | 'folders' | 'grid' | 'viewer';

export type MediaFilter = 'all' | 'image' | 'video';

export interface SimulatorFolder {
  folderId: number;
  parentFolderId: number;
  name: string;
  path: string;
  modified: string;
}

export interface SimulatorMediaItem {
  fileId: number;
  parentFolderId: number;
  name: string;
  contentType: string;
  isVideo: boolean;
  durationSeconds?: number;
  hash: string;
  sizeBytes: number;
  modified: string;
  width: number;
  height: number;
  assetUrl: string;
  urlVersion: number;
  isCached: boolean;
  fullResLoaded: boolean;
}

export interface DiffLogEntry {
  diffId: number;
  event: 'createfile' | 'modifyfile' | 'deletefile' | 'createfolder';
  target: string;
  timestamp: string;
}
