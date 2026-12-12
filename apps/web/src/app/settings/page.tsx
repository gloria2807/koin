'use client';
import {useEffect,useState} from 'react';
import {CheckCircle2,AlertCircle,Copy,Settings} from 'lucide-react';
import {Shell} from '../../components/shell';
import {PageHead,Card} from '../../components/ui';
import {api,API} from '../../lib/api';
export default function SettingsPage(){
  const [config,setConfig]=useState<any>(null);const [error,setError]=useState('');const [copied,setCopied]=useState('');
  useEffect(()=>{api<any>('/api/config').then(setConfig).catch(e=>setError(e.message))},[]);
  const status=(ok:boolean)=> <span className={'tag '+(ok?'green':'gold')}>{ok?'Connected':'Needs setup'}</span>;
  const copy=async(label:string,value:string)=>{try{await navigator.clipboard.writeText(value);setCopied(label);setTimeout(()=>setCopied(''),1800)}catch{setError('Could not copy to clipboard.')}};
  const rows=[['Admin sign-in',config?.adminAuth],['Twilio phone number',!!config?.phoneNumber],['Gemini agent',config?.ai],['Supabase persistence',config?.database],['Twilio Conversation Relay',config?.voice],['Twilio WhatsApp sender',config?.whatsapp],['Live WhatsApp delivery',config?.whatsappLive],['Approved WhatsApp templates',config?.whatsappTemplates],['WhatsApp inbound auto-configuration',config?.whatsappInboundAuto]];
  const base=API.replace(/\/$/,'');const wsBase=(process.env.NEXT_PUBLIC_PUBLIC_WS_URL||API.replace(/^https:/,'wss:').replace(/^http:/,'ws:')).replace(/\/$/,'');
  return <Shell><div className="content"><PageHead eyebrow="Configuration" title="Agent settings" sub="Check integrations and copy the webhook URLs required by your provider setup."/>
    {error&&<div className="toast">{error}</div>}
    <Card><div className="row between"><div><h2 className="section-title">Connected services</h2><p className="muted" style={{fontSize:11}}>Koin reads credentials from the API server's .env file. Secret values are never returned to this page.</p></div><Settings size={18} color="var(--accent)"/></div>
      {rows.map(([label,ok])=><div className="activity" key={String(label)}><div style={{flex:1}}><b style={{fontSize:12}}>{label}</b></div>{status(!!ok)}</div>)}
      {config&&<div className="footer-note">Runtime mode: {config.mode}. {config.mode==='demo'?'Demo mode allows in-memory storage and simulated WhatsApp sends when credentials are absent.':'Production mode requires persistent storage and verified provider configuration.'}</div>}
    </Card>
    <Card style={{marginTop:16}}><h2 className="section-title">Twilio webhook configuration</h2>{config?.phoneNumber&&<div className="field" style={{marginTop:13}}><label>Buyer call-in number</label><div className="row"><input readOnly className="search" value={config.phoneNumber} style={{flex:1}}/><button className="btn" onClick={()=>copy('Twilio number',config.phoneNumber)}><Copy size={13}/>{copied==='Twilio number'?'Copied':'Copy'}</button></div></div>}<p className="muted" style={{fontSize:11,lineHeight:1.6}}>Set these endpoints in the Twilio Console. The API validates Twilio request signatures using your Auth Token.</p>
      {[['Inbound voice webhook',base+'/twilio/voice'],['WhatsApp inbound webhook',base+'/twilio/whatsapp/inbound'],['WhatsApp status callback',base+'/twilio/whatsapp/status']].map(([label,value])=><div className="field" key={label} style={{marginTop:13}}><label>{label}</label><div className="row"><input readOnly className="search" value={value} style={{flex:1}}/><button className="btn" onClick={()=>copy(label,value)}><Copy size={13}/>{copied===label?'Copied':'Copy'}</button></div></div>)}
      <div className="field" style={{marginTop:13}}><label>Conversation Relay WebSocket</label><div className="row"><input readOnly className="search" value={wsBase+'/twilio/relay'} style={{flex:1}}/><button className="btn" onClick={()=>copy('WebSocket',wsBase+'/twilio/relay')}><Copy size={13}/>Copy</button></div></div>
    </Card>
    <Card style={{marginTop:16}}><h2 className="section-title">Required setup outside Koin</h2><div className="activity"><CheckCircle2 size={16} color="var(--green)"/><div><b>Twilio Voice</b><p className="muted" style={{fontSize:11,margin:'4px 0'}}>Koin assigns the inbound Voice webhook automatically when TWILIO_PHONE_NUMBER and TWILIO_AUTO_CONFIGURE_NUMBER=true are configured. Enable Conversation Relay and accept the required AI/ML addendum in Twilio.</p></div></div><div className="activity"><AlertCircle size={16} color="var(--accent)"/><div><b>WhatsApp</b><p className="muted" style={{fontSize:11,margin:'4px 0'}}>Connect a Twilio WhatsApp sender. Set TWILIO_MESSAGING_SERVICE_SID to configure its inbound webhook automatically, or set the webhook manually. Sandbox recipients must join the sandbox. Production senders need Meta/Twilio onboarding and approved templates when required.</p></div></div><div className="activity"><AlertCircle size={16} color="var(--accent)"/><div><b>Supabase</b><p className="muted" style={{fontSize:11,margin:'4px 0'}}>Apply all SQL files in supabase/migrations, then set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the API environment.</p></div></div></Card>
  </div></Shell>;
}
