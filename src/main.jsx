import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import App from './App';
import Notificador from './components/Notificador';
import './index.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
        <Notificador />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);

// PWA: registra el service worker solo en produccion (Vercel), para que el cel ofrezca "Instalar app".
// En desarrollo no se registra para no interferir con la recarga de Vite.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
