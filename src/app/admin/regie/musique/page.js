import { reserver } from '@/lib/antenne/acces';
import Polices from '@/components/antenne/polices';
import Phonotheque from '@/components/antenne/phonotheque';
import '@/components/antenne/antenne.css';
export const metadata = { title: 'Musique, régie AFOLUKU Radio', robots: { index: false, follow: false } };
export default async function Page() {
  return (await reserver('/admin/regie/musique')) || <><Polices /><Phonotheque /></>;
}
