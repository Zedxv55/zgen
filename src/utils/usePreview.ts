import { resolveAudio } from '../services/voiceLibrary';
import { useCallback, useEffect, useRef, useState } from 'react';

/** เล่นเสียงตัวอย่างทีละเสียง กดเสียงใหม่แล้วเสียงเก่าหยุดเอง */
export function usePreview() {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [current, setCurrent] = useState<{ id: string; state: 'loading' | 'playing' } | null>(null);
  const [failedId, setFailedId] = useState('');

  const stop = useCallback(() => {
    audio.current?.pause();
    audio.current = null;
    setCurrent(null);
  }, []);

  useEffect(() => stop, [stop]);

  const toggle = useCallback(
    (id: string, url: string) => {
      const same = current?.id === id;
      stop();
      setFailedId('');
      if (same || !url) return;
      const el = new Audio();
      audio.current = el;
      setCurrent({ id, state: 'loading' });
      const mine = () => audio.current === el;
      el.onplaying = () => mine() && setCurrent({ id, state: 'playing' });
      el.onended = () => mine() && stop();
      el.onerror = () => {
        if (!mine()) return;
        stop();
        setFailedId(id);
      };
      resolveAudio(url)
        .then((src) => {
          if (!mine()) return;
          el.src = src;
          return el.play();
        })
        .catch((err) => err?.name !== 'AbortError' && el.onerror?.('error'));
    },
    [current, stop]
  );

  const stateOf = (id: string): 'idle' | 'loading' | 'playing' => (current?.id === id ? current.state : 'idle');
  return { toggle, stop, stateOf, failedId };
}
