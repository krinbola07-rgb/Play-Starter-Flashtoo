import fs from 'fs';
import path from 'path';
import type { GameEntry } from '../types/ps';
import {
  matchGameAssets,
  type GameFolderEntry,
  type GameMetadataOverride,
} from './gameMatcher';

function safeReadDir(dirPath: string): fs.Dirent[] {
  if (!fs.existsSync(dirPath)) return [];
  try {
    return fs.readdirSync(dirPath, { withFileTypes: true });
  } catch {
    return [];
  }
}

function readMetadataOverrides(jogosDir: string): Record<string, GameMetadataOverride> {
  const metaPath = path.join(jogosDir, 'jogos.json');
  if (!fs.existsSync(metaPath)) return {};
  try {
    const raw = fs.readFileSync(metaPath, 'utf-8');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return parsed as Record<string, GameMetadataOverride>;
    }
  } catch {
    // ignore malformed optional metadata
  }
  return {};
}

export function scanGamesDirectory(rootDir: string): GameEntry[] {
  const jogosDir = path.join(rootDir, 'jogos');
  const coversDir = path.join(rootDir, 'covers');
  const backgroundsDir = path.join(rootDir, 'backgrounds');

  const gameDirents = safeReadDir(jogosDir);
  const gameEntries: GameFolderEntry[] = gameDirents.map((d) => {
    if (d.isDirectory()) {
      const subDir = path.join(jogosDir, d.name);
      const hasIndex =
        fs.existsSync(path.join(subDir, 'index.html')) ||
        fs.existsSync(path.join(subDir, 'index.htm'));
      if (hasIndex) {
        return { name: d.name, isDirectory: true, hasIndexHtml: true };
      }
      const children = safeReadDir(subDir)
        .filter((child) => child.isFile())
        .map((child) => child.name);
      return { name: d.name, isDirectory: true, hasIndexHtml: false, children };
    }
    return { name: d.name, isDirectory: false };
  });

  const coverFiles = safeReadDir(coversDir)
    .filter((d) => d.isFile())
    .map((d) => d.name);

  const backgroundFiles = safeReadDir(backgroundsDir)
    .filter((d) => d.isFile())
    .map((d) => d.name);

  const overrides = readMetadataOverrides(jogosDir);

  return matchGameAssets(gameEntries, coverFiles, backgroundFiles, overrides);
}
