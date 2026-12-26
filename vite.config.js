import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import requireAwsExports from './requireAwsExports';

export default defineConfig({
  plugins: [react(), requireAwsExports('src/aws-exports.js')],
  server: { port: 3000 },
  // Amplify's project config expects the build in this folder.
  build: { outDir: 'build' },
  test: {
    environment: 'jsdom',
    setupFiles: './src/setupTests.js',
  },
});
