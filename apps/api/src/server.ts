import 'dotenv/config';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import formbody from '@fastify/formbody';
import websocket from '@fastify/websocket';
import twilio from 'twilio';
import {randomUUID} from 'node:crypto';
import {z,ZodError} from 'zod';
import {vehicles,leads,policies} from './data.js';
import {agent,conversations,getPublicVehicles,getVehicle,offer,sendWhatsApp,sendWhatsAppText,initializeServices,persistBusinessState,isDatabaseConnected,configureTwilioNumber} from './services.js';
import {classifyIntent} from '@koin/agent-core';
import {adminCredentialsConfigured,authenticateAdmin,createAdminToken,verifyAdminToken} from './auth.js';

const app=Fastify({logger:true,bodyLimit:1024*1024});
app.setErrorHandler((error,request,reply)=>{
  if(error instanceof ZodError)return reply.code(400).send({error:error.issues.map(issue=>issue.path.join('.')+': '+issue.message).join('; ')});
  const status=(error as any).statusCode;
  if(status&&status<500)return reply.code(status).send({error:error instanceof Error?error.message:'Request failed'});
  request.log.error({err:error},'Unhandled API error');
  return reply.code(500).send({error:'Internal server error'});
});
await app.register(cors,{origin:process.env.WEB_ORIGIN?.split(',')||true,credentials:true,allowedHeaders:['Content-Type','Authorization']});
await app.register(formbody);
await app.register(websocket);
const now=()=>new Date().toISOString();
const demoMode=process.env.DEMO_MODE!=='false';
const publicApi=(process.env.PUBLIC_API_URL||'').replace(/\/$/,'');
const publicWs=(process.env.PUBLIC_WS_URL||'').replace(/\/$/,'');
const xml=(s:string)=>s.replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[c]!));

function webhookUrl(req:any,isWs=false){
  const path=req.raw.url||req.url;
  if(isWs){const base=publicWs||(publicApi?publicApi.replace(/^https:/,'wss:').replace(/^http:/,'ws:'):'');return base?base+path:'wss://'+req.headers.host+path;}
  return publicApi?publicApi+path:(req.headers['x-forwarded-proto']||'https')+'://'+(req.headers['x-forwarded-host']||req.headers.host)+path;
}
function validTwilio(req:any,isWs=false,canonicalUrl?:string){
  if(process.env.TWILIO_WEBHOOK_VALIDATE==='false')return true;
  const token=process.env.TWILIO_AUTH_TOKEN,signature=req.headers['x-twilio-signature'];
  if(!token||!signature)return false;
  return twilio.validateRequest(token,String(signature),canonicalUrl||webhookUrl(req,isWs),isWs?{}:(req.body||{}));
}
async function adminOnly(req:any,reply:any){
  const header=String(req.headers.authorization||'');
  const token=header.startsWith('Bearer ')?header.slice(7):'';
  if(!verifyAdminToken(token))return reply.code(401).send({error:'Sign in to access the Koin workspace.'});
}
function vehicleFrom(text:string){
  const q=text.toLowerCase();
  return vehicles.filter(v=>v.status==='available').map(v=>{
    let score=0;
    if(q.includes(v.make.toLowerCase()))score+=1;
    if(q.includes(v.model.toLowerCase()))score+=4;
    if(q.includes(String(v.year)))score+=1;
    if(q.includes(v.color.toLowerCase()))score+=1;
    if(q.includes((v.year+' '+v.make+' '+v.model).toLowerCase()))score+=5;
    if(v.trim&&q.includes(v.trim.toLowerCase()))score+=1;
    return {vehicle:v,score};
  }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score)[0]?.vehicle;
}
function phoneFrom(text:string){
  const explicit=text.match(/\+\s*\d[\d\s().-]{7,}\d/);
  if(explicit)return explicit[0].replace(/[^\d+]/g,'');
  const lower=text.toLowerCase();
  const cue=Math.max(lower.lastIndexOf('number'),lower.lastIndexOf('whatsapp'),lower.lastIndexOf('reach me'),lower.lastIndexOf('call me'));
  const source=cue>=0?text.slice(cue):text;
  const words:Record<string,string>={zero:'0',oh:'0',one:'1',two:'2',three:'3',four:'4',five:'5',six:'6',seven:'7',eight:'8',nine:'9'};
  const tokens=source.toLowerCase().match(/\b(?:zero|oh|one|two|three|four|five|six|seven|eight|nine|\d{1,15})\b/g)||[];
  let digits=tokens.map(token=>words[token]??token).join('');
  if(digits.length===11&&digits.startsWith('0'))digits='234'+digits.slice(1);
  else if(digits.length===10)digits='234'+digits;
  if(/^234[1-9]\d{7,12}$/.test(digits))return '+'+digits;
  return undefined;
}
const isYes=(s:string)=>/^(yes|yeah|yep|sure|okay|ok|please do|i agree|go ahead|that's fine|yes na|ehen|bẹẹni|ee|eh)[.! ]*$/i.test(s.trim());
const isNo=(s:string)=>/^(no|nope|don't|do not|cancel|not now|no o|rara|mba|a'a)[.! ]*$/i.test(s.trim());

async function syncLead(c:any,source:string,budget?:number){
  const caller=String(c.caller||'');const phone=/^\+[1-9]\d{7,14}$/.test(caller)?caller:String(c.whatsapp?.to||'');
  if(!/^\+[1-9]\d{7,14}$/.test(phone))return;
  let lead=leads.find(l=>l.conversationId===c.id||l.phone===phone);
  const vehicle=c.vehicleId?getVehicle(c.vehicleId):undefined;
  const buyerText=c.messages.filter((m:any)=>m.role==='buyer').map((m:any)=>m.text).join(' ');
  const nameMatch=buyerText.match(/(?:my name is|this is|i'm|i am)\s+([a-z][a-z'-]+(?:\s+[a-z][a-z'-]+)?)/i);
  const candidateName=nameMatch?.[1]?.trim();
  const stopNames=['looking','interested','calling','trying','just','here','wondering','not'];
  const buyerName=candidateName&&!stopNames.includes(candidateName.split(' ')[0].toLowerCase())?candidateName.split(' ').map((part:string)=>part.charAt(0).toUpperCase()+part.slice(1)).join(' '):undefined;
  if(!lead){
    lead={id:'lead-'+randomUUID().slice(0,8),name:buyerName||'New buyer',phone,whatsapp:c.whatsapp?.to,interest:vehicle?(vehicle.year+' '+vehicle.make+' '+vehicle.model):'Vehicle enquiry',stage:'new',source,lastContactAt:now(),notes:'Automatically created from a Koin conversation.',conversationId:c.id};
    leads.unshift(lead);
  }else{
    lead.conversationId=c.id;lead.lastContactAt=now();if(buyerName&&(lead.name==='New buyer'||!lead.name))lead.name=buyerName;if(vehicle)lead.interest=vehicle.year+' '+vehicle.make+' '+vehicle.model;
    if(c.whatsapp?.to)lead.whatsapp=c.whatsapp.to;if(source==='WhatsApp')lead.source='Phone + WhatsApp';
  }
  if(budget&&budget>0)lead.budget=budget;
  if(c.inspectionRequest?.status==='requested'||c.inspectionRequest?.status==='confirmed'){lead.stage='inspection';const note='Inspection requested: '+(c.inspectionRequest.requestedTime||'time to be confirmed')+'.';if(!lead.notes.includes(note))lead.notes=(lead.notes+' '+note).trim();}else if(c.inspectionRequest?.status==='declined'&&lead.stage==='inspection')lead.stage='qualified';
  if(c.escalation?.status==='pending'){const note='Seller review required: '+c.escalation.reason;if(!lead.notes.includes(note))lead.notes=(lead.notes+' '+note).trim();}
  if(c.whatsapp?.to)lead.whatsapp=c.whatsapp.to;
  await persistBusinessState();
}
function contextFor(id:string,language?:string){
  const c=conversations.get(id)!;const v=c.vehicleId?getVehicle(c.vehicleId):undefined;
  return {businessName:process.env.BUSINESS_NAME||'Koin Motors',
    inventory:getPublicVehicles().filter(x=>x.status==='available').map(x=>({id:x.id,make:x.make,model:x.model,year:x.year,price:x.price,currency:x.currency,status:x.status,description:x.description,trim:x.trim,color:x.color,mileageKm:x.mileageKm,transmission:x.transmission,features:x.features})),
    history:c.messages.slice(-21,-1).map(m=>({role:m.role,text:m.text})),
    selectedVehicle:v?{id:v.id,make:v.make,model:v.model,year:v.year,price:v.price,currency:v.currency,status:v.status,description:v.description,trim:v.trim,color:v.color,mileageKm:v.mileageKm,transmission:v.transmission,features:v.features}:undefined,language};
}
async function addAgentMessage(id:string,text:string,channel:'voice'|'whatsapp'){
  conversations.append(id,{id:randomUUID(),role:'agent',text,channel,createdAt:now()});
  await conversations.flush();
}
function inspectionTurn(id:string,text:string,c:any){
  const hasTime=/\b(today|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday|morning|afternoon|evening|weekend|next week|january|february|march|april|may|june|july|august|september|october|november|december|am|pm)\b|\b\d{1,2}:\d{2}\b/i.test(text);
  if(c.inspectionRequest?.status==='collecting_time'){
    if(!hasTime)return 'What day and time would work for your inspection? You can say something like Saturday morning or tomorrow at 2 pm.';
    conversations.setInspectionRequest(id,{...c.inspectionRequest,status:'requested',requestedTime:text});
    conversations.append(id,{id:randomUUID(),role:'system',text:'Inspection requested for: '+text+'. Seller confirmation is still required.',channel:'system',createdAt:now()});
    return 'I have recorded your preferred inspection time as '+text+'. The dealership team will confirm availability. This is a request, not a confirmed booking yet.';
  }
  if(/inspect|inspection|test drive|view (the )?(car|vehicle)|see (the )?(car|vehicle)|visit (the )?dealership|i wan (come )?see|make i (come )?see|come check|abeg make i see/i.test(text)){
    if(!c.vehicleId)return 'Which vehicle would you like to inspect? I can record a request once we identify it.';
    if(hasTime){
      conversations.setInspectionRequest(id,{status:'requested',createdAt:now(),requestedTime:text});
      conversations.append(id,{id:randomUUID(),role:'system',text:'Inspection requested for: '+text+'. Seller confirmation is still required.',channel:'system',createdAt:now()});
      return 'I have recorded your preferred inspection time as '+text+'. The dealership team will confirm availability. This is a request, not a confirmed booking yet.';
    }
    conversations.setInspectionRequest(id,{status:'collecting_time',createdAt:now()});
    return 'I can request an inspection for the '+(getVehicle(c.vehicleId)?.year||'')+' '+(getVehicle(c.vehicleId)?.make||'')+' '+(getVehicle(c.vehicleId)?.model||'vehicle')+'. What day and time would work for you?';
  }
  return undefined;
}
function appendResponse(current:string|undefined,next:string){return current?(current+' '+next):next;}
function decisionReply(d:any){
  if(d.action==='accept')return 'That offer is within the seller-approved range. I can move forward with it.';
  if(d.action==='counter')return 'The seller can counter at NGN '+Number(d.counterOffer).toLocaleString()+'. Would that work for you?';
  if(d.action==='escalate')return 'I have flagged that offer for seller review. The dealership team will need to confirm it.';
  return 'That offer is below the range I can approve automatically. Would you like to make another offer or speak with the seller?';
}
async function processVoiceTurn(id:string,text:string,language?:string,onProgress?:(text:string)=>void){
  const c=conversations.get(id);if(!c)throw new Error('Call session not found. Please reconnect the call.');
  conversations.append(id,{id:randomUUID(),role:'buyer',text,channel:'voice',createdAt:now()});
  const match=vehicleFrom(text);if(match)conversations.attachVehicle(id,match.id);
  const intent=classifyIntent(text);let response:string|undefined,action:any;
  if(intent.isOffer&&intent.amount&&c.vehicleId){
    const d=offer(intent.amount,c.vehicleId);if(d.action==='escalate')conversations.flagHuman(id,d.reason);
    conversations.append(id,{id:randomUUID(),role:'system',text:'Seller policy decision: '+d.action+'. '+d.reason+(d.counterOffer?(' Counter-offer: '+d.counterOffer+'.'):''),channel:'system',createdAt:now()});
    action={type:'negotiation',decision:d};response=decisionReply(d);
  }
  const asksWhatsApp=intent.kind==='send_whatsapp'||/\bwhats?\s*app\b/i.test(text);
  let handoff=c.whatsappHandoff;
  const spokenPhone=phoneFrom(text);
  if(spokenPhone&&handoff){handoff={...handoff,to:spokenPhone,consentRequested:true};conversations.setWhatsAppHandoff(id,handoff);}
  if(asksWhatsApp&&!handoff){
    if(!c.vehicleId)response=appendResponse(response,'Which vehicle are you interested in? I will find it first, then I can send its photos and details to WhatsApp.');
    else{handoff={vehicleId:c.vehicleId,to:spokenPhone,consentRequested:!!spokenPhone};conversations.setWhatsAppHandoff(id,handoff);response=appendResponse(response,spokenPhone?'May I send the vehicle photos and details to '+spokenPhone+' on WhatsApp?':'Sure. What WhatsApp number should I send the vehicle photos and details to?');}
  }else if(handoff){
    if(isNo(text)){conversations.setWhatsAppHandoff(id,undefined);response=appendResponse(response,'No problem. I will not send anything. We can continue here.');}
    else if(!handoff.to)response=appendResponse(response,'Please say the WhatsApp number, including the country code.');
    else if(handoff.consentRequested&&isYes(text)){
      try{
        onProgress?.('I will send the vehicle details to WhatsApp now. We can keep talking while it goes through.');conversations.setWhatsAppHandoff(id,{...handoff,consentedAt:now()});const sent=await sendWhatsApp({conversationId:id,vehicleId:handoff.vehicleId,to:handoff.to,consent:true});
        action={type:'whatsapp',result:sent};conversations.append(id,{id:randomUUID(),role:'system',text:'WhatsApp message submitted with status: '+sent.status+'. SID: '+(sent.sid||'demo'),channel:'system',createdAt:now()});conversations.setWhatsAppHandoff(id,undefined);
        response=appendResponse(response,sent.status==='demo_queued'?'The local demo prepared the WhatsApp handoff. A real message will be sent when Twilio WhatsApp is connected. We can keep talking.':'I have submitted the vehicle details to WhatsApp. The current message status is '+sent.status+'. We can keep talking while it is processed.');
      }catch(e){response=appendResponse(response,'I could not send that WhatsApp message: '+(e instanceof Error?e.message:'provider error')+'. The call is still active, and we can try again.');}
    }else if(handoff.consentRequested)response=appendResponse(response,'Just to confirm, may I send the vehicle photos and details to that WhatsApp number?');
  }
  if(!response)response=inspectionTurn(id,text,c);
  if(!response)response=await agent.respond(text,contextFor(id,language));
  await addAgentMessage(id,response,'voice');await syncLead(c,'Phone call',intent.isOffer?intent.amount:undefined);
  return {response,action};
}
async function processDemoTurn(input:{conversationId:string;text:string;whatsapp?:string;consent?:boolean}){
  const c=conversations.get(input.conversationId);if(!c)throw new Error('Conversation not found');
  conversations.append(c.id,{id:randomUUID(),role:'buyer',text:input.text,channel:'voice',createdAt:now()});
  const match=vehicleFrom(input.text);if(match)conversations.attachVehicle(c.id,match.id);
  const intent=classifyIntent(input.text);let response:string|undefined,action:any;
  if(match)action={type:'inventory_found',vehicle:{id:match.id,make:match.make,model:match.model,year:match.year,price:match.price}};
  if(intent.isOffer&&intent.amount&&c.vehicleId){
    const d=offer(intent.amount,c.vehicleId);if(d.action==='escalate')conversations.flagHuman(c.id,d.reason);
    conversations.append(c.id,{id:randomUUID(),role:'system',text:'Seller policy decision: '+d.action+'. '+d.reason+(d.counterOffer?(' Counter-offer: '+d.counterOffer+'.'):''),channel:'system',createdAt:now()});
    action={type:'negotiation',decision:d};response=decisionReply(d);
  }
  const asksWhatsApp=intent.kind==='send_whatsapp'||/\bwhats?\s*app\b/i.test(input.text);
  let handoff=c.whatsappHandoff;
  if(asksWhatsApp||handoff){
    if(!c.vehicleId)response=appendResponse(response,'Which vehicle are you interested in? I will find it first, then I can send its photos and details to WhatsApp.');
    else if(handoff&&isNo(input.text)){conversations.setWhatsAppHandoff(c.id,undefined);response=appendResponse(response,'No problem. I will not send anything. We can continue here.');}
    else if(input.whatsapp&&input.consent){
      try{
        conversations.setWhatsAppHandoff(c.id,{vehicleId:c.vehicleId,to:input.whatsapp,consentRequested:true,consentedAt:now()});const sent=await sendWhatsApp({conversationId:c.id,vehicleId:c.vehicleId,to:input.whatsapp,consent:true});
        action={type:'whatsapp',result:sent};conversations.append(c.id,{id:randomUUID(),role:'system',text:'WhatsApp message submitted with status: '+sent.status+'. SID: '+(sent.sid||'demo'),channel:'system',createdAt:now()});conversations.setWhatsAppHandoff(c.id,undefined);
        response=appendResponse(response,sent.status==='demo_queued'?'The local demo prepared the WhatsApp handoff. Connect a Twilio WhatsApp sender to deliver it for real.':'I have submitted the vehicle details to WhatsApp. Current status: '+sent.status+'. The conversation remains open.');
      }catch(e){response=appendResponse(response,e instanceof Error?e.message:'WhatsApp send failed.');}
    }else if(handoff?.to&&handoff.consentRequested&&isYes(input.text)){
      try{
        conversations.setWhatsAppHandoff(c.id,{...handoff,consentedAt:now()});const sent=await sendWhatsApp({conversationId:c.id,vehicleId:handoff.vehicleId,to:handoff.to,consent:true});
        action={type:'whatsapp',result:sent};conversations.append(c.id,{id:randomUUID(),role:'system',text:'WhatsApp message submitted with status: '+sent.status+'. SID: '+(sent.sid||'demo'),channel:'system',createdAt:now()});conversations.setWhatsAppHandoff(c.id,undefined);
        response=sent.status==='demo_queued'?'The local demo prepared the WhatsApp handoff. Connect a Twilio WhatsApp sender to deliver it for real.':'I have submitted the vehicle details to WhatsApp. Current status: '+sent.status+'. The conversation remains open.';
      }catch(e){response=e instanceof Error?e.message:'WhatsApp send failed.';}
    }else if(input.whatsapp){
      conversations.setWhatsAppHandoff(c.id,{vehicleId:c.vehicleId,to:input.whatsapp,consentRequested:true});
      response=appendResponse(response,'May I send the vehicle photos and details to '+input.whatsapp+' on WhatsApp?');
    }else if(handoff?.to){
      response=appendResponse(response,'May I send the vehicle photos and details to '+handoff.to+' on WhatsApp?');
    }else{
      conversations.setWhatsAppHandoff(c.id,{vehicleId:c.vehicleId,consentRequested:false});
      response=appendResponse(response,'Sure. What WhatsApp number should I send the vehicle photos and details to?');
    }
  }
  if(!response)response=inspectionTurn(c.id,input.text,c);
  if(!response)response=await agent.respond(input.text,contextFor(c.id));
  await addAgentMessage(c.id,response,'voice');await syncLead(c,'Browser simulator',intent.isOffer?intent.amount:undefined);
  return {response,action,conversation:c};
}

app.post('/api/auth/login',async(req,reply)=>{
  if(!adminCredentialsConfigured())return reply.code(503).send({error:'Set KOIN_ADMIN_EMAIL, KOIN_ADMIN_PASSWORD and a 32+ character JWT_SECRET in the API .env file.'});
  const input=z.object({email:z.string().email(),password:z.string().min(1)}).parse(req.body);
  if(!authenticateAdmin(input.email,input.password))return reply.code(401).send({error:'Email or password is incorrect.'});
  return {token:createAdminToken(input.email),expiresIn:43200};
});
app.get('/health',async()=>({ok:true,service:'koin-api',mode:demoMode?'demo':'production',database:isDatabaseConnected()?'supabase':'memory',phoneNumber:process.env.TWILIO_PHONE_NUMBER||null,ai:!!process.env.GEMINI_API_KEY,voice:!!(process.env.TWILIO_ACCOUNT_SID&&process.env.TWILIO_AUTH_TOKEN&&publicApi&&publicWs),whatsapp:!!(process.env.TWILIO_ACCOUNT_SID&&process.env.TWILIO_AUTH_TOKEN&&process.env.TWILIO_WHATSAPP_FROM),timestamp:now()}));
app.get('/api/config',{preHandler:adminOnly},async()=>({mode:demoMode?'demo':'production',database:isDatabaseConnected(),ai:!!process.env.GEMINI_API_KEY,voice:!!(process.env.TWILIO_ACCOUNT_SID&&process.env.TWILIO_AUTH_TOKEN&&publicApi&&publicWs&&process.env.TWILIO_CONVERSATION_RELAY_ENABLED==='true'),whatsapp:!!(process.env.TWILIO_ACCOUNT_SID&&process.env.TWILIO_AUTH_TOKEN&&process.env.TWILIO_WHATSAPP_FROM),whatsappLive:!!(process.env.TWILIO_ACCOUNT_SID&&process.env.TWILIO_AUTH_TOKEN&&process.env.TWILIO_WHATSAPP_FROM&&(!demoMode||process.env.TWILIO_LIVE_SEND==='true')),whatsappTemplates:!!(process.env.TWILIO_MESSAGING_SERVICE_SID&&process.env.TWILIO_WHATSAPP_CONTENT_SID&&process.env.TWILIO_WHATSAPP_TEXT_CONTENT_SID&&process.env.TWILIO_WHATSAPP_MEDIA_BASE_URL),whatsappInboundAuto:!!process.env.TWILIO_MESSAGING_SERVICE_SID,adminAuth:adminCredentialsConfigured()}));
app.get('/api/overview',{preHandler:adminOnly},async()=>{
  const start=new Date();start.setHours(0,0,0,0);const all=conversations.list();const callSessions=all.filter(c=>c.id.startsWith('CALL-')||c.id.startsWith('KOIN-'));const calls=callSessions.filter(c=>new Date(c.startedAt)>=start);
  const won=leads.filter(l=>l.stage==='won').length;const durations=callSessions.filter(c=>c.endedAt).map(c=>(new Date(c.endedAt!).getTime()-new Date(c.startedAt).getTime())/1000);
  return {metrics:{callsToday:calls.length,qualifiedLeads:leads.filter(l=>l.stage==='qualified').length,conversionRate:leads.length?Math.round(won/leads.length*1000)/10:0,estimatedPipeline:leads.filter(l=>!['won','lost'].includes(l.stage)).reduce((s,l)=>s+(l.budget||0),0),avgCallSeconds:durations.length?Math.round(durations.reduce((a,b)=>a+b,0)/durations.length):0,whatsappShares:all.filter(c=>(c.whatsappMessages?.length||0)>0).length},recentCalls:callSessions.slice().sort((a,b)=>b.startedAt.localeCompare(a.startedAt)).slice(0,5),leadCount:leads.length,vehicleCount:vehicles.filter(v=>v.status==='available').length,inspectionLeads:leads.filter(l=>l.stage==='inspection').length,humanReviews:all.filter(c=>c.escalation?.status==='pending').length};
});
app.get('/api/inventory',{preHandler:adminOnly},async(req)=>{const q=String((req.query as any)?.q||'').toLowerCase();return getPublicVehicles().filter(v=>!q||(v.make+' '+v.model+' '+v.year+' '+v.color).toLowerCase().includes(q));});
app.get('/api/inventory/:id',{preHandler:adminOnly},async(req,reply)=>{const v=getVehicle((req.params as any).id);if(!v)return reply.code(404).send({error:'Vehicle not found'});const {minimumPrice,...pub}=v;return pub;});
app.post('/api/inventory',{preHandler:adminOnly},async(req,reply)=>{
  const input=z.object({make:z.string().min(1),model:z.string().min(1),year:z.number().int().min(1980).max(2100),trim:z.string().default(''),price:z.number().positive(),mileageKm:z.number().nonnegative().default(0),transmission:z.string().default('Automatic'),fuel:z.string().default('Petrol'),color:z.string(),description:z.string(),imageUrl:z.string().url().optional(),features:z.array(z.string()).default([])}).parse(req.body);
  const v={...input,id:'veh-'+randomUUID().slice(0,8),currency:'NGN',minimumPrice:Math.round(input.price*.9),status:'available' as const};vehicles.unshift(v);
  policies.push({vehicleId:v.id,askingPrice:v.price,minimumPrice:v.minimumPrice,autoAcceptAt:Math.round(v.price*.95),counterStep:100000,requiresApprovalBelow:Math.round(v.price*.85)});
  await persistBusinessState();const {minimumPrice,...pub}=v;return reply.code(201).send(pub);
});
app.patch('/api/inventory/:id',{preHandler:adminOnly},async(req,reply)=>{
  const v=vehicles.find(x=>x.id===(req.params as any).id);if(!v)return reply.code(404).send({error:'Vehicle not found'});
  const patch=z.object({price:z.number().positive().optional(),status:z.enum(['available','reserved','sold']).optional(),description:z.string().optional(),color:z.string().optional(),imageUrl:z.string().url().nullable().optional(),features:z.array(z.string()).optional(),mileageKm:z.number().nonnegative().optional(),transmission:z.string().optional(),fuel:z.string().optional(),trim:z.string().optional()}).parse(req.body);
  Object.assign(v,patch);if(patch.price){const p=policies.find(x=>x.vehicleId===v.id);if(p){p.askingPrice=patch.price;p.autoAcceptAt=Math.min(p.autoAcceptAt,patch.price);p.minimumPrice=Math.min(p.minimumPrice,p.autoAcceptAt);}}
  await persistBusinessState();const {minimumPrice,...pub}=v;return pub;
});
app.get('/api/leads',{preHandler:adminOnly},async()=>leads);
app.patch('/api/leads/:id',{preHandler:adminOnly},async(req,reply)=>{const l=leads.find(x=>x.id===(req.params as any).id);if(!l)return reply.code(404).send({error:'Lead not found'});const patch=z.object({stage:z.enum(['new','contacted','qualified','inspection','won','lost']).optional(),notes:z.string().optional(),budget:z.number().nonnegative().optional(),whatsapp:z.string().optional()}).parse(req.body);Object.assign(l,patch);l.lastContactAt=now();await persistBusinessState();return l;});
app.get('/api/policies',{preHandler:adminOnly},async()=>policies.map(p=>({vehicleId:p.vehicleId,askingPrice:p.askingPrice,minimumPrice:p.minimumPrice,autoAcceptAt:p.autoAcceptAt,requiresApprovalBelow:p.requiresApprovalBelow})));
app.patch('/api/policies/:vehicleId',{preHandler:adminOnly},async(req,reply)=>{
  const p=policies.find(x=>x.vehicleId===(req.params as any).vehicleId);if(!p)return reply.code(404).send({error:'Policy not found'});
  const patch=z.object({askingPrice:z.number().positive().optional(),minimumPrice:z.number().positive().optional(),autoAcceptAt:z.number().positive().optional(),counterStep:z.number().positive().optional(),requiresApprovalBelow:z.number().positive().optional()}).parse(req.body);
  const next={...p,...patch};if(next.requiresApprovalBelow>next.minimumPrice||next.minimumPrice>next.autoAcceptAt||next.autoAcceptAt>next.askingPrice)return reply.code(400).send({error:'Policy thresholds must satisfy escalation floor ≤ private minimum ≤ auto-accept ≤ asking price.'});
  Object.assign(p,patch);await persistBusinessState();return {vehicleId:p.vehicleId,askingPrice:p.askingPrice,autoAcceptAt:p.autoAcceptAt,requiresApprovalBelow:p.requiresApprovalBelow};
});
app.post('/api/negotiate',{preHandler:adminOnly},async(req)=>{const i=z.object({vehicleId:z.string(),amount:z.number().positive(),conversationId:z.string().default('dashboard-sim')}).parse(req.body);return offer(i.amount,i.vehicleId);});
app.get('/api/calls',{preHandler:adminOnly},async()=>conversations.list().filter(c=>c.id.startsWith('CALL-')||c.id.startsWith('KOIN-')).sort((a,b)=>b.startedAt.localeCompare(a.startedAt)));
app.get('/api/conversations',{preHandler:adminOnly},async()=>conversations.list().slice().sort((a,b)=>b.startedAt.localeCompare(a.startedAt)));
app.get('/api/conversations/:id',{preHandler:adminOnly},async(req,reply)=>{const c=conversations.get((req.params as any).id);if(!c)return reply.code(404).send({error:'Conversation not found'});return c;});
app.post('/api/conversations/:id/complete',{preHandler:adminOnly},async(req,reply)=>{const id=(req.params as any).id;const c=conversations.get(id);if(!c)return reply.code(404).send({error:'Conversation not found'});if(c.status!=='completed'){conversations.finish(id,'completed');conversations.append(id,{id:randomUUID(),role:'system',text:'Browser voice simulator session ended by the seller.',channel:'system',createdAt:now()});await conversations.flush();}return {completed:true,conversationId:id};});
app.get('/api/escalations',{preHandler:adminOnly},async()=>conversations.list().filter(c=>c.escalation?.status==='pending').sort((a,b)=>b.escalation!.createdAt.localeCompare(a.escalation!.createdAt)));
app.patch('/api/conversations/:id/escalation',{preHandler:adminOnly},async(req,reply)=>{const id=(req.params as any).id;const c=conversations.get(id);if(!c)return reply.code(404).send({error:'Conversation not found'});const input=z.object({status:z.literal('resolved')}).parse(req.body);conversations.resolveHuman(id);conversations.append(id,{id:randomUUID(),role:'system',text:'Seller escalation marked resolved by an administrator.',channel:'system',createdAt:now()});await conversations.flush();await syncLead(c,'Seller review');return c.escalation;});
app.get('/api/inspections',{preHandler:adminOnly},async()=>conversations.list().filter(c=>['requested','confirmed'].includes(c.inspectionRequest?.status||'')).sort((a,b)=>b.inspectionRequest!.createdAt.localeCompare(a.inspectionRequest!.createdAt)));
app.patch('/api/conversations/:id/inspection',{preHandler:adminOnly},async(req,reply)=>{const id=(req.params as any).id;const c=conversations.get(id);if(!c||!c.inspectionRequest)return reply.code(404).send({error:'Inspection request not found'});const input=z.object({status:z.enum(['confirmed','declined'])}).parse(req.body);conversations.updateInspection(id,input.status);conversations.append(id,{id:randomUUID(),role:'system',text:'Inspection request '+input.status+' by the dealership.',channel:'system',createdAt:now()});await conversations.flush();await syncLead(c,'Inspection update');return c.inspectionRequest;});
app.post('/api/demo/conversation',{preHandler:adminOnly},async(req)=>{const input=z.object({caller:z.string().default('+2348000000000')}).parse(req.body||{});const c=conversations.create('KOIN-'+randomUUID().slice(0,8).toUpperCase(),input.caller);conversations.append(c.id,{id:randomUUID(),role:'agent',text:process.env.AGENT_GREETING||'Hello! Thanks for calling Koin Motors. What vehicle can I help you find today?',channel:'voice',createdAt:now()});await conversations.flush();return c;});
app.post('/api/demo/message',{preHandler:adminOnly},async(req)=>processDemoTurn(z.object({conversationId:z.string(),text:z.string().min(1),whatsapp:z.string().optional(),consent:z.boolean().optional()}).parse(req.body)));

app.post('/twilio/voice',async(req,reply)=>{
  if(!validTwilio(req))return reply.code(403).send('Invalid Twilio signature');
  if(process.env.TWILIO_CONVERSATION_RELAY_ENABLED!=='true')return reply.code(503).send('Twilio Conversation Relay is not enabled.');
  const body=req.body as any,callSid=body?.CallSid;if(!callSid)return reply.code(400).send('Missing CallSid');
  const id='CALL-'+callSid;conversations.create(id,body?.From||'unknown');conversations.append(id,{id:randomUUID(),role:'agent',text:process.env.AGENT_GREETING||'Hello, thanks for calling Koin Motors. What vehicle are you interested in?',channel:'voice',createdAt:now()});await conversations.flush();
  const wsBase=publicWs||(publicApi?publicApi.replace(/^https:/,'wss:').replace(/^http:/,'ws:'):'');
  if(!wsBase)return reply.code(503).send('Set PUBLIC_API_URL or PUBLIC_WS_URL to the public deployment.');
  const actionBase=publicApi||(String(req.headers['x-forwarded-proto']||'https')+'://'+String(req.headers['x-forwarded-host']||req.headers.host));const action=actionBase+'/twilio/connect/action';
  const greeting=xml(process.env.AGENT_GREETING||'Hello, thanks for calling Koin Motors. What vehicle are you interested in?');
  const sttLanguage=process.env.TWILIO_TRANSCRIPTION_LANGUAGE||'en-US';const ttsLanguage=process.env.TWILIO_TTS_LANGUAGE||sttLanguage;
  const languageAttrs=' transcriptionLanguage="'+xml(sttLanguage)+'" ttsLanguage="'+xml(ttsLanguage)+'"'+(process.env.TWILIO_TRANSCRIPTION_PROVIDER?' transcriptionProvider="'+xml(process.env.TWILIO_TRANSCRIPTION_PROVIDER)+'"':'')+(process.env.TWILIO_TTS_PROVIDER?' ttsProvider="'+xml(process.env.TWILIO_TTS_PROVIDER)+'"':'')+(process.env.TWILIO_SPEECH_MODEL?' speechModel="'+xml(process.env.TWILIO_SPEECH_MODEL)+'"':'')+(process.env.TWILIO_VOICE?' voice="'+xml(process.env.TWILIO_VOICE)+'"':'');
  const twiml='<?xml version="1.0" encoding="UTF-8"?><Response><Connect action="'+action+'" method="POST"><ConversationRelay url="'+wsBase+'/twilio/relay" welcomeGreeting="'+greeting+'"'+languageAttrs+' applicationReconnect="true" echoPromptFiltering="true" interruptible="speech" dtmfDetection="true"><Parameter name="conversationId" value="'+xml(id)+'"/></ConversationRelay></Connect></Response>';
  return reply.type('text/xml').send(twiml);
});
app.post('/twilio/voice/status',async(req,reply)=>{
  if(!validTwilio(req))return reply.code(403).send('Invalid Twilio signature');
  const body=req.body as any;const callSid=String(body?.CallSid||'');const status=String(body?.CallStatus||'').toLowerCase();
  if(callSid&&['completed','busy','failed','no-answer','canceled'].includes(status)){
    const id='CALL-'+callSid;let c=conversations.get(id);if(!c)c=conversations.create(id,body?.From||'unknown');
    if(c.status!=='completed'){
      conversations.finish(id,'completed');
      conversations.append(id,{id:randomUUID(),role:'system',text:'Phone call ended with status: '+status+(body?.CallDuration?' after '+body.CallDuration+' seconds.':'.'),channel:'system',createdAt:now()});
      await conversations.flush();
    }
  }
  return reply.code(204).send();
});
app.post('/twilio/connect/action',async(req,reply)=>{
  if(!validTwilio(req))return reply.code(403).send('Invalid Twilio signature');
  const callSid=(req.body as any)?.CallSid;if(callSid){conversations.finish('CALL-'+callSid,'completed');await conversations.flush();}
  return reply.type('text/xml').send('<Response><Hangup/></Response>');
});
app.get('/twilio/relay',{websocket:true,preValidation:async(req:any,reply:any)=>{if(!validTwilio(req,true))return reply.code(403).send('Invalid Twilio signature');}},(socket,request)=>{
  let id=String((request.query as any)?.conversationId||'');let caller='unknown';let chain=Promise.resolve();
  const speak=(text:string)=>{if(socket.readyState===1)socket.send(JSON.stringify({type:'text',token:text,last:true,interruptible:true}));};
  const handle=async(raw:any)=>{
    const event=JSON.parse(raw.toString());
    if(event.type==='setup'){
      caller=event.from||caller;id=String(event.customParameters?.conversationId||id||(event.callSid?'CALL-'+event.callSid:''));
      if(!id)throw new Error('Conversation Relay setup did not include a call reference.');
      const c=conversations.get(id);if(c)c.caller=caller;else conversations.create(id,caller);
      await conversations.flush();app.log.info({conversationId:id,connectionType:event.connectionType||'initial'},'Conversation Relay connected');return;
    }
    if(event.type==='prompt'){if(event.last===false)return;const text=String(event.voicePrompt||event.text||'').trim();if(!text)return;const result=await processVoiceTurn(id,text,event.lang,speak);speak(result.response);return;}
    if(event.type==='interrupt'){conversations.interruptLastAgentMessage(id,String(event.utteranceUntilInterrupt||''));await conversations.flush();return;}
    if(event.type==='error'){app.log.error({conversationId:id,description:event.description},'Conversation Relay error');return;}
    if(event.type==='dtmf'){app.log.info({conversationId:id,digit:event.digit},'Conversation Relay DTMF');}
  };
  socket.on('message',(raw:any)=>{chain=chain.then(()=>handle(raw)).catch(async error=>{app.log.error({error,conversationId:id},'Conversation Relay turn failed');speak('Sorry, I had trouble with that. The call is still active. Could you say that again?');try{await conversations.flush();}catch(persistError){app.log.error(persistError,'Conversation persistence failed');}});});
  socket.on('close',()=>app.log.info({conversationId:id},'Conversation Relay socket closed; Connect action tracks call completion'));
});
app.post('/twilio/whatsapp/inbound',async(req,reply)=>{
  if(!validTwilio(req))return reply.code(403).send('Invalid Twilio signature');
  const body=req.body as any,from=String(body?.From||'').replace(/^whatsapp:/i,''),text=String(body?.Body||'').trim();
  if(!from||!text)return reply.type('text/xml').send('<Response/>');
  let c=conversations.findByWhatsApp(from);if(!c)c=conversations.create('WA-'+(body?.MessageSid||randomUUID()),from);else conversations.reopen(c.id);
  conversations.append(c.id,{id:randomUUID(),role:'buyer',text,channel:'whatsapp',createdAt:now()});
  const match=vehicleFrom(text);if(match)conversations.attachVehicle(c.id,match.id);
  const intent=classifyIntent(text);let response:string|undefined;
  if(intent.isOffer&&intent.amount&&c.vehicleId){const d=offer(intent.amount,c.vehicleId);if(d.action==='escalate')conversations.flagHuman(c.id,d.reason);conversations.append(c.id,{id:randomUUID(),role:'system',text:'Seller policy decision: '+d.action+'. '+d.reason+(d.counterOffer?(' Counter-offer: '+d.counterOffer+'.'):''),channel:'system',createdAt:now()});response=decisionReply(d);}
  if(intent.kind==='send_whatsapp'&&c.vehicleId){
    try{
      conversations.setWhatsAppHandoff(c.id,{vehicleId:c.vehicleId,to:from,consentRequested:true,consentedAt:now()});
      const sent=await sendWhatsApp({conversationId:c.id,vehicleId:c.vehicleId,to:from,consent:true});
      conversations.append(c.id,{id:randomUUID(),role:'system',text:'Buyer requested vehicle media on WhatsApp. Message submitted with status: '+sent.status+'. SID: '+(sent.sid||'demo'),channel:'system',createdAt:now()});
      conversations.setWhatsAppHandoff(c.id,undefined);
      response=appendResponse(response,sent.status==='demo_queued'?'The local demo prepared the vehicle details.':'I have submitted the vehicle photos and details. Current status: '+sent.status+'.');
    }catch(error){response=appendResponse(response,'I could not send the vehicle details right now. '+(error instanceof Error?error.message:'Please try again.'));}
  }else if(intent.kind==='send_whatsapp')response=appendResponse(response,'Which vehicle would you like me to send? Tell me the make or model and I will find it.');
  else if(!response)response=inspectionTurn(c.id,text,c)||await agent.respond(text,contextFor(c.id));
  if(!response)response='I could not complete that request just now. Please try again.';
  conversations.append(c.id,{id:randomUUID(),role:'agent',text:response,channel:'whatsapp',createdAt:now()});
  try{const sent=await sendWhatsAppText(from,response);conversations.attachWhatsApp(c.id,from,sent.status,sent.sid);}
  catch(error){app.log.error({error,conversationId:c.id},'WhatsApp reply failed');conversations.append(c.id,{id:randomUUID(),role:'system',text:'WhatsApp reply could not be sent. The inbound message remains in the conversation history.',channel:'system',createdAt:now()});}
  await syncLead(c,'WhatsApp',intent.isOffer?intent.amount:undefined);await conversations.flush();return reply.type('text/xml').send('<Response/>');
});
app.post('/twilio/whatsapp/status',async(req,reply)=>{
  if(!validTwilio(req,false,process.env.TWILIO_STATUS_CALLBACK_URL))return reply.code(403).send('Invalid Twilio signature');
  const body=req.body as any,sid=String(body?.MessageSid||body?.SmsSid||''),status=String(body?.EventType||body?.MessageStatus||body?.SmsStatus||'unknown').toLowerCase();
  const updated=sid?conversations.updateDelivery(sid,status):undefined;if(updated)conversations.append(updated.id,{id:randomUUID(),role:'system',text:'WhatsApp delivery update: '+status+'. SID: '+sid,channel:'system',createdAt:now()});await conversations.flush();
  return {received:true,status,conversationId:updated?.id};
});
app.post('/api/whatsapp/send',{preHandler:adminOnly},async(req)=>sendWhatsApp(req.body));

const port=Number(process.env.PORT||4000);
if(!adminCredentialsConfigured())throw new Error('Configure KOIN_ADMIN_EMAIL, KOIN_ADMIN_PASSWORD and a 32+ character JWT_SECRET before starting Koin.');
if(!demoMode){
  if(!process.env.GEMINI_API_KEY)throw new Error('Production mode requires GEMINI_API_KEY.');
  if(!isDatabaseConnected())throw new Error('Production mode requires Supabase credentials.');
  if(!process.env.WEB_ORIGIN||process.env.WEB_ORIGIN.split(',').some(origin=>origin.includes('localhost')))throw new Error('Production mode requires WEB_ORIGIN to contain the deployed dashboard origin(s).');
  if(!process.env.TWILIO_ACCOUNT_SID||!process.env.TWILIO_AUTH_TOKEN||!process.env.TWILIO_WHATSAPP_FROM||!process.env.TWILIO_MESSAGING_SERVICE_SID||!process.env.TWILIO_WHATSAPP_CONTENT_SID||!process.env.TWILIO_WHATSAPP_TEXT_CONTENT_SID||!(process.env.TWILIO_WHATSAPP_MEDIA_BASE_URL||'').startsWith('https://')||!publicApi.startsWith('https://')||!publicWs.startsWith('wss://')||process.env.TWILIO_CONVERSATION_RELAY_ENABLED!=='true'||process.env.TWILIO_WEBHOOK_VALIDATE==='false')throw new Error('Production mode requires Twilio credentials, a WhatsApp sender and Messaging Service, approved media and text Content templates, public HTTPS/WSS URLs, Conversation Relay enabled and webhook signature validation.');
  if(!process.env.TWILIO_PHONE_NUMBER&&process.env.TWILIO_AUTO_CONFIGURE_NUMBER!=='false')throw new Error('Set TWILIO_PHONE_NUMBER for automatic inbound webhook configuration, or set TWILIO_AUTO_CONFIGURE_NUMBER=false and configure the webhook manually.');
  if(process.env.TWILIO_TRANSCRIPTION_LANGUAGE==='multi'&&(process.env.TWILIO_TRANSCRIPTION_PROVIDER!=='Deepgram'||process.env.TWILIO_TTS_PROVIDER!=='ElevenLabs'))throw new Error('Conversation Relay multi-language detection requires Deepgram transcription and ElevenLabs text-to-speech.');
}
await initializeServices();
const twilioNumberSetup=await configureTwilioNumber();if(twilioNumberSetup.voiceConfigured)app.log.info({voiceUrl:twilioNumberSetup.voiceUrl},'Twilio inbound Voice webhook configured');if(twilioNumberSetup.whatsappInboundConfigured)app.log.info('Twilio WhatsApp inbound webhook configured');
await app.listen({port,host:process.env.HOST||'0.0.0.0'});
