import { notFound } from 'next/navigation';
import { serviceClient } from '@/lib/interviews/admin';
import InterviewBuilder from '../../InterviewBuilder';

export const dynamic = 'force-dynamic';

export default async function EditInterviewPage({ params }) {
  const { id } = await params;
  const db = serviceClient();
  const { data: campaign } = await db.from('interview_campaigns').select('*').eq('id', Number(id)).single();
  if (!campaign) notFound();
  const { count } = await db.from('interview_responses').select('id', { count: 'exact', head: true }).eq('campaign_id', campaign.id);
  return <InterviewBuilder campaign={campaign} responseCount={count || 0} />;
}
