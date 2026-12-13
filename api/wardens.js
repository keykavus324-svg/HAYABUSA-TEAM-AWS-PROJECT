import { publicReader } from './world.js';
import edition from '../public/library/wardens.json' with { type: 'json' };

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const supabase = publicReader ?? (await import('./db-client.js')).default;
    const { data, error } = await supabase.from('ronin_wardens').select('*').order('ord', {ascending:true});
    if (error && error.code !== 'PGRST205') throw error;
    res.setHeader('Cache-Control','public, s-maxage=180, stale-while-revalidate=1800');
    return res.status(200).json(data?.length ? data : edition);
  } catch (error) {
    console.error('Warden catalog:',error.message);
    return res.status(500).json({error:'Guardians unavailable'});
  }
}
