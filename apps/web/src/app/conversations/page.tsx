'use client';
import {useEffect,useState} from 'react';
import {MessageSquare,Phone,MessageCircle,RefreshCw} from 'lucide-react';
import {Shell} from '../../components/shell';
import {PageHead,Card} from '../../components/ui';
import {api} from '../../lib/api';

type Conversation={id:string;caller:string;status:string;startedAt:string;endedAt?:string;vehicleId?:string;whatsapp?:{to:string;status:string;sid?:string};whatsappMessages?:Array<{to:string;status:string;sid?:string;createdAt:string;consentedAt?:string}>;inspectionRequest?:{status:string;requestedTime?:string;createdAt:string};escalation?:{status:string;reason:string;createdAt:string};messages:Array<{id:string;role:string;text:string;channel:string;createdAt:string}>};
export default function Conversations(){
  const [items,setItems]=useState<Conversation[]>([]);const [selected,setSelected]=useState<Conversation|null>(null);const [error,setError]=useState('');
  async function load(){try{setError('');const rows=await api<Conversation[]>('/api/conversations');setItems(rows);if(selected){const fresh=rows.find(x=>x.id===selected.id);setSelected(fresh||null);}}catch(e){setError(e instanceof Error?e.message:'Could not load conversations.');}}
  useEffect(()=>{void load()},[]);
  return <Shell><div className="content"><PageHead eyebrow="Customer history" title="Conversations" sub="One customer timeline across phone calls and WhatsApp." action={<button className="btn" onClick={load}><RefreshCw size={13}/> Refresh</button>}/>{error&&<div className="toast">{error}</div>}
    <div className="grid two-col" style={{alignItems:'start'}}>
      <Card><div className="row between"><h2 className="section-title">All conversations</h2><span className="tag">{items.length}</span></div>
        {items.length?items.map(c=><button key={c.id} onClick={()=>setSelected(c)} style={{display:'block',width:'100%',textAlign:'left',padding:13,marginTop:8,border:'1px solid '+(selected?.id===c.id?'var(--accent)':'var(--line)'),borderRadius:9,background:selected?.id===c.id?'#1c252b':'transparent',color:'inherit',cursor:'pointer'}}>
          <div className="row between"><b style={{fontSize:12}}>{c.caller||'Unknown caller'}</b><span className={'tag '+(c.status==='active'?'green':'gold')}>{c.status}</span></div>
          <div className="muted" style={{fontSize:10,marginTop:6}}>{c.id} · {new Date(c.startedAt).toLocaleString()}</div>
          <div className="row between" style={{marginTop:8}}><span className="muted" style={{fontSize:10}}>{c.messages.length} messages</span><span className="muted" style={{fontSize:10}}>{c.whatsapp?.status||'Voice only'}</span></div>
        </button>):<div className="empty">No conversations yet. Start a test call to create one.</div>}
      </Card>
      <Card><div className="row between"><h2 className="section-title">Conversation details</h2>{selected&&<span className="tag">{selected.messages.length} messages</span>}</div>
        {selected?<>{selected.inspectionRequest&&<div className="field" style={{margin:'12px 0',padding:12,border:'1px solid var(--line)',borderRadius:9}}><div className="row between"><b style={{fontSize:11}}>Inspection request</b><span className="tag">{selected.inspectionRequest.status}</span></div><p className="muted" style={{fontSize:11,margin:'7px 0'}}>{selected.inspectionRequest.requestedTime||'Waiting for buyer preferred time'}</p>{selected.inspectionRequest.status==='requested'&&<div className="row"><button className="btn primary" onClick={async()=>{await api('/api/conversations/'+selected.id+'/inspection',{method:'PATCH',body:JSON.stringify({status:'confirmed'})});await load()}}>Confirm time</button><button className="btn ghost" onClick={async()=>{await api('/api/conversations/'+selected.id+'/inspection',{method:'PATCH',body:JSON.stringify({status:'declined'})});await load()}}>Decline</button></div>}</div>}
        {selected.escalation&&<div className="field" style={{margin:'12px 0',padding:12,border:'1px solid var(--line)',borderRadius:9}}><div className="row between"><b style={{fontSize:11}}>Seller review</b><span className="tag">{selected.escalation.status}</span></div><p className="muted" style={{fontSize:11,margin:'7px 0'}}>{selected.escalation.reason}</p>{selected.escalation.status==='pending'&&<button className="btn primary" onClick={async()=>{await api('/api/conversations/'+selected.id+'/escalation',{method:'PATCH',body:JSON.stringify({status:'resolved'})});await load()}}>Mark resolved</button>}</div>}
        {!!selected.whatsappMessages?.length&&<div className="field" style={{margin:'12px 0',padding:12,border:'1px solid var(--line)',borderRadius:9}}><b style={{fontSize:11}}>WhatsApp delivery history</b>{selected.whatsappMessages.map((m,i)=><div className="row between" key={m.sid||i} style={{marginTop:7}}><span className="muted" style={{fontSize:10}}>{m.to}</span><span className="tag">{m.status}</span></div>)}</div>}<div className="row" style={{gap:9,margin:'12px 0 16px'}}><Phone size={14}/><span className="muted" style={{fontSize:11}}>{selected.caller}</span><MessageCircle size={14}/><span className="muted" style={{fontSize:11}}>{selected.whatsapp?.to||'No WhatsApp linked'}</span></div><div className="call-log">{selected.messages.map(m=><div key={m.id} className={'bubble '+(m.role==='buyer'?'buyer':'agent')}><div className="row between"><b style={{fontSize:10}}>{m.role.toUpperCase()}</b><span style={{fontSize:9,opacity:.7}}>{m.channel} · {new Date(m.createdAt).toLocaleTimeString()}</span></div><div style={{marginTop:6}}>{m.text}</div></div>)}</div><div className="footer-note">Conversation ID: {selected.id}</div></>:<div className="empty">Select a conversation to inspect its complete transcript and channel history.</div>}
      </Card>
    </div>
  </div></Shell>;
}
