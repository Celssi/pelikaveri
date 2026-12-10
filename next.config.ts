import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'standalone',
  async rewrites() {
    return {
      beforeFiles: [{ source: '/sw.js', destination: '/api/pwa-sw' }],
    };
  },
  turbopack: {
    root: process.cwd(),
  },
  serverExternalPackages: [
    'firebase-admin',
    '@google-cloud/storage',
    'unpdf',
    '@napi-rs/canvas',
  ],
  async headers() {
    return [
      {
        source: '/sw.js',
        headers: [
          {
            key: 'Cache-Control',
            value: 'no-cache, no-store, must-revalidate',
          },
          { key: 'Service-Worker-Allowed', value: '/' },
        ],
      },
      {
        source: '/offline.html',
        headers: [{ key: 'Cache-Control', value: 'no-cache' }],
      },
    ];
  },
};

export default nextConfig;
