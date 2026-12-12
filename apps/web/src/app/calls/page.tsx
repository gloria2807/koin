'use client';
import {useEffect,useRef,useState} from 'react';
import {Phone,PhoneOff,Send,MessageCircle,Mic,MicOff,Volume2} from 'lucide-react';
import {Shell} from '../../components/shell';
import {PageHead,Card} from '../../components/ui';
import {api} from '../../lib/api';

type Msg={role:string;text:string};
export default function Calls(){
  const [id,setId]=useState('');const [msgs,setMsgs]=useState<Msg[]>([]);const [text,setText]=useState('');
  const [whatsapp,setWhatsapp]=useState('');const [consent,setConsent]=useState(false);const [busy,setBusy]=useState(false);
  const [toast,setToast]=useState('');const [micOn,setMicOn]=useState(false);
  const recognition=useRef<any>(null);const micOnRef=useRef(false);const busyRef=useRef(false);const whatsappRef=useRef('');const consentRef=useRef(false);
  useEffect(()=>{whatsappRef.current=whatsapp},[whatsapp]);useEffect(()=>{consentRef.current=consent},[consent]);
  function speak(value:string){if(typeof window==='undefined'||!('speechSynthesis'in window))return;window.speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(value);utterance.lang='en-US';utterance.rate=1;window.speechSynthesis.speak(utterance);}
  async function start(){try{const c=await api<any>('/api/demo/conversation',{method:'POST',body:JSON.stringify({caller:'+2348000000000'})});setId(c.id);setMsgs((c.messages||[]).map((m:any)=>({role:m.role,text:m.text})));setToast('Conversation started. You can type or use your microphone.');}catch(e:any){setToast(e.message)}}
  async function submitMessage(value:string){
    if(!value.trim()||!id||busyRef.current)return;busyRef.current=true;setMsgs(m=>[...m,{role:'buyer',text:value}]);setText('');setBusy(true);
    try{
      const result=await api<any>('/api/demo/message',{method:'POST',body:JSON.stringify({conversationId:id,text:value,whatsapp:whatsappRef.current||undefined,consent:consentRef.current})});
      setMsgs(m=>[...m,{role:'agent',text:result.response}]);speak(result.response);
      if(result.action?.type==='whatsapp')setToast('WhatsApp handoff: '+result.action.result.status+' · Call remains active.');
      else if(result.action?.type==='negotiation')setToast('Negotiation decision: '+result.action.decision.action+(result.action.decision.counterOffer?' · Counter '+result.action.decision.counterOffer.toLocaleString():''));
      else if(result.action?.type==='inventory_found')setToast('Inventory match: '+result.action.vehicle.year+' '+result.action.vehicle.make+' '+result.action.vehicle.model);
    }catch(e:any){setToast(e.message)}finally{busyRef.current=false;setBusy(false)}
  }
  function startMic(){
    const Speech=(window as any).SpeechRecognition||(window as any).webkitSpeechRecognition;
    if(!Speech){setToast('Speech recognition is not available in this browser. Use Chrome or Edge, or continue by typing.');return;}
    if(!id){setToast('Start a conversation first.');return;}
    const instance=new Speech();instance.lang='en-US';instance.continuous=true;instance.interimResults=false;
    instance.onresult=(event:any)=>{const result=event.results[event.results.length-1];const transcript=String(result?.[0]?.transcript||'').trim();if(transcript)void submitMessage(transcript);};
    instance.onerror=(event:any)=>{if(event.error==='not-allowed'||event.error==='service-not-allowed'){stopMic();setToast('Allow microphone access in your browser, then try again.');return;}if(event.error!=='no-speech'&&event.error!=='aborted')setToast('Microphone error: '+event.error);};
    instance.onend=()=>{if(micOnRef.current){try{instance.start()}catch{}}};
    recognition.current=instance;micOnRef.current=true;setMicOn(true);
    try{instance.start();setToast('Microphone is on. Speak naturally to Koin.')}catch{setToast('Could not start microphone recognition.')}
  }
  function stopMic(){micOnRef.current=false;setMicOn(false);try{recognition.current?.stop()}catch{}recognition.current=null;}
  async function end(){if(busyRef.current){setToast('Wait for Koin to finish the current response before ending the session.');return;}const currentId=id;stopMic();window.speechSynthesis?.cancel();if(currentId){try{await api('/api/conversations/'+currentId+'/complete',{method:'POST'});setToast('Conversation ended and saved to history.');}catch(e:any){setToast('The browser session ended, but the server could not save its completion: '+e.message);}}setId('');setMsgs([]);}
  return <Shell><div className="content">
    <PageHead eyebrow="Voice operations" title="Live calls" sub="Test the conversation by typing or speaking through your browser microphone." action={<span className="tag gold">Browser voice simulator</span>}/>
    {toast&&<div className="toast">{toast}</div>}
    <div className="grid call-layout">
      <Card>
        <div className="call-stage"><div className="call-orb"><Mic size={30}/></div><div className="eyebrow">{id?'Conversation active':'Ready to test'}</div><h2 className="section-title" style={{fontSize:19,margin:'8px 0'}}>{id?'Koin is listening':'Start a conversation'}</h2><p className="muted" style={{maxWidth:360,lineHeight:1.6}}>{id?'Speak into your microphone or type a message. Koin will reply aloud when browser speech is available.':'This uses the same server-side conversation session, inventory, negotiation and WhatsApp services as the call backend.'}</p>
          {!id?<button className="btn primary" onClick={start}><Phone size={14} style={{verticalAlign:'middle',marginRight:7}}/>Start conversation</button>:<div className="row" style={{justifyContent:'center',flexWrap:'wrap'}}><button className="btn primary" onClick={micOn?stopMic:startMic}>{micOn?<MicOff size={14}/>:<Mic size={14}/>} {micOn?'Stop microphone':'Talk to Koin'}</button><button className="btn ghost" onClick={end}><PhoneOff size={14}/> End session</button></div>}
        </div>
        <div className="field"><label>Type a message</label><div className="row"><input style={{flex:1}} className="search" value={text} onChange={e=>setText(e.target.value)} onKeyDown={e=>e.key==='Enter'&&submitMessage(text)} placeholder="Do you have a black Camry?"/><button className="btn primary" disabled={!id||busy||!text.trim()} onClick={()=>submitMessage(text)}><Send size={14}/></button></div></div>
        <div className="field" style={{marginTop:14}}><label>WhatsApp handoff (optional)</label><input className="search" placeholder="+2348012345678" value={whatsapp} onChange={e=>setWhatsapp(e.target.value)}/><label style={{display:'flex',alignItems:'center',gap:7,marginTop:9,fontSize:11}}><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/> I consent to sending the requested vehicle details to this number.</label></div>
        <div className="footer-note"><Volume2 size={12} style={{verticalAlign:'middle',marginRight:5}}/>Browser voice uses speech recognition and speech synthesis. It is not a Twilio phone call.</div>
      </Card>
      <Card><div className="row between"><h2 className="section-title">Conversation transcript</h2><span className="tag">{msgs.length} messages</span></div><div className="call-log">{msgs.length?msgs.map((m,i)=><div key={i} className={'bubble '+(m.role==='buyer'?'buyer':'agent')}><b style={{display:'block',fontSize:10,color:m.role==='buyer'?'#9fc6e8':'var(--accent)',marginBottom:4}}>{m.role==='buyer'?'BUYER':'KOIN'}</b>{m.text}</div>):<div className="empty">Start a conversation to see the transcript here.</div>}</div><div className="footer-note">The session retains context across turns. For example, ask about a Camry, then ask “What colour is it?” or request its photos on WhatsApp.</div></Card>
    </div>
    <Card style={{marginTop:16}}><div className="row"><MessageCircle color="var(--green)"/><div><b>Voice + WhatsApp continuity</b><p className="muted" style={{margin:'5px 0 0',fontSize:11}}>Koin asks for the WhatsApp number and explicit consent, sends the approved vehicle details and photos, and keeps the voice session active. Twilio delivery updates are recorded separately.</p></div></div></Card>
  </div></Shell>;
}
