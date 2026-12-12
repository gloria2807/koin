'use client';
import {useEffect,useState} from 'react';
import {Activity,RefreshCw} from 'lucide-react';
import {Shell} from '../../components/shell';
import {PageHead,Card} from '../../components/ui';
import {api} from '../../lib/api';
type Event={id:string;role:string;text:string;channel:string;createdAt:string;conversationId:string};
export default function ActivityPage(){
  const [events,setEvents]=useState<Event[]>([]);const [error,setError]=useState('');
  async function load(){try{const conversations=await api<any[]>('/api/conversations');setEvents(conversations.flatMap(c=>c.messages.map((m:any)=>({...m,conversationId:c.id}))).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)));setError('');}catch(e){setError(e instanceof Error?e.message:'Could not load activity.');}}
  useEffect(()=>{void load()},[]);
  return <Shell><div className="content"><PageHead eyebrow="Operational visibility" title="Activity log" sub="A chronological audit trail of buyer messages, agent replies and system decisions." action={<button className="btn" onClick={load}><RefreshCw size={13}/> Refresh</button>}/>{error&&<div className="toast">{error}</div>}<Card><div className="row between"><h2 className="section-title">Recent activity</h2><span className="tag">{events.length} events</span></div>{events.length?events.map(e=><div className="activity" key={e.id}><div className="activity-icon"><Activity size={14}/></div><div style={{flex:1,minWidth:0}}><div className="row between"><b style={{fontSize:11}}>{e.role==='system'?'SYSTEM EVENT':e.role==='buyer'?'BUYER MESSAGE':'KOIN RESPONSE'}</b><span className="tag">{e.channel}</span></div><p style={{fontSize:12,lineHeight:1.55,margin:'6px 0',overflowWrap:'anywhere'}}>{e.text}</p><small>{new Date(e.createdAt).toLocaleString()} · {e.conversationId}</small></div></div>):<div className="empty">No activity recorded yet. Start a conversation to see its events here.</div>}</Card></div></Shell>;
}
