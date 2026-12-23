'use client';

import {
  Box,
  Button,
  Flex,
  Heading,
  IconButton,
  Image,
  Menu,
  Portal,
  Text,
} from '@chakra-ui/react';
import {
  ArrowLeft,
  Check,
  Download,
  EllipsisVertical,
  LogOut,
  Monitor,
  Moon,
  Sun,
} from 'lucide-react';
import { useTheme } from 'next-themes';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { useAuth } from '@/context/AuthContext';
import { usePWA } from '@/lib/usePWA';

export type ShellMenuItem = {
  value: string;
  label: string;
  icon?: ReactNode;
  disabled?: boolean;
  danger?: boolean;
  onSelect: () => void;
};

const THEMES = [
  { value: 'system', label: 'Laitteen mukaan', icon: <Monitor /> },
  { value: 'light', label: 'Vaalea', icon: <Sun /> },
  { value: 'dark', label: 'Tumma', icon: <Moon /> },
];

function ThemeChoice() {
  const { theme, setTheme } = useTheme();
  return (
    <Menu.RadioItemGroup
      value={theme ?? 'system'}
      onValueChange={details => setTheme(details.value)}
    >
      <Menu.ItemGroupLabel px={2.5} pt={1.5} fontSize="xs" color="fg.muted">
        Teema
      </Menu.ItemGroupLabel>
      {THEMES.map(item => (
        <Menu.RadioItem
          key={item.value}
          value={item.value}
          minH="44px"
          borderRadius="lg"
        >
          {item.icon}
          <Menu.ItemText>{item.label}</Menu.ItemText>
          <Menu.ItemIndicator ms="auto">
            <Check />
          </Menu.ItemIndicator>
        </Menu.RadioItem>
      ))}
    </Menu.RadioItemGroup>
  );
}

export function AppShell({
  children,
  title,
  subtitle,
  backHref,
  backLabel = 'Takaisin peleihin',
  icon,
  actions,
  menuItems = [],
  fill = false,
}: {
  children: ReactNode;
  title?: string;
  subtitle?: ReactNode;
  backHref?: string;
  backLabel?: string;
  /** Shown before the title, such as the game's icon. */
  icon?: ReactNode;
  actions?: ReactNode;
  menuItems?: ShellMenuItem[];
  fill?: boolean;
}) {
  const { user, signOut } = useAuth();
  const { isInstallable, installPWA } = usePWA();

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
        borderColor="line"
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

        {title && icon}
        <Box flex="1" minW={0}>
          {title && (
            <>
              <Heading as="h1" size="md" lineClamp={1}>
                {title}
              </Heading>
              {subtitle && (
                <Text fontSize="xs" color="fg.muted" lineClamp={1}>
                  {subtitle}
                </Text>
              )}
            </>
          )}
        </Box>

        {actions}

        {isInstallable && (
          <Button
            size="sm"
            variant="outline"
            minH="40px"
            px={3}
            borderRadius="full"
            bg="bg.panel"
            borderColor="line.strong"
            flexShrink={0}
            onClick={() => void installPWA()}
          >
            <Download />
            Asenna
          </Button>
        )}

        {user && (
          <Menu.Root
            lazyMount
            unmountOnExit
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
                      color="fg.muted"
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
                      color={item.danger ? 'fg.error' : undefined}
                      minH="44px"
                      borderRadius="lg"
                    >
                      {item.icon}
                      {item.label}
                    </Menu.Item>
                  ))}
                  {menuItems.length > 0 && <Menu.Separator />}
                  <ThemeChoice />
                  <Menu.Separator />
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
