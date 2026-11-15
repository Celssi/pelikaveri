'use client';

import { Box, Button, Flex, Heading, Image } from '@chakra-ui/react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, signOut } = useAuth();
  return (
    <Box minH="100dvh" bg="bg.canvas">
      <Flex
        as="header"
        align="center"
        justify="space-between"
        gap={3}
        px={{ base: 4, md: 6 }}
        py={3}
        borderBottomWidth="1px"
        borderColor="blackAlpha.100"
        bg="bg.panel"
      >
        <Flex asChild align="center" gap={3}>
          <Link href="/">
            <Image
              src="/icons/icon-192x192.png"
              alt=""
              boxSize="36px"
              borderRadius="lg"
            />
            <Heading as="span" size="md">
              Pelikaveri
            </Heading>
          </Link>
        </Flex>
        {user && (
          <Button variant="ghost" size="sm" onClick={() => void signOut()}>
            Kirjaudu ulos
          </Button>
        )}
      </Flex>
      <Box as="main">{children}</Box>
    </Box>
  );
}
