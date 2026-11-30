
import React, { useEffect, useRef, useState } from 'react';

export default function LoadingScreen({ assets = {}, children, onReady }) {
  const [loaded, setLoaded] = useState(false);
  const assetsRef = useRef(assets);
  const onReadyRef = useRef(onReady);

  assetsRef.current = assets;
  onReadyRef.current = onReady;

  useEffect(() => {
    let cancelled = false;

    async function preload() {
      const start = Date.now();

      const images = Object.values(assetsRef.current)
        .map(asset => typeof asset === 'string' ? asset : asset?.src)
        .filter(src => typeof src === 'string');

      const imageTasks = images.map(src => new Promise(resolve => {
        const img = new Image();

        img.onload = async () => {
          try {
            await img.decode();
          } catch {}
          resolve();
        };

        img.onerror = resolve;
        img.src = src;

        // Never wait forever for a broken image
        setTimeout(resolve, 8000);
      }));

      await Promise.all([
        ...imageTasks,
        document.fonts.ready,
        document.fonts.load('16px "Flap Jacks"'),
        document.fonts.load('16px "CC Wild Words"'),
        document.fonts.load('16px "Persona 5 Menu"'),
      ]);

      // Minimum 2 seconds
      await new Promise(resolve =>
        setTimeout(resolve, Math.max(0, 1500 - (Date.now() - start)))
      );

      await new Promise(resolve =>
        requestAnimationFrame(() =>
          requestAnimationFrame(resolve)
        )
      );

      if (!cancelled) {
        setLoaded(true);
        onReadyRef.current?.();
      }
    }

    preload().catch(error => {
      console.error('Loading error:', error);
      if (!cancelled) {
        setLoaded(true);
        onReadyRef.current?.();
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <>
      {!loaded && (
        <div style={{
          position: 'fixed',
          inset: 0,
          zIndex: 99999,
          background: '#090909',
          color: 'white',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: '"Persona 5 Menu", sans-serif',
          fontSize: 32,
        }}>
          LOADING...
        </div>
      )}

      <div style={{
        visibility: loaded ? 'visible' : 'hidden',
        position: loaded ? 'relative' : 'fixed',
        inset: loaded ? undefined : 0,
        pointerEvents: loaded ? 'auto' : 'none',
      }}>
        {children}
      </div>
    </>
  );
}
