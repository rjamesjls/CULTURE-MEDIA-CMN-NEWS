import { redirect } from 'next/navigation';

export default function PublicationCenterRedirectPage() {
  redirect('/admin/articles?tab=diffusion');
}
