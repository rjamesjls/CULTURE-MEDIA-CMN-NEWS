import { createClient } from '@/utils/supabase/server';
import MontagesClient from './MontagesClient';

export const metadata = { title: 'Montages vidéo | Admin AFOLUKU' };
export const revalidate = 0;

export default async function MontagesPage() {
  const supabase = await createClient();
  const { data: montages, error } = await supabase
    .from('montages')
    .select('*')
    .order('date_actu', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false })
    .limit(60);

  if (error) return <div style={{ padding: 30, color: '#e30613' }}>Erreur : {error.message}</div>;
  return <MontagesClient montages={montages || []} />;
}
