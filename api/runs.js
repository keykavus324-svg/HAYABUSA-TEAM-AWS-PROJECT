import { createHash } from 'node:crypto';
import { publicReader } from './world.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    res.setHeader('Cache-Control', 'private, no-store');
    const token = req.headers.authorization?.replace(/^Bearer /i, '');
    if (!token || !/^[0-9a-f]{64}$/.test(token)) return res.status(401).json({ error: 'Visitor key required' });
    const key = createHash('sha256').update(`run:${token}`).digest('hex');
    const supabase = publicReader ?? (await import('./db-client.js')).default;
    if (req.method === 'GET') {
      // The longest run need not be the one with the most cranes.
      const maximum = async (field) => {
        const { data, error } = await supabase.from('ronin_runs').select(field).eq('runner', key)
          .order(field, { ascending: false }).limit(1).setHeader('x-runner', key).maybeSingle();
        if (error) throw error;
        return data?.[field] ?? 0;
      };
      const [best, cranes] = await Promise.all([maximum('metres'), maximum('cranes')]);
      return res.status(200).json({ best, cranes });
    }
    if (req.method === 'POST') {
      const { metres, cranes } = req.body || {};
      if (!Number.isSafeInteger(metres) || metres < 1 || metres > 10000000 || !Number.isSafeInteger(cranes) || cranes < 0 || cranes > metres) {
        return res.status(400).json({ error: 'Invalid run' });
      }
      const { data, error } = await supabase.from('ronin_runs').insert({ runner: key, metres, cranes })
        .select('metres, cranes').setHeader('x-runner', key).single();
      if (error) throw error;
      return res.status(201).json(data);
    }
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('Run save error:', err);
    return res.status(500).json({ error: 'Run storage unavailable' });
  }
}
