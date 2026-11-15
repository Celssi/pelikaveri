'use client';

import {
  Box,
  Button,
  Container,
  Heading,
  Image,
  Text,
  VStack,
} from '@chakra-ui/react';
import { useState } from 'react';
import { FcGoogle } from 'react-icons/fc';
import { useAuth } from '@/context/AuthContext';
import { Alert } from '@/components/ui/alert';

export default function LoginPage() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { signInWithGoogle } = useAuth();

  const handleGoogleSignIn = async () => {
    setIsLoading(true);
    setError(null);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Kirjautuminen epäonnistui. Yritä uudelleen.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Box
      as="main"
      minH="100dvh"
      bg="bg.canvas"
      display="flex"
      alignItems="center"
      justifyContent="center"
      px={4}
      pt="max(1.5rem, env(safe-area-inset-top))"
      pb="max(1.5rem, env(safe-area-inset-bottom))"
    >
      <Container maxW="sm">
        <VStack
          gap={6}
          bg="bg.panel"
          borderRadius="3xl"
          px={{ base: 6, md: 8 }}
          py={{ base: 10, md: 12 }}
          shadow="sm"
          borderWidth="1px"
          borderColor="blackAlpha.50"
        >
          <Image
            src="/icons/icon-192x192.png"
            alt=""
            boxSize="72px"
            borderRadius="2xl"
          />
          <Box textAlign="center">
            <Heading as="h1" size="2xl" mb={2}>
              Pelikaveri
            </Heading>
            <Text color="gray.600">Lautapelien säännöt kysyttävissä</Text>
          </Box>
          {error && <Alert status="error" title={error} borderRadius="xl" />}
          <Button
            w="full"
            size="lg"
            minH="48px"
            onClick={handleGoogleSignIn}
            loading={isLoading}
            loadingText="Kirjaudutaan sisään..."
            variant="outline"
            borderRadius="full"
            borderWidth={1}
            _hover={{ bg: 'gray.50' }}
          >
            <FcGoogle />
            Kirjaudu Google-tilillä
          </Button>
          <Text fontSize="sm" color="gray.600" textAlign="center">
            Kirjautuminen on rajattu valtuutetuille käyttäjille.
          </Text>
        </VStack>
      </Container>
    </Box>
  );
}
