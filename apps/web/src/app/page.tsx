'use client';
import {useEffect,useState} from 'react';
import {ArrowUpRight,PhoneCall,Users,CarFront,MessageCircle,Clock3,ShieldCheck} from 'lucide-react';
import {Shell} from '../components/shell';
import {PageHead,Card,Stat,money} from '../components/ui';
import {api} from '../lib/api';
function duration(seconds:number){if(!seconds)return '—';const m=Math.floor(seconds/60),s=seconds%60;return m+'m '+s+'s';}
export default function Home(){
  const [data,setData]=useState<any>(null);const [error,setError]=useState('');
  useEffect(()=>{api('/api/overview').then(setData).catch(e=>setError(e.message))},[]);
  const m=data?.metrics;const calls=data?.recentCalls||[];const activities=[{label:'Calls handled today',value:m?.callsToday||0},{label:'WhatsApp handoffs',value:m?.whatsappShares||0},{label:'Inspection leads',value:data?.inspectionLeads||0},{label:'Human reviews',value:data?.humanReviews||0}];const max=Math.max(1,...activities.map(x=>x.value));
  return <Shell><div className="content"><PageHead eyebrow="Sales operations" title="Good morning." sub="Your dealership's conversations and follow-up activity." action={<button className="btn primary" onClick={()=>location.href='/calls'}><PhoneCall size={14} style={{verticalAlign:'middle',marginRight:7}}/>Open call simulator</button>}/>
    {error&&<div className="toast">{error}</div>}
    <div className="grid stats"><Stat label="Calls handled today" value={m?.callsToday??'—'} foot="Recorded in Koin"/><Stat label="Qualified leads" value={m?.qualifiedLeads??'—'} foot="Current lead pipeline"/><Stat label="Conversion rate" value={m?m.conversionRate+'%':'—'} foot="Leads marked won"/><Stat label="Sales pipeline" value={m?money(m.estimatedPipeline):'—'} foot="Based on buyer budgets"/></div>
    <div className="grid two-col"><Card><div className="row between"><h2 className="section-title">Recent conversations</h2><a href="/conversations" className="muted" style={{fontSize:11}}>View all <ArrowUpRight size={12} style={{verticalAlign:'middle'}}/></a></div>
      {calls.length?calls.map((c:any)=><div className="activity" key={c.id}><div className="activity-icon"><PhoneCall size={14}/></div><div style={{flex:1,minWidth:0}}><p><b>{c.caller||'Unknown caller'}</b><span className="muted"> · {c.vehicleId||'Vehicle enquiry'}</span></p><small>{c.messages?.[c.messages.length-1]?.text||c.id}</small></div><span className={'tag '+(c.status==='active'?'green':'gold')}>{c.status}</span></div>):<div className="empty">No conversations yet. Start a test call to see activity.</div>}
    </Card><Card><h2 className="section-title">Recorded activity</h2>{activities.map(x=><div key={x.label} style={{marginBottom:19}}><div className="row between" style={{marginBottom:8}}><span className="muted" style={{fontSize:12}}>{x.label}</span><b>{x.value}</b></div><div className="bar"><span style={{width:(x.value/max*100)+'%'}}/></div></div>)}<div className="footer-note">Only recorded events are counted. No seeded performance metrics.</div></Card></div>
    <div className="grid stats" style={{marginTop:16}}><div className="card row"><CarFront color="var(--accent)"/><div><div className="stat-label">Available vehicles</div><b className="stat-value">{data?.vehicleCount??'—'}</b></div></div><div className="card row"><Users color="var(--accent)"/><div><div className="stat-label">Active leads</div><b className="stat-value">{data?.leadCount??'—'}</b></div></div><div className="card row"><MessageCircle color="var(--accent)"/><div><div className="stat-label">WhatsApp handoffs</div><b className="stat-value">{m?.whatsappShares??'—'}</b></div></div><div className="card row"><Clock3 color="var(--accent)"/><div><div className="stat-label">Average call duration</div><b className="stat-value">{m?duration(m.avgCallSeconds):'—'}</b></div></div></div>
  </div></Shell>;
}
