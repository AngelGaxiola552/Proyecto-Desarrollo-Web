import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
<<<<<<< HEAD
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
=======
    // Todo lo que empiece con /api se reenvía al backend (Express en el puerto 3001).
    // Así el navegador cree que front y back son el mismo sitio y la cookie de sesión funciona.
    proxy: {
      '/api': 'http://localhost:3001',
>>>>>>> b09c09e21e26e69a25b0d3d142744a8f4e91eee3
    },
  },
});
