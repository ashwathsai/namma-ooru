import '@fontsource-variable/anek-latin/wdth.css';
import '@fontsource-variable/anek-tamil';
import '@fontsource-variable/anek-devanagari';
import './ui/style.css';
import { App } from './ui/app';
import { missing, setLang } from './i18n/index';
import { settings } from './services/save';
const fatal = (m: string) => { const d = document.createElement('div'); d.className = 'fatal'; d.innerHTML = '<h2>The game could not start</h2><p></p><button class="b g">Try again</button>'; d.querySelector('p')!.textContent = m; d.querySelector('button')!.onclick = () => location.reload(); document.body.append(d); };
const canvas = document.getElementById('world') as HTMLCanvasElement;
await Promise.race([document.fonts.load('700 40px "Anek Latin Variable"').then(() => document.fonts.load('700 40px "Anek Tamil Variable"', 'நம்ம')), new Promise(r => setTimeout(r, 2500))]);
const said = await setLang(settings().lang);
try {
  const app = new App(canvas); if (import.meta.env.DEV || location.hash === '#test' || location.search === '?test') Object.assign(window, { APP: app, WORDS: missing }); document.getElementById('load')?.remove(); if (!said) app.toast('The words in your language could not be loaded. The game is in English for now.', 'no');
  const sent = /^#s=([\w-]+)$/.exec(location.hash); if (sent) { app.fromLink(sent[1]!); history.replaceState(null, '', location.pathname + location.search); }
  const seat = /^#r=([A-Za-z0-9]{7})$/.exec(location.hash); if (seat) { history.replaceState(null, '', location.pathname + location.search); void app.findTable(seat[1]!); }
  const loop = () => { requestAnimationFrame(loop); if (!document.hidden) app.frame(); }; loop();
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); fatal('Your device stopped the 3D view. Your game is saved. Reload, and pick Low graphics in the menu if it happens again.'); });
} catch (e) { console.error(e); fatal('This browser could not open a 3D view. Try the latest Chrome, Safari, Edge or Firefox, with hardware acceleration turned on.'); }
