import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import zlib from 'zlib';
import {defineConfig, type Plugin} from 'vite';

function devGzipPlugin(): Plugin {
  return {
    name: 'dev-gzip-responses',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const accept = String(req.headers['accept-encoding'] || '');
        if (!accept.includes('gzip') || req.method === 'HEAD') {
          next();
          return;
        }
        const origWrite = res.write.bind(res);
        const origEnd = res.end.bind(res);
        let streamed = false;
        (res as any).write = (...args: any[]) => {
          streamed = true;
          return (origWrite as any).apply(res, args);
        };
        (res as any).end = (chunk?: any, encoding?: any, cb?: any) => {
          const encHeader = res.getHeader('content-encoding');
          const ctype = String(res.getHeader('content-type') || '');
          const isCompressible =
            /javascript|ecmascript|css|json|wasm|svg/i.test(ctype);
          if (
            !streamed &&
            !encHeader &&
            isCompressible &&
            chunk &&
            (typeof chunk === 'string' || Buffer.isBuffer(chunk)) &&
            res.statusCode === 200
          ) {
            const raw = Buffer.isBuffer(chunk)
              ? chunk
              : Buffer.from(chunk, typeof encoding === 'string' ? (encoding as BufferEncoding) : 'utf8');
            if (raw.length > 8192) {
              const gz = zlib.gzipSync(raw, {level: 4});
              res.setHeader('Content-Encoding', 'gzip');
              res.setHeader('Content-Length', String(gz.length));
              res.setHeader('Vary', 'Accept-Encoding');
              return origEnd(gz, typeof encoding === 'function' ? encoding : cb);
            }
          }
          return origEnd(chunk, encoding, cb);
        };
        next();
      });
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), devGzipPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (id.includes('three/examples/jsm/postprocessing')) {
                return 'three-postfx';
              }
              if (id.includes('three/examples/jsm/loaders')) {
                return 'three-loaders';
              }
              if (id.includes('three/examples/jsm')) {
                return 'three-addons';
              }
              if (id.includes('/three/') || id.includes('node_modules/three')) {
                return 'three-core';
              }
              if (id.includes('react-dom') || id.includes('/react/')) {
                return 'react-vendor';
              }
              if (id.includes('lucide-react') || id.includes('motion')) {
                return 'ui-vendor';
              }
            }
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
