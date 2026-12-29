import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const configureProxy = (proxy) => {
  // Suppress benign connection errors (aborts, resets, and transient startup connection refusals)
  const originalEmit = proxy.emit;
  proxy.emit = function (event, ...args) {
    if (event === 'error') {
      const err = args[0];
      const res = args[2];
      if (
        err &&
        (err.code === 'ECONNRESET' ||
          err.code === 'ECONNABORTED' ||
          err.code === 'ECONNREFUSED' ||
          err.code === 'EPIPE' ||
          err.message?.includes('ECONNRESET') ||
          err.message?.includes('ECONNABORTED') ||
          err.message?.includes('ECONNREFUSED'))
      ) {
        if (res && typeof res.writeHead === 'function' && !res.headersSent && !res.writableEnded) {
          res.writeHead(503, { 'Content-Type': 'application/json' }).end(
            JSON.stringify({
              status: 503,
              message: 'Backend server is starting up or temporarily offline. Retrying...',
            })
          );
        }
        return false;
      }
    }
    return originalEmit.apply(this, [event, ...args]);
  };

  // Intercept client incoming socket errors during page reload / unmount
  proxy.on('proxyReqWs', (_proxyReq, _req, socket) => {
    const originalSocketEmit = socket.emit;
    socket.emit = function (event, ...args) {
      if (event === 'error') {
        const err = args[0];
        if (
          err &&
          (err.code === 'ECONNRESET' ||
            err.code === 'ECONNABORTED' ||
            err.code === 'ECONNREFUSED' ||
            err.code === 'EPIPE' ||
            err.message?.includes('ECONNRESET') ||
            err.message?.includes('ECONNABORTED') ||
            err.message?.includes('ECONNREFUSED'))
        ) {
          return false;
        }
      }
      return originalSocketEmit.apply(this, [event, ...args]);
    };
  });

  // Intercept upstream socket errors
  proxy.on('open', (proxySocket) => {
    const originalProxySocketEmit = proxySocket.emit;
    proxySocket.emit = function (event, ...args) {
      if (event === 'error') {
        const err = args[0];
        if (
          err &&
          (err.code === 'ECONNRESET' ||
            err.code === 'ECONNABORTED' ||
            err.code === 'ECONNREFUSED' ||
            err.code === 'EPIPE' ||
            err.message?.includes('ECONNRESET') ||
            err.message?.includes('ECONNABORTED') ||
            err.message?.includes('ECONNREFUSED'))
        ) {
          return false;
        }
      }
      return originalProxySocketEmit.apply(this, [event, ...args]);
    };
  });
};

// Keep the dev proxy aligned with the backend's default PORT in server/.env.
// Override with VITE_BACKEND_PORT or VITE_BACKEND_URL when using another port.
const backendPort = process.env.VITE_BACKEND_PORT || process.env.BACKEND_PORT || '5000';
const backendTarget = process.env.VITE_BACKEND_URL || `http://127.0.0.1:${backendPort}`;

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: backendTarget,
        changeOrigin: true,
        configure: configureProxy,
      },
      '/uploads': {
        target: backendTarget,
        changeOrigin: true,
        configure: configureProxy,
      },
      '/socket.io': {
        target: backendTarget,
        ws: true,
        changeOrigin: true,
        configure: configureProxy,
      },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/tests/setup.js',
    poolOptions: {
      threads: {
        singleThread: true,
      },
    },
  },
});
