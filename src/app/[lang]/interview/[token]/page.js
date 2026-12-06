import { notFound } from 'next/navigation';
import { serviceClient } from '@/lib/interviews/admin';
import InterviewClient from './InterviewClient';

export const dynamic = 'force-dynamic';

async function getCampaign(token) {
  if (!token || token.length > 64) return null;
  const { data } = await serviceClient()
    .from('interview_campaigns')
    .select('id, title, description, outro, questions, token, is_active')
    .eq('token', token)
    .single();
  return data;
}

export async function generateMetadata({ params }) {
  const { token } = await params;
  const campaign = await getCampaign(token);
  return {
    title: campaign ? `${campaign.title} | Interview AFOLUKU TV` : 'Interview | AFOLUKU TV',
    description: campaign?.description?.slice(0, 160) || "Répondez à l'interview d'AFOLUKU TV par écrit, en vocal ou en envoyant vos documents.",
    robots: { index: false, follow: false },
    referrer: 'no-referrer',
  };
}

export default async function InterviewPage({ params }) {
  const { token } = await params;
  const campaign = await getCampaign(token);
  if (!campaign) notFound();

  if (!campaign.is_active) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#030304', color: '#fff', padding: 24, textAlign: 'center', fontFamily: 'Poppins, sans-serif' }}>
        <div>
          <div style={{ color: '#FCC817', fontWeight: 900, letterSpacing: 3, fontSize: 12 }}>AFOLUKU TV</div>
          <h1 style={{ fontFamily: 'Montserrat, sans-serif', fontWeight: 900 }}>{campaign.title}</h1>
          <p style={{ color: '#d1d5db' }}>Cette interview est fermée. Pour toute question, contactez la rédaction d’AFOLUKU TV.</p>
        </div>
      </div>
    );
  }

  const { is_active: _active, ...publicCampaign } = campaign;
  return <InterviewClient campaign={publicCampaign} />;
}
