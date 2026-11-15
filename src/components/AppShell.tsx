'use client';

import {
  Box,
  Flex,
  Heading,
  IconButton,
  Image,
  Menu,
  Portal,
  Text,
} from '@chakra-ui/react';
import { ArrowLeft, EllipsisVertical, LogOut } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { useAuth } from '@/context/AuthContext';

export type ShellMenuItem = {
  value: string;
  label: string;
  icon?: ReactNode;
  disabled?: boolean;
  danger?: boolean;
  onSelect: () => void;
};

export function AppShell({
  children,
  title,
  subtitle,
  backHref,
  backLabel = 'Takaisin peleihin',
  actions,
  menuItems = [],
  fill = false,
}: {
  children: ReactNode;
  title?: string;
  subtitle?: ReactNode;
  backHref?: string;
  backLabel?: string;
  actions?: ReactNode;
  menuItems?: ShellMenuItem[];
  fill?: boolean;
}) {
  const { user, signOut } = useAuth();

  const select = (value: string) => {
    if (value === 'sign-out') {
      void signOut();
      return;
    }
    menuItems.find(item => item.value === value)?.onSelect();
  };

  return (
    <Box
      h={fill ? '100dvh' : undefined}
      minH="100dvh"
      overflow={fill ? 'hidden' : undefined}
      display="flex"
      flexDirection="column"
      bg="bg.canvas"
    >
      <Flex
        as="header"
        position="sticky"
        top={0}
        zIndex={10}
        flexShrink={0}
        align="center"
        gap={2}
        px={{ base: 2, md: 4 }}
        pt="max(0.5rem, env(safe-area-inset-top))"
        pb={2}
        minH="60px"
        borderBottomWidth="1px"
        borderColor="blackAlpha.100"
        bg="bg.panel"
      >
        {backHref ? (
          <IconButton
            asChild
            variant="ghost"
            size="lg"
            borderRadius="full"
            aria-label={backLabel}
            flexShrink={0}
          >
            <Link href={backHref}>
              <ArrowLeft />
            </Link>
          </IconButton>
        ) : (
          <Flex asChild align="center" gap={2.5} minW={0} px={2}>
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
        )}

        <Box flex="1" minW={0}>
          {title && (
            <>
              <Heading as="h1" size="md" lineClamp={1}>
                {title}
              </Heading>
              {subtitle && (
                <Text fontSize="xs" color="gray.600" lineClamp={1}>
                  {subtitle}
                </Text>
              )}
            </>
          )}
        </Box>

        {actions}

        {user && (
          <Menu.Root
            positioning={{ placement: 'bottom-end' }}
            onSelect={details => select(details.value)}
          >
            <Menu.Trigger asChild>
              <IconButton
                variant="ghost"
                size="lg"
                borderRadius="full"
                aria-label="Valikko"
                flexShrink={0}
              >
                <EllipsisVertical />
              </IconButton>
            </Menu.Trigger>
            <Portal>
              <Menu.Positioner>
                <Menu.Content minW="220px" borderRadius="xl" p={1.5}>
                  {user.email && (
                    <Text
                      px={2.5}
                      pt={1.5}
                      pb={2}
                      fontSize="xs"
                      color="gray.600"
                      lineClamp={1}
                    >
                      {user.email}
                    </Text>
                  )}
                  {menuItems.map(item => (
                    <Menu.Item
                      key={item.value}
                      value={item.value}
                      disabled={item.disabled}
                      color={item.danger ? 'red.700' : undefined}
                      minH="44px"
                      borderRadius="lg"
                    >
                      {item.icon}
                      {item.label}
                    </Menu.Item>
                  ))}
                  {menuItems.length > 0 && <Menu.Separator />}
                  <Menu.Item value="sign-out" minH="44px" borderRadius="lg">
                    <LogOut />
                    Kirjaudu ulos
                  </Menu.Item>
                </Menu.Content>
              </Menu.Positioner>
            </Portal>
          </Menu.Root>
        )}
      </Flex>
      <Box as="main" flex="1" minH={0} display="flex" flexDirection="column">
        {children}
      </Box>
    </Box>
  );
}
