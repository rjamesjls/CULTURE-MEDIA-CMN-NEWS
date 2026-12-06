import { redirect } from 'next/navigation';

export default async function LegacyNewsletterRedirectPage({ params }) {
  const { id } = await params;
  redirect(`/admin/articles/${id}/newsletter`);
}
