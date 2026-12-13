import { createHash } from 'node:crypto';
import published from '../public/library/ronin.json' with { type: 'json' };
import { publicReader } from './world.js';

const fields = 'node, endings, language';
const { chapters } = published;

function deviceBookmark(req) {
  let slot = req.body?.bookmark;
  if (req.method === 'GET' && typeof req.query?.bookmark === 'string') {
    try { slot = JSON.parse(req.query.bookmark); } catch { slot = null; }
  }
  return {
    node: chapters.find(ch => ch.step > 0 && ch.id === slot?.node)?.id ?? null,
    language: slot?.language === 'en' ? 'en' : 'tr',
    endings: chapters.filter(ch => ch.step > 0 && ch.choices.length === 0 && Array.isArray(slot?.endings) && slot.endings.includes(ch.id)).map(ch => ch.id),
  };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();

  try {
    res.setHeader('Cache-Control', 'private, no-store');
    const secret = req.headers.authorization?.replace(/^Bearer /i, '');
    if (!secret || !/^[0-9a-f]{64}$/.test(secret)) return res.status(401).json({ error: 'Visitor key required' });
    // The browser holds a random capability. The save table never stores the capability itself.
    const id = createHash('sha256').update(secret).digest('hex');
    let supabase = publicReader;
    if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
      supabase = (await import('./db-client.js')).default;
    }
    const result = supabase ? await supabase.from('ronin_journeys').select(fields).eq('id', id).setHeader('x-ronin-save', id).maybeSingle() : {};
    if (result.error?.code === 'PGRST205') supabase = null;
    else if (result.error) throw result.error;
    // Keep existing on-device discoveries when creating the first cloud save.
    const state = result.data ?? deviceBookmark(req);
    if (req.method === 'GET') return res.status(200).json(state);

    if (req.method === 'PUT') {
      const { action, from, to, language } = req.body || {};
      const changes = { updated_at: new Date().toISOString() };
      if (action === 'language') {
        if (language !== 'tr' && language !== 'en') return res.status(400).json({ error: 'Invalid language' });
        changes.language = language;
      } else if (action === 'begin' || action === 'restart') {
        if (!state.node || action === 'restart') {
          const start = supabase ? await supabase.from('ronin_chapters').select('id').eq('step', 1).single() : { data: chapters.find(ch => ch.step === 1) };
          if (start.error) throw start.error;
          changes.node = start.data.id;
        }
      } else if (action === 'choose') {
        if (from !== state.node || !state.node) return res.status(409).json({ error: 'Chapter changed' });
        if (typeof to !== 'string' || !/^[a-z-]{1,40}$/.test(to)) return res.status(400).json({ error: 'Invalid chapter' });
        const { data, error } = supabase ? await supabase.from('ronin_chapters').select('id, choices').in('id', [state.node, to]) : { data: chapters };
        if (error) throw error;
        const current = data.find(ch => ch.id === from);
        const next = data.find(ch => ch.id === to);
        if (!next || !current?.choices.some(choice => choice.to === to)) return res.status(400).json({ error: 'Invalid path' });
        changes.node = to;
        if (!next.choices.length) changes.endings = Array.from(new Set([...state.endings, to]));
      } else {
        return res.status(400).json({ error: 'Invalid action' });
      }
      if (!supabase) {
        const { node, language, endings } = { ...state, ...changes };
        return res.status(200).json({ node, language, endings });
      }
      let query;
      if (result.data) {
        query = supabase.from('ronin_journeys').update(changes).eq('id', id);
        if (action === 'choose') query = query.eq('node', from);
      } else {
        query = supabase.from('ronin_journeys').insert({ id, ...state, ...changes });
      }
      const { data, error } = await query.select(fields).setHeader('x-ronin-save', id).maybeSingle();
      if (error) throw error;
      if (!data) return res.status(409).json({ error: 'Chapter changed' });
      return res.status(200).json(data);
    }
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('API error:', err);
    return res.status(500).json({ error: 'Unable to access your progress.' });
  }
}
