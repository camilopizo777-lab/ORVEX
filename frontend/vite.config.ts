import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
    plugins: [react()],
    build: {
        // El motor 3D se carga bajo demanda (lazy): no bloquea la carga inicial.
        // Se separa en su propio chunk para que el índice se mantenga ligero.
        chunkSizeWarningLimit: 900,
        rollupOptions: {
            output: {
                manualChunks(id) {
                    if (id.includes('node_modules/three') || id.includes('node_modules/@react-three')) return 'three-engine';
                    if (id.includes('node_modules/gsap')) return 'gsap';
                    if (id.includes('node_modules/motion')) return 'motion';
                    if (id.includes('node_modules/lucide-react')) return 'icons';
                    if (id.includes('node_modules/react') || id.includes('node_modules/scheduler')) return 'react';
                }
            }
        }
    },
    server: {
        port: 3000,
        host: true,
        proxy: {
            '/api': 'http://localhost:8080',
            '/storage': 'http://localhost:8080',
        }
    }
});