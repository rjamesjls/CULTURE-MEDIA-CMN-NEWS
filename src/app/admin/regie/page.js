import { reserver } from '@/lib/antenne/acces';
import Polices from '@/components/antenne/polices';
import Regie from '@/components/antenne/regie';
import '@/components/antenne/antenne.css';
export const metadata = { title: 'Régie AFOLUKU Radio', robots: { index: false, follow: false } };
export default async function Page() {
  return (await reserver('/admin/regie')) || <div className="antenne"><Polices /><Regie /></div>;
}
