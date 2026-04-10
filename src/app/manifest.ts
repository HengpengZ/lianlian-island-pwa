import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: '恋恋岛',
    short_name: '恋恋岛',
    description: '把运动练成你们一起发光的恋爱小岛。',
    start_url: '/',
    display: 'standalone',
    background_color: '#fff8ea',
    theme_color: '#f48d7a',
    orientation: 'portrait',
    icons: [
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
      },
      {
        src: '/maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}

