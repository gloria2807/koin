import twilio from 'twilio';
import {createDatabase} from '@koin/database';
import {MessageRequestSchema} from '@koin/contracts';
import type {Conversation} from '@koin/contracts';
import {SalesAgent} from '@koin/agent-core';
import {evaluateOffer} from '@koin/negotiation';
import {vehicles,policies,leads} from './data.js';
import {ConversationStore} from '@koin/channel-orchestrator';

const db=createDatabase(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY);
export const conversations=new ConversationStore();
export const agent=new SalesAgent(process.env.GEMINI_API_KEY,process.env.GEMINI_MODEL||'gemini-2.5-flash');

function replaceArray<T>(target:T[],source:T[]){target.splice(0,target.length,...source);}
export async function initializeServices(){
  if(!db){
    if(process.env.DEMO_MODE==='false')throw new Error('Production mode requires SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.');
    await conversations.initialize();
    return;
  }
  const state=await db.from('koin_state').select('payload').eq('id','default').maybeSingle();
  if(state.error)throw new Error(`Could not load Koin business data from Supabase: ${state.error.message}`);
  if(state.data?.payload){
    const payload=state.data.payload as {vehicles?:typeof vehicles;leads?:typeof leads;policies?:typeof policies};
    if(payload.vehicles)replaceArray(vehicles,payload.vehicles);
    if(payload.leads)replaceArray(leads,payload.leads);
    if(payload.policies)replaceArray(policies,payload.policies);
  }else{
    const seeded=await db.from('koin_state').upsert({id:'default',payload:{vehicles,leads,policies},updated_at:new Date().toISOString()},{onConflict:'id'});
    if(seeded.error)throw new Error(`Could not initialize Koin business data: ${seeded.error.message}`);
  }
  await conversations.initialize({
    async load(){
      const result=await db!.from('koin_conversations').select('payload').order('updated_at',{ascending:false}).limit(500);
      if(result.error)throw new Error(`Could not restore conversations: ${result.error.message}`);
      return (result.data||[]).map(row=>row.payload as Conversation);
    },
    async save(conversation){
      const result=await db!.from('koin_conversations').upsert({id:conversation.id,payload:conversation,updated_at:new Date().toISOString()},{onConflict:'id'});
      if(result.error)throw new Error(`Could not persist conversation ${conversation.id}: ${result.error.message}`);
    }
  });
}
export async function persistBusinessState(){
  if(!db)return;
  const result=await db.from('koin_state').upsert({id:'default',payload:{vehicles,leads,policies},updated_at:new Date().toISOString()},{onConflict:'id'});
  if(result.error)throw new Error(`Could not save Koin business data: ${result.error.message}`);
}
export function getVehicle(id:string){return vehicles.find(v=>v.id===id);}
export function getPublicVehicles(){return vehicles.map(({minimumPrice,...v})=>v);}
export function offer(amount:number,vehicleId:string){const p=policies.find(x=>x.vehicleId===vehicleId);if(!p)throw new Error('No negotiation policy configured');return evaluateOffer(amount,p);}

function normalizeWhatsAppNumber(value:string){
  const number=value.replace(/^whatsapp:/i,'').replace(/[\s().-]/g,'');
  if(!/^\+[1-9]\d{7,14}$/.test(number))throw new Error('Enter the WhatsApp number in international format, for example +2348012345678.');
  return number;
}
function whatsappFrom(){
  const from=process.env.TWILIO_WHATSAPP_FROM;
  if(!from)throw new Error('TWILIO_WHATSAPP_FROM is not configured.');
  return from.startsWith('whatsapp:')?from:`whatsapp:${from}`;
}
function twilioClient(){
  const sid=process.env.TWILIO_ACCOUNT_SID,token=process.env.TWILIO_AUTH_TOKEN;
  if(!sid||!token)throw new Error('Twilio account credentials are not configured.');
  return twilio(sid,token);
}
function liveWhatsAppEnabled(){return process.env.DEMO_MODE==='false'||process.env.TWILIO_LIVE_SEND==='true';}
function statusCallbackUrl(){
  if(process.env.TWILIO_STATUS_CALLBACK_URL)return process.env.TWILIO_STATUS_CALLBACK_URL;
  const base=process.env.PUBLIC_API_URL;
  return base?base.replace(/\/$/,'')+'/twilio/whatsapp/status':undefined;
}
export async function sendWhatsApp(raw:unknown){
  const req=MessageRequestSchema.parse(raw);
  const vehicle=getVehicle(req.vehicleId);
  if(!vehicle||vehicle.status!=='available')throw new Error('Vehicle is unavailable.');
  if(!conversations.get(req.conversationId))throw new Error('Conversation not found.');
  const to=normalizeWhatsAppNumber(req.to);
  if(!liveWhatsAppEnabled()){
    conversations.attachWhatsApp(req.conversationId,to,'demo_queued');
    return {status:'demo_queued',to,conversationId:req.conversationId,body:`Koin demo: ${vehicle.year} ${vehicle.make} ${vehicle.model} ${vehicle.trim}\nPrice: ${vehicle.currency} ${vehicle.price.toLocaleString()}\n${vehicle.description}`,mediaUrl:vehicle.imageUrl};
  }
  const body=`${vehicle.year} ${vehicle.make} ${vehicle.model} ${vehicle.trim}\nPrice: ${vehicle.currency} ${vehicle.price.toLocaleString()}\nMileage: ${vehicle.mileageKm.toLocaleString()} km\nTransmission: ${vehicle.transmission}\nColour: ${vehicle.color}\n\n${vehicle.description}\n\nReply here if you'd like to arrange an inspection.`;
  const callback=statusCallbackUrl();
  const mediaTemplate=process.env.TWILIO_WHATSAPP_CONTENT_SID;const textTemplate=process.env.TWILIO_WHATSAPP_TEXT_CONTENT_SID;const messagingServiceSid=process.env.TWILIO_MESSAGING_SERVICE_SID;
  const mediaBase=(process.env.TWILIO_WHATSAPP_MEDIA_BASE_URL||'').replace(/\/$/,'');
  const imagePath=vehicle.imageUrl&&mediaBase&&vehicle.imageUrl.startsWith(mediaBase+'/')?vehicle.imageUrl.slice(mediaBase.length+1):undefined;
  if(process.env.DEMO_MODE==='false'&&vehicle.imageUrl&&!imagePath)throw new Error('This vehicle image must be hosted under TWILIO_WHATSAPP_MEDIA_BASE_URL to use the approved WhatsApp media template.');
  const useMediaTemplate=!!(imagePath&&mediaTemplate&&messagingServiceSid);const contentSid=useMediaTemplate?mediaTemplate:(!vehicle.imageUrl&&messagingServiceSid?textTemplate:undefined);
  const vehicleName=vehicle.year+' '+vehicle.make+' '+vehicle.model+' '+vehicle.trim;const price=vehicle.currency+' '+vehicle.price.toLocaleString();
  const contentVariables=useMediaTemplate?{"1":imagePath!,"2":vehicleName,"3":price,"4":vehicle.description.slice(0,300)}:{"1":vehicleName,"2":price,"3":vehicle.description.slice(0,300)};
  const message=await twilioClient().messages.create({from:whatsappFrom(),to:`whatsapp:${to}`,...(contentSid?{contentSid,contentVariables:JSON.stringify(contentVariables),messagingServiceSid}:{body,...(vehicle.imageUrl?{mediaUrl:[vehicle.imageUrl]}:{})}),...(callback?{statusCallback:callback}:{})});
  conversations.attachWhatsApp(req.conversationId,to,message.status||'queued',message.sid);
  return {status:message.status||'queued',sid:message.sid,to,conversationId:req.conversationId};
}
export async function sendWhatsAppText(toRaw:string,body:string){
  const to=normalizeWhatsAppNumber(toRaw);
  if(!liveWhatsAppEnabled())return {status:'demo_queued',to};
  const callback=statusCallbackUrl();
  const message=await twilioClient().messages.create({from:whatsappFrom(),to:`whatsapp:${to}`,body,...(process.env.TWILIO_MESSAGING_SERVICE_SID?{messagingServiceSid:process.env.TWILIO_MESSAGING_SERVICE_SID}:{}),...(callback?{statusCallback:callback}:{})});
  return {status:message.status||'queued',sid:message.sid,to};
}
export async function configureTwilioNumber():Promise<{voiceConfigured:boolean;voiceUrl?:string;whatsappInboundConfigured:boolean}>{
  const phone=process.env.TWILIO_PHONE_NUMBER;
  const autoVoice=process.env.TWILIO_AUTO_CONFIGURE_NUMBER!=='false';
  const messagingServiceSid=process.env.TWILIO_MESSAGING_SERVICE_SID;
  if((!phone||!autoVoice)&&!messagingServiceSid)return {voiceConfigured:false,whatsappInboundConfigured:false};
  const base=(process.env.PUBLIC_API_URL||'').replace(/\/$/,'');
  if(!base){if(process.env.DEMO_MODE!=='false')return {voiceConfigured:false,whatsappInboundConfigured:false};throw new Error('PUBLIC_API_URL is required for automatic Twilio webhook configuration.');}
  const client=twilioClient();
  let voiceConfigured=false;let voiceUrl:string|undefined;
  if(phone&&autoVoice){
    const matches=await client.incomingPhoneNumbers.list({phoneNumber:phone,limit:1});
    const number=matches[0];
    if(!number)throw new Error('TWILIO_PHONE_NUMBER was not found in the configured Twilio account.');
    voiceUrl=base+'/twilio/voice';
    const statusUrl=base+'/twilio/voice/status';
    await client.incomingPhoneNumbers(number.sid).update({voiceUrl,voiceMethod:'POST',statusCallback:statusUrl,statusCallbackMethod:'POST'});
    voiceConfigured=true;
  }
  let whatsappInboundConfigured=false;
  if(messagingServiceSid){
    await client.messaging.v1.services(messagingServiceSid).update({inboundRequestUrl:base+'/twilio/whatsapp/inbound',inboundMethod:'POST',useInboundWebhookOnNumber:false});
    whatsappInboundConfigured=true;
  }
  return {voiceConfigured,voiceUrl,whatsappInboundConfigured};
}
export function isDatabaseConnected(){return !!db;}
export {leads};
