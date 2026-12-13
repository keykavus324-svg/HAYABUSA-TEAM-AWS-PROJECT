import published from '../public/library/ronin.json' with { type: 'json' };
import { createClient } from '@supabase/supabase-js';

// Deployments with only the publishable key share one RLS-scoped client.
const { NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_ANON_KEY: key } = process.env;
export const publicReader = !process.env.SUPABASE_SERVICE_ROLE_KEY && url && key
  ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
  : null;

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    if (req.method === 'GET') {
      res.setHeader('Cache-Control', 'public, s-maxage=180, stale-while-revalidate=1800');
      if (!url || !(process.env.SUPABASE_SERVICE_ROLE_KEY || publicReader)) return res.status(200).json(published);
      const supabase = publicReader ?? (await import('./db-client.js')).default;
      const [images, chapters] = await Promise.all([
        supabase.from('ronin_art').select('*').order('sort_order', { ascending: true }),
        supabase.from('ronin_chapters').select('*').order('step', { ascending: true }),
      ]);
      if (images.error?.code === 'PGRST205' || chapters.error?.code === 'PGRST205') return res.status(200).json(published);
      if (images.error) throw images.error;
      if (chapters.error) throw chapters.error;
      if (!images.data.length || !chapters.data.length) return res.status(200).json(published);
      return res.status(200).json({ art: images.data, chapters: chapters.data });
    }
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('API error:', err);
    return res.status(500).json({ error: 'Unable to load the world.' });
  }
}
