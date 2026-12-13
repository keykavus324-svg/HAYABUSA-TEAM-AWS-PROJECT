import { createHash } from 'node:crypto';
import { publicReader } from './world.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    res.setHeader('Cache-Control','private, no-store');
    const visitor=req.headers.authorization?.replace(/^Bearer /i,'');
    if(!visitor || !/^[a-f0-9]{64}$/.test(visitor)) return res.status(401).json({error:'Visitor key required'});
    const duelist=createHash('sha256').update(`duel:${visitor}`).digest('hex');
    const supabase=publicReader ?? (await import('./db-client.js')).default;
    const fields='warden,hero,elapsed_ms,combo,reflections,hits';
    if(req.method==='GET'){
      const {data,error}=await supabase.from('ronin_duels').select(fields).eq('duelist',duelist).order('elapsed_ms',{ascending:true}).limit(1000).setHeader('x-kiri-duelist',duelist);
      if(error)throw error;
      const records=new Map();
      for(const row of data)if(!records.has(row.warden))records.set(row.warden,row);
      return res.status(200).json(Array.from(records.values()));
    }
    if(req.method==='POST'){
      const {warden,hero,elapsed_ms,combo,reflections,hits}=req.body||{};
      const bounded=(x,max)=>Number.isSafeInteger(x)&&x>=0&&x<=max;
      if(!['guren','yukari','raiko'].includes(warden)||!['ren','kaede','masaru'].includes(hero)||!bounded(elapsed_ms,86400000)||elapsed_ms<3000||![combo,reflections,hits].every(v=>bounded(v,50000)))return res.status(400).json({error:'Invalid battle result'});
      const {data,error}=await supabase.from('ronin_duels').insert({duelist,warden,hero,elapsed_ms,combo,reflections,hits}).select(fields).setHeader('x-kiri-duelist',duelist).single();
      if(error)throw error;
      return res.status(201).json(data);
    }
    return res.status(405).json({error:'Method not allowed'});
  }catch(error){
    console.error('Duel storage:',error.message);
    return res.status(500).json({error:'Battle records unavailable'});
  }
}
