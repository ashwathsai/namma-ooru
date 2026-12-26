import '@fontsource-variable/anek-latin/wdth.css';
import '@fontsource-variable/anek-tamil';
import './ui/style.css';
import { App } from './ui/app';
const fatal = (m: string) => { const d = document.createElement('div'); d.className = 'fatal'; d.innerHTML = '<h2>The game could not start</h2><p></p><button class="b g">Try again</button>'; d.querySelector('p')!.textContent = m; d.querySelector('button')!.onclick = () => location.reload(); document.body.append(d); };
const canvas = document.getElementById('world') as HTMLCanvasElement;
await Promise.race([document.fonts.load('700 40px "Anek Latin Variable"').then(() => document.fonts.load('700 40px "Anek Tamil Variable"', 'நம்ம')), new Promise(r => setTimeout(r, 2500))]);
try {
  const app = new App(canvas); if (import.meta.env.DEV || location.hash === '#test') (window as unknown as { APP: App }).APP = app; document.getElementById('load')?.remove();
  const loop = () => { requestAnimationFrame(loop); if (!document.hidden) app.frame(); }; loop();
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); fatal('Your device stopped the 3D view. Your game is saved. Reload, and pick Low graphics in the menu if it happens again.'); });
} catch (e) { console.error(e); fatal('This browser could not open a 3D view. Try the latest Chrome, Safari, Edge or Firefox, with hardware acceleration turned on.'); }
