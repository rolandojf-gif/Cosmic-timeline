import { startApp } from './ui/app';
import './styles/tokens.css';
import './styles/layout.css';
import './styles/hud.css';
import './styles/scrubber.css';
import './styles/sheet.css';

const root = document.querySelector<HTMLElement>('#app');
if (root) startApp(root);
