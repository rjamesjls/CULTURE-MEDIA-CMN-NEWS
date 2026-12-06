import Link from 'next/link';
import { notFound } from 'next/navigation';
import { headers } from 'next/headers';
import { serviceClient, signPaths } from '@/lib/interviews/admin';
import ResponsesClient from './ResponsesClient';
import ShareBar from './ShareBar';

export const dynamic = 'force-dynamic';

const pathOf = (v) => (typeof v === 'string' ? v : v?.path || v?.url);

export default async function InterviewResponsesPage({ params, searchParams }) {
  const { id } = await params;
  const { created } = (await searchParams) || {};
  const db = serviceClient();
  const h = await headers();
  const host = h.get('x-forwarded-host') || h.get('host') || 'www.afolukutv.com';
  const siteUrl = `${h.get('x-forwarded-proto') || (host.startsWith('localhost') ? 'http' : 'https')}://${host}`;

  const { data: campaign } = await db.from('interview_campaigns').select('*').eq('id', Number(id)).single();
  if (!campaign) notFound();

  const { data: responses, error } = await db
    .from('interview_responses')
    .select('*')
    .eq('campaign_id', campaign.id)
    .order('created_at', { ascending: false });
  if (error) return <div className="admin-content-card">Erreur lors de la récupération des réponses : {error.message}</div>;

  const paths = [];
  (responses || []).forEach((r) => {
    [r.voice_urls, r.file_urls].forEach((bag) => Object.values(bag || {}).flat().forEach((v) => paths.push(pathOf(v))));
    if (r.photo_url) paths.push(r.photo_url);
  });
  const sign = await signPaths(paths);
  const signed = Object.fromEntries(paths.filter(Boolean).map((p) => [p, sign(p)]));

  return (
    <div className="admin-content-card">
      <div className="admin-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 15, flexWrap: 'wrap' }}>
        <div>
          <Link href="/admin/interviews" style={{ color: '#6b7280', textDecoration: 'none', fontSize: 14, display: 'inline-block', marginBottom: 10 }}>
            <i className="fas fa-arrow-left"></i> Toutes les interviews
          </Link>
          <h1 className="admin-title" style={{ margin: 0 }}>{campaign.title}</h1>
        </div>
        <Link href={`/admin/interviews/${campaign.id}/edit`} className="admin-btn" style={{ background: '#f3f4f6', color: '#374151', border: '1px solid #d1d5db' }}>
          <i className="fas fa-pen"></i> Modifier les questions
        </Link>
      </div>

      <ShareBar campaign={{ id: campaign.id, title: campaign.title, token: campaign.token, is_active: campaign.is_active }} justCreated={!!created} siteUrl={siteUrl} />

      <div style={{ marginTop: 25 }}>
        <ResponsesClient campaign={campaign} responses={responses || []} signed={signed} />
      </div>
    </div>
  );
}
