import { mountApp } from './ui/app';
import './styles.css';

const root = document.querySelector('#app');
if (!(root instanceof HTMLElement)) {
  throw new Error('Root element #app not found');
}

mountApp(root);
