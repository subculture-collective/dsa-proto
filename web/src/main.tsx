import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { readSuiteConfig } from './suite';
import './styles.css';

const { theme } = readSuiteConfig();
if (theme) document.documentElement.dataset.theme = theme;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
<App />
  </StrictMode>,
);
