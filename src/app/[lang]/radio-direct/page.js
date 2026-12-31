import Polices from '@/components/antenne/polices';
import Ecoute from '@/components/antenne/ecoute';
import '@/components/antenne/antenne.css';
// Adresse provisoire, le temps des essais : la page /radio actuelle n'est pas touchée.
export const metadata = { title: 'AFOLUKU Radio', robots: { index: false, follow: false } };
export default async function Page({ params }) {
  const { lang } = await params;
  return <><Polices /><Ecoute lang={lang} /></>;
}
