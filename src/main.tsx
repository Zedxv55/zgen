import {createRoot} from 'react-dom/client';
import { SiteProvider } from './site/SiteContext';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(<SiteProvider>
      <App />
    </SiteProvider>);
