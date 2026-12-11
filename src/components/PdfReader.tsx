'use client';

import { Box, Flex, Spinner } from '@chakra-ui/react';
import { useRouter } from 'next/navigation';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { usePdfDocument } from '@/lib/usePdfDocument';
import { AppShell } from '@/components/AppShell';
import { PdfPage } from '@/components/PdfPage';
import { PdfToolbar } from '@/components/PdfToolbar';
import LoginPage from '@/components/LoginPage';
import { Alert } from '@/components/ui/alert';
import { askFromPage } from '@/lib/askFromPage';
import { saveAskDraft } from '@/lib/askDraft';

const GUTTER = 24;
const MAX_WIDTH = 900;

export default function PdfReader({
  gameId,
  pdfId,
  startPage,
}: {
  gameId: string;
  pdfId: string;
  startPage: number;
}) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const { doc, ratio = 1.414, error } = usePdfDocument(user, gameId, pdfId);
  const [name, setName] = useState('Sääntökirja');
  const [current, setCurrent] = useState(startPage);
  const [zoom, setZoom] = useState(1);
  const [boxWidth, setBoxWidth] = useState(0);
  const scroller = useRef<HTMLDivElement | null>(null);
  const [scrollRoot, setScrollRoot] = useState<HTMLDivElement | null>(null);
  const currentRef = useRef(startPage);
  // Page to bring back into view after the layout changes (open, zoom, resize).
  const anchor = useRef<number | null>(startPage);
  const total = doc?.numPages ?? 0;
  const pageWidth =
    boxWidth > 0
      ? Math.round(Math.min(boxWidth - GUTTER, MAX_WIDTH) * zoom)
      : 0;

  useEffect(() => {
    if (!user) return;
    let active = true;
    api<{ pdfs: { id: string; name: string }[] }>(`/api/games/${gameId}`)
      .then(data => {
        const pdf = data.pdfs.find(item => item.id === pdfId);
        if (active && pdf) setName(pdf.name);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [user, gameId, pdfId]);

  useEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setBoxWidth(element.clientWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, [doc]);

  const goTo = useCallback((page: number) => {
    const target = scroller.current?.querySelector<HTMLElement>(
      `[data-page="${page}"]`
    );
    if (!target || !scroller.current) return;
    scroller.current.scrollTop = target.offsetTop - 12;
    anchor.current = null;
    currentRef.current = page;
    setCurrent(page);
  }, []);

  // Open at the requested page, and keep the same page in view after a zoom.
  useLayoutEffect(() => {
    if (!doc || pageWidth <= 0) return;
    anchor.current ??= currentRef.current;
    goTo(Math.min(anchor.current, doc.numPages));
  }, [doc, pageWidth, goTo]);

  const trackPage = () => {
    const element = scroller.current;
    if (!element || anchor.current !== null) return;
    const line = element.scrollTop + element.clientHeight / 3;
    let page = 1;
    for (const node of element.querySelectorAll<HTMLElement>('[data-page]')) {
      if (node.offsetTop > line) break;
      page = Number(node.dataset.page);
    }
    if (page !== currentRef.current) {
      currentRef.current = page;
      setCurrent(page);
    }
  };

  /**
   * Hands the question to the game page, which owns the chat field, and shows
   * the game instead of the reader. The sentence is a draft only: the player
   * reads it, finishes it and sends it.
   */
  const askAboutPage = () => {
    const draft = askFromPage(name, currentRef.current);
    if (!draft) return;
    if (!saveAskDraft(draft)) return;
    // Replace, not push: the reader is a page of its own, and going back
    // should reach the game rather than the page just read.
    router.replace(`/games/${gameId}`);
  };

  if (loading) {
    return (
      <Flex minH="100dvh" align="center" justify="center">
        <Spinner color="accent.emphasis" />
      </Flex>
    );
  }
  if (!user) return <LoginPage />;

  return (
    <AppShell
      fill
      backHref={`/games/${gameId}`}
      backLabel="Takaisin peliin"
      title={name}
      subtitle={total > 0 ? `Sivu ${current} / ${total}` : undefined}
    >
      <Box
        ref={(node: HTMLDivElement | null) => {
          scroller.current = node;
          setScrollRoot(node);
        }}
        flex="1"
        minH={0}
        overflow="auto"
        bg="bg.wash"
        position="relative"
        onScroll={trackPage}
      >
        {error && (
          <Box p={4}>
            <Alert status="error" borderRadius="xl" title={error} />
          </Box>
        )}
        {!doc && !error && (
          <Flex justify="center" py={16}>
            <Spinner color="accent.emphasis" />
          </Flex>
        )}
        {doc && pageWidth > 0 && (
          <Flex
            direction="column"
            gap={3}
            py={3}
            px={`${GUTTER / 2}px`}
            w="max-content"
            minW="100%"
          >
            {Array.from({ length: total }, (_, index) => index + 1).map(
              page => (
                <PdfPage
                  key={page}
                  doc={doc}
                  number={page}
                  width={pageWidth}
                  ratio={ratio}
                  root={scrollRoot}
                />
              )
            )}
          </Flex>
        )}
      </Box>
      {doc && (
        <Box className="composer" flexShrink={0} px={3} pt={2}>
          <Box maxW="md" mx="auto">
            <PdfToolbar
              current={current}
              total={total}
              zoom={zoom}
              onPage={goTo}
              onZoom={value => {
                anchor.current = currentRef.current;
                setZoom(value);
              }}
              onAsk={askAboutPage}
            />
          </Box>
        </Box>
      )}
    </AppShell>
  );
}
