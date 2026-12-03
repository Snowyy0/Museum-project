import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource/press-start-2p/latin-400.css';
import './styles/tokens.css';
import './styles/app.css';
import App from './App';
import { interceptLinks } from './router';

interceptLinks(document.body);

ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
        <App />
    </React.StrictMode>
);
