import GamePage from '@/components/GamePage';

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <GamePage id={id} />;
}
