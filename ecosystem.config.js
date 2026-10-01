module.exports = {
  apps: [
    {
      name: 'backend',
      script: './index.js',
      instances: 'max', // Scale API server across all available CPU cores
      exec_mode: 'cluster',
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'production',
        PORT: 5000,
      },
    },
    {
      name: 'media-server',
      script: './media.js',
      instances: 1, // Single instance for RTMP (1935) & HTTP media streaming (8000)
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'production',
      },
    },
  ],
};
