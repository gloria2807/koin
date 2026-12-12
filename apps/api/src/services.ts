import twilio from 'twilio';
import {MessageRequestSchema} from '@koin/contracts';
import {SalesAgent} from '@koin/agent-core';
import {evaluateOffer} from '@koin/negotiation';
import {vehicles,policies,leads} from './data.js';
import {ConversationStore} from '@koin/channel-orchestrator';
export const conversations=new ConversationStore();
export const agent=new SalesAgent(process.env.GEMINI_API_KEY,process.env.GEMINI_MODEL||'gemini-2.5-flash');
export function getVehicle(id:string){return vehicles.find(v=>v.id===id);}
export function getPublicVehicles(){return vehicles.map(({minimumPrice,...v})=>v);}
export function offer(amount:number,vehicleId:string){const p=policies.find(x=>x.vehicleId===vehicleId);if(!p)throw new Error('No negotiation policy configured');return evaluateOffer(amount,p);}
export async function sendWhatsApp(raw:unknown){const req=MessageRequestSchema.parse(raw);const vehicle=getVehicle(req.vehicleId);if(!vehicle||vehicle.status!=='available')throw new Error('Vehicle is unavailable');
 const sid=process.env.TWILIO_ACCOUNT_SID,token=process.env.TWILIO_AUTH_TOKEN,from=process.env.TWILIO_WHATSAPP_FROM;
 if(!sid||!token||!from){conversations.attachWhatsApp(req.conversationId,req.to,'demo_queued');return {status:'demo_queued',to:req.to,conversationId:req.conversationId,body:`Koin demo: ${vehicle.year} ${vehicle.make} ${vehicle.model} ${vehicle.trim}
Price: ${vehicle.currency} ${vehicle.price.toLocaleString()}
${vehicle.description}`,mediaUrl:vehicle.imageUrl};}
 const client=twilio(sid,token);const body=`${vehicle.year} ${vehicle.make} ${vehicle.model} ${vehicle.trim}
Price: ${vehicle.currency} ${vehicle.price.toLocaleString()}
Mileage: ${vehicle.mileageKm.toLocaleString()} km
Transmission: ${vehicle.transmission}
Colour: ${vehicle.color}

${vehicle.description}

Reply here if you'd like to arrange an inspection.`;
 const callback=process.env.TWILIO_STATUS_CALLBACK_URL;const msg=await client.messages.create({from,to:`whatsapp:${req.to.replace(/^whatsapp:/,'')}`,body,...(vehicle.imageUrl?{mediaUrl:[vehicle.imageUrl]}:{}),...(callback?{statusCallback:callback}:{})});conversations.attachWhatsApp(req.conversationId,req.to,'sent',msg.sid);return {status:'sent',sid:msg.sid,to:req.to};
}
export {leads};
