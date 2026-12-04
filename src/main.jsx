import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { GoogleOAuthProvider } from '@react-oauth/google';
import './index.css';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <GoogleOAuthProvider clientId="116468432473-rli6gcomg3jp72pf5m58t4srruihgqoi.apps.googleusercontent.com">
      <App />
    </GoogleOAuthProvider>
  </StrictMode>
);