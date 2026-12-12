'use client';
import {useEffect,useState} from 'react';
import {BarChart3,Phone,Users,MessageCircle,ShieldCheck} from 'lucide-react';
import {Shell} from '../../components/shell';
import {PageHead,Card,money} from '../../components/ui';
import {api} from '../../lib/api';
export default function Analytics(){
  const [data,setData]=useState<any>(null);const [conversations,setConversations]=useState<any[]>([]);const [leads,setLeads]=useState<any[]>([]);const [error,setError]=useState('');
  useEffect(()=>{Promise.all([api<any>('/api/overview'),api<any[]>('/api/conversations'),api<any[]>('/api/leads')]).then(([d,c,l])=>{setData(d);setConversations(c);setLeads(l)}).catch(e=>setError(e.message))},[]);
  const stages=['new','contacted','qualified','inspection','won','lost'];const stageCounts=Object.fromEntries(stages.map(s=>[s,leads.filter(l=>l.stage===s).length]));
  const whatsapp=conversations.flatMap(c=>c.whatsappMessages||[]);const delivered=whatsapp.filter(m=>['delivered','read'].includes(String(m.status).toLowerCase())).length;
  const negotiations=conversations.flatMap(c=>c.messages||[]).filter(m=>m.role==='system'&&m.text.includes('Seller policy decision'));
  const max=Math.max(1,...stages.map(s=>stageCounts[s]));
  return <Shell><div className="content"><PageHead eyebrow="Business performance" title="Analytics" sub="Metrics are calculated from the conversations and leads stored by Koin."/>
    {error&&<div className="toast">{error}</div>}
    <div className="grid stats"><div className="card"><Phone size={16} color="var(--accent)"/><div className="stat-label">Total conversations</div><div className="stat-value">{conversations.length}</div></div><div className="card"><Users size={16} color="var(--accent)"/><div className="stat-label">Total leads</div><div className="stat-value">{leads.length}</div></div><div className="card"><MessageCircle size={16} color="var(--accent)"/><div className="stat-label">WhatsApp messages</div><div className="stat-value">{whatsapp.length}</div></div><div className="card"><ShieldCheck size={16} color="var(--accent)"/><div className="stat-label">Negotiation decisions</div><div className="stat-value">{negotiations.length}</div></div></div>
    <div className="grid two-col" style={{marginTop:16}}><Card><h2 className="section-title">Lead pipeline</h2>{stages.map(stage=><div key={stage} style={{marginTop:15}}><div className="row between" style={{marginBottom:7}}><span className="muted" style={{fontSize:11,textTransform:'capitalize'}}>{stage}</span><b>{stageCounts[stage]}</b></div><div className="bar"><span style={{width:(stageCounts[stage]/max*100)+'%'}}/></div></div>)}</Card>
      <Card><h2 className="section-title">Channel and outcomes</h2><div className="activity"><div className="activity-icon"><MessageCircle size={14}/></div><div><b>WhatsApp delivered or read</b><p className="muted" style={{fontSize:11,margin:'4px 0'}}>{delivered} of {whatsapp.length} tracked messages</p></div></div><div className="activity"><div className="activity-icon"><BarChart3 size={14}/></div><div><b>Conversion rate</b><p className="muted" style={{fontSize:11,margin:'4px 0'}}>{data?.metrics?.conversionRate??0}% of tracked leads marked won</p></div></div><div className="activity"><div className="activity-icon"><Users size={14}/></div><div><b>Open pipeline</b><p className="muted" style={{fontSize:11,margin:'4px 0'}}>{money(data?.metrics?.estimatedPipeline||0)} based on lead budgets</p></div></div><div className="footer-note">Only activity recorded in this Koin workspace is included. No sample metrics are added.</div></Card></div>
  </div></Shell>;
}
