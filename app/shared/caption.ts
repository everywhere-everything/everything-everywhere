// A small caption at the bottom of the TV for push-to-talk: listening, thinking, and what was heard.
import { t } from './i18n.ts';
import type { Hearing } from './push-to-talk.ts';

const SHOW_HEARD_MS = 4000;

export function showHearing(): (state: Hearing, text?: string) => void {
  const caption = document.createElement('p');
  caption.setAttribute('role', 'status');
  Object.assign(caption.style, {
    position: 'absolute', left: '50%', bottom: '28px', transform: 'translateX(-50%)', margin: '0', padding: '10px 22px',
    background: 'rgba(247, 242, 231, 0.95)', color: '#1d1a24', border: '3px solid #1d1a24', borderRadius: '22px 18px 24px 16px',
    font: 'bold 26px "URW Gothic", "Century Gothic", "Avenir Next", sans-serif', maxWidth: '80vw', textAlign: 'center', pointerEvents: 'none',
  });
  caption.hidden = true;
  (document.querySelector('.stage') ?? document.body).append(caption);
  let hide: ReturnType<typeof setTimeout> | undefined;
  return (state, text) => {
    clearTimeout(hide);
    caption.hidden = false;
    if (state === 'listening') caption.textContent = t('hearing.listening');
    else if (state === 'thinking') caption.textContent = '🎤 …';
    else {
      caption.textContent = text ? t('hearing.heard', { text }) : t('hearing.nothing');
      hide = setTimeout(() => { caption.hidden = true; }, SHOW_HEARD_MS);
    }
  };
}
