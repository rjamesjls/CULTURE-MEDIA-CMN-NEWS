import Polices from '@/components/antenne/polices';
import Appel from '@/components/antenne/appel';
import '@/components/antenne/antenne.css';
export const metadata = { title: 'Invitation AFOLUKU Radio', robots: { index: false, follow: false }, referrer: 'no-referrer' };
export default async function Page({ searchParams }) {
  const { code } = await searchParams;
  return <><Polices /><Appel code={typeof code === 'string' ? code : ''} /></>;
}
