import './styles/main.css';
import './styles/studio.css';
import { createApp } from './app/createApp';

const canvas = document.querySelector<HTMLCanvasElement>('canvas.webgl');

if (!canvas) {
  throw new Error('Missing canvas.webgl element');
}

createApp(canvas);
