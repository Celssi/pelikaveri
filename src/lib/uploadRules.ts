import { api } from '@/lib/api';
import { startReading } from '@/lib/readingClient';

export async function uploadRulePdfs(gameId: string, files: File[]) {
  await Promise.all(
    files.map(async file => {
      const created = await api<{ uploadUrl: string }>(
        `/api/games/${gameId}/pdfs`,
        {
          method: 'POST',
          body: JSON.stringify({ name: file.name }),
        }
      );
      const uploaded = await fetch(created.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/pdf' },
        body: file,
      });
      if (!uploaded.ok) throw new Error(`${file.name}: lähetys epäonnistui`);
    })
  );
  await startReading(gameId, 'new');
}
