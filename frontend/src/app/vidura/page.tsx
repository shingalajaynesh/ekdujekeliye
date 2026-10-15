import { redirect } from 'next/navigation';

export default async function AdminViduraDirectPage({
  searchParams
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const resolved = await searchParams;
  const query = new URLSearchParams();
  if (resolved) {
    Object.entries(resolved).forEach(([key, val]) => {
      if (typeof val === 'string') query.set(key, val);
    });
  }
  const qs = query.toString();
  redirect(`/0703/vidura${qs ? `?${qs}` : ''}`);
}
