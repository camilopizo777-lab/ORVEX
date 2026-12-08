import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
// Hojas de estilo modulares, en el mismo orden de cascada que el CSS original.
import './styles/tokens.css';
import './styles/layout.css';
import './styles/storefront.css';
import './styles/admin.css';
import './styles/customizer.css';
import './styles/modals.css';
import './styles/mobile-b2c.css';
import './styles/allied-stores.css';
import './styles/b2c-account.css';
import './styles/cart-checkout.css';
import './styles/admin-polish.css';
import './styles/commissioner-panel.css';
import './styles/notification-center.css';
import './styles/catalog-polish.css';
import './styles/payment-logos.css';
import './styles/legal.css';
import { StoreProvider } from './store/StoreContext';
import { BrandingProvider } from './store/BrandingContext';
import { ConfirmDialogProvider } from './components/common/ConfirmDialog';

// PWA: service worker solo en producción (no interfiere con el dev server).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        void navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
}

// Registro del Service Worker para soporte PWA
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker
            .register('/sw.js')
            .then((registration) => {
                console.log('[PWA] Service Worker registrado exitosamente con scope:', registration.scope);
            })
            .catch((error) => {
                console.error('[PWA] Error al registrar Service Worker:', error);
            });
    });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
        <BrandingProvider>
            <StoreProvider>
                <ConfirmDialogProvider>
                    <App />
                </ConfirmDialogProvider>
            </StoreProvider>
        </BrandingProvider>
    </React.StrictMode>
);