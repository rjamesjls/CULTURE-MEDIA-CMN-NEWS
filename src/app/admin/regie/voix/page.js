import { reserver } from '@/lib/antenne/acces';
import Polices from '@/components/antenne/polices';
import Voix from '@/components/antenne/voix';
import '@/components/antenne/antenne.css';
import '@/components/antenne/voix.css';
export const metadata = { title: 'Voix off, AFOLUKU Radio', robots: { index: false, follow: false } };
export default async function Page() {
  return (await reserver('/admin/regie/voix')) || <><Polices /><Voix /></>;
}
