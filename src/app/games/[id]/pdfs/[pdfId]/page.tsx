import PdfReader from '@/components/PdfReader';

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; pdfId: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { id, pdfId } = await params;
  const { page } = await searchParams;
  const start = Math.max(1, Number.parseInt(page ?? '1', 10) || 1);
  return <PdfReader gameId={id} pdfId={pdfId} startPage={start} />;
}
