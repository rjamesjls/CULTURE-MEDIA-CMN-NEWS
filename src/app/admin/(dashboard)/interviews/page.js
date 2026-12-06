import { serviceClient } from '@/lib/interviews/admin';
import InterviewsClient from './InterviewsClient';

export const dynamic = 'force-dynamic';

export default async function InterviewsAdminPage() {
  const { data: campaigns, error } = await serviceClient()
    .from('interview_campaigns')
    .select('*, interview_responses(count)')
    .order('created_at', { ascending: false });

  if (error) {
    return <div className="admin-content-card">Erreur lors du chargement des interviews : {error.message}</div>;
  }

  return <InterviewsClient initialCampaigns={campaigns || []} />;
}
