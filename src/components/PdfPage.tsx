'use client';

import { Box, Spinner } from '@chakra-ui/react';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import { useEffect, useRef, useState } from 'react';

/**
 * One page of a rule book. The page is drawn only while it is near the
 * screen, and the canvas is released again when it scrolls far away.
 */
export function PdfPage({
  doc,
  number,
  width,
  ratio,
  root,
}: {
  doc: PDFDocumentProxy;
  number: number;
  width: number;
  ratio: number;
  root: HTMLElement | null;
}) {
  const holder = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [near, setNear] = useState(false);
  const [pageRatio, setPageRatio] = useState(ratio);
  const [drawnWidth, setDrawnWidth] = useState(0);

  useEffect(() => {
    const element = holder.current;
    if (!element || !root) return;
    const observer = new IntersectionObserver(
      entries => setNear(entries.some(entry => entry.isIntersecting)),
      { root, rootMargin: '300px 0px' }
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [root]);

  useEffect(() => {
    if (!near || width <= 0) return;
    let cancelled = false;
    let task: RenderTask | null = null;
    const target = canvas.current;
    void doc
      .getPage(number)
      .then(page => {
        if (cancelled || !target) return;
        const base = page.getViewport({ scale: 1 });
        setPageRatio(base.height / base.width);
        const density = Math.min(window.devicePixelRatio || 1, 2.5);
        const viewport = page.getViewport({
          scale: (width / base.width) * density,
        });
        target.width = Math.floor(viewport.width);
        target.height = Math.floor(viewport.height);
        task = page.render({ canvas: target, viewport });
        return task.promise.then(() => {
          if (!cancelled) setDrawnWidth(width);
        });
      })
      .catch((err: unknown) => {
        // A cancelled render rejects on purpose. Anything else is logged.
        if (
          err instanceof Error &&
          err.name === 'RenderingCancelledException'
        ) {
          return;
        }
        console.error(`Sivun ${number} piirto epäonnistui`, err);
      });
    return () => {
      cancelled = true;
      task?.cancel();
      if (target) {
        target.width = 0;
        target.height = 0;
      }
    };
  }, [doc, near, number, width]);

  return (
    <Box
      ref={holder}
      data-page={number}
      position="relative"
      w={`${width}px`}
      maxW="none"
      mx="auto"
      flexShrink={0}
      style={{ aspectRatio: `1 / ${pageRatio}` }}
      bg="white"
      borderRadius="sm"
      boxShadow="0 1px 3px rgba(0,0,0,0.12)"
      overflow="hidden"
    >
      {near && drawnWidth !== width && (
        <Spinner
          position="absolute"
          top="50%"
          left="50%"
          transform="translate(-50%, -50%)"
          color="accent.emphasis"
          aria-label={`Ladataan sivua ${number}`}
        />
      )}
      <canvas
        key={width}
        ref={canvas}
        aria-label={`Sivu ${number}`}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
        }}
      />
    </Box>
  );
}
