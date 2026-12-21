import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import type { IncomingMessage, ServerResponse } from 'http';
import { defineConfig, type Plugin } from 'vite';
import { scanGamesDirectory } from './src/lib/scanner';
import { isCoiRequestActive } from './src/lib/coiHelpers';

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.swf': 'application/x-shockwave-flash',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.wasm': 'application/wasm',
  '.gba': 'application/octet-stream',
  '.gb': 'application/octet-stream',
  '.gbc': 'application/octet-stream',
  '.sfc': 'application/octet-stream',
  '.smc': 'application/octet-stream',
  '.nes': 'application/octet-stream',
  '.n64': 'application/octet-stream',
  '.z64': 'application/octet-stream',
  '.v64': 'application/octet-stream',
  '.nds': 'application/octet-stream',
  '.md': 'application/octet-stream',
  '.gen': 'application/octet-stream',
  '.smd': 'application/octet-stream',
  '.sms': 'application/octet-stream',
  '.gg': 'application/octet-stream',
  '.iso': 'application/octet-stream',
  '.bin': 'application/octet-stream',
  '.cue': 'application/octet-stream',
  '.chd': 'application/octet-stream',
  '.pbp': 'application/octet-stream',
  '.img': 'application/octet-stream',
  '.cso': 'application/octet-stream',
  '.pce': 'application/octet-stream',
  '.a26': 'application/octet-stream',
  '.zip': 'application/zip',
};

function serveStaticFolder(
  req: IncomingMessage,
  res: ServerResponse,
  rootDir: string
): boolean {
  const rawUrl = (req.url || '/').split('?')[0];
  const folders = ['jogos', 'covers', 'backgrounds'];

  for (const folder of folders) {
    const prefix = `/${folder}/`;
    if (rawUrl.startsWith(prefix)) {
      const relRaw = rawUrl.slice(prefix.length);
      let decoded = '';
      try {
        decoded = decodeURIComponent(relRaw);
      } catch {
        res.statusCode = 400;
        res.end('Bad Request');
        return true;
      }

      const folderRoot = path.resolve(rootDir, folder);
      const targetPath = path.resolve(folderRoot, decoded);

      if (targetPath !== folderRoot && !targetPath.startsWith(folderRoot + path.sep)) {
        res.statusCode = 403;
        res.end('Forbidden');
        return true;
      }

      let finalPath = targetPath;
      if (fs.existsSync(finalPath) && fs.statSync(finalPath).isDirectory()) {
        const indexHtml = path.join(finalPath, 'index.html');
        const indexHtm = path.join(finalPath, 'index.htm');
        finalPath = fs.existsSync(indexHtml) ? indexHtml : indexHtm;
      }

      if (!fs.existsSync(finalPath) || !fs.statSync(finalPath).isFile()) {
        res.statusCode = 404;
        res.end('Not Found');
        return true;
      }

      try {
        const realRoot = fs.realpathSync(folderRoot);
        const realFile = fs.realpathSync(finalPath);
        if (realFile !== realRoot && !realFile.startsWith(realRoot + path.sep)) {
          res.statusCode = 403;
          res.end('Forbidden');
          return true;
        }
        finalPath = realFile;
      } catch {
        res.statusCode = 403;
        res.end('Forbidden');
        return true;
      }

      const ext = path.extname(finalPath).toLowerCase();
      const stat = fs.statSync(finalPath);
      res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
      res.setHeader('Content-Length', String(stat.size));
      res.setHeader('Cache-Control', 'no-cache');
      fs.createReadStream(finalPath).pipe(res);
      return true;
    }
  }

  return false;
}

function psFoldersPlugin(): Plugin {
  const rootDir = __dirname;
  const folders = ['jogos', 'covers', 'backgrounds'];

  const ensureFolders = () => {
    for (const folder of folders) {
      const dir = path.join(rootDir, folder);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
    }
  };

  return {
    name: 'ps-folders-plugin',
    buildStart() {
      ensureFolders();
    },
    configureServer(server) {
      ensureFolders();
      server.middlewares.use((req, res, next) => {
        if (isCoiRequestActive(req.url, req.headers.referer)) {
          res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
          res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
        }
        const urlPath = (req.url || '/').split('?')[0];
        if (urlPath === '/api/games' || urlPath === '/games-manifest.json') {
          const games = scanGamesDirectory(rootDir);
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.end(JSON.stringify({ games }));
          return;
        }
        if (serveStaticFolder(req, res, rootDir)) {
          return;
        }
        next();
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        if (isCoiRequestActive(req.url, req.headers.referer)) {
          res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
          res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
        }
        const urlPath = (req.url || '/').split('?')[0];
        if (urlPath === '/api/games' || urlPath === '/games-manifest.json') {
          const games = scanGamesDirectory(rootDir);
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.end(JSON.stringify({ games }));
          return;
        }
        if (serveStaticFolder(req, res, rootDir)) {
          return;
        }
        next();
      });
    },
    closeBundle(error?: Error): void {
      if (error) return;
      ensureFolders();
      const distDir = path.resolve(rootDir, 'dist');
      if (!fs.existsSync(distDir)) return;

      const indexPath = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        fs.copyFileSync(indexPath, path.resolve(distDir, '404.html'));
      }

      for (const folder of folders) {
        const srcFolder = path.resolve(rootDir, folder);
        const destFolder = path.resolve(distDir, folder);
        if (fs.existsSync(srcFolder)) {
          fs.cpSync(srcFolder, destFolder, { recursive: true, force: true });
        }
      }

      const games = scanGamesDirectory(rootDir);
      fs.writeFileSync(
        path.resolve(distDir, 'games-manifest.json'),
        JSON.stringify({ games }, null, 2),
        'utf-8'
      );
      fs.writeFileSync(path.resolve(distDir, '.nojekyll'), '', 'utf-8');
    },
  };
}

export default defineConfig(() => {
  const rawBase = process.env.VITE_BASE_PATH?.trim();
  const base = rawBase ? (rawBase.endsWith('/') ? rawBase : `${rawBase}/`) : './';
  return {
    base,
    plugins: [
      react(),
      tailwindcss(),
      psFoldersPlugin(),
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
