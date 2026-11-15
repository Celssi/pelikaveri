'use client';

import { Box, Button, Flex, Heading, Image } from '@chakra-ui/react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, signOut } = useAuth();
  return (
    <Box minH="100dvh" display="flex" flexDirection="column" bg="bg.canvas">
      <Flex
        as="header"
        position="sticky"
        top={0}
        zIndex={10}
        align="center"
        justify="space-between"
        gap={3}
        px={{ base: 4, md: 6 }}
        pt="max(0.65rem, env(safe-area-inset-top))"
        pb={3}
        borderBottomWidth="1px"
        borderColor="blackAlpha.100"
        bg="bg.panel"
      >
        <Flex asChild align="center" gap={2.5} minW={0}>
          <Link href="/">
            <Image
              src="/icons/icon-192x192.png"
              alt=""
              boxSize="32px"
              borderRadius="lg"
              flexShrink={0}
            />
            <Heading as="span" size="md">
              Pelikaveri
            </Heading>
          </Link>
        </Flex>
        {user && (
          <Button
            variant="ghost"
            size="sm"
            minH="44px"
            flexShrink={0}
            onClick={() => void signOut()}
          >
            Kirjaudu ulos
          </Button>
        )}
      </Flex>
      <Box as="main" flex="1" minH={0} display="flex" flexDirection="column">
        {children}
      </Box>
    </Box>
  );
}
