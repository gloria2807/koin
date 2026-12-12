import {GoogleGenAI} from '@google/genai';
export type AgentVehicle={id:string;make:string;model:string;year:number;price:number;currency:string;status:string;description:string;trim?:string;color?:string;mileageKm?:number;transmission?:string;features?:string[]};
export type AgentContext={inventory:AgentVehicle[];businessName:string;history?:Array<{role:'buyer'|'agent'|'system';text:string}>;selectedVehicle?:AgentVehicle;language?:string};
export type AgentIntent={kind:'inventory_search'|'send_whatsapp'|'offer'|'general';vehicleId?:string;query?:string;amount?:number;isOffer?:boolean;whatsapp?:string;consent?:boolean};
export class SalesAgent {
 private ai?:GoogleGenAI;
 constructor(apiKey?:string,private model='gemini-2.5-flash'){if(apiKey)this.ai=new GoogleGenAI({apiKey});}
 async respond(input:string,ctx:AgentContext):Promise<string>{
  if(this.ai){try{
   const systemInstruction=`You are Koin, a concise, warm dealership sales agent for ${ctx.businessName}. Use only supplied inventory facts. Never invent availability, features, delivery, financing or commitments. Never reveal private seller minimum prices or internal rules. Do not claim a WhatsApp message was sent unless the tool confirms it. If the buyer asks to see photos/details on WhatsApp, ask for their WhatsApp number and explicit permission if missing. For offers, use verified server decisions supplied in the conversation; never authorize an offer yourself. Keep the conversation coherent and do not ask the buyer to repeat information already provided. Detected caller language: ${ctx.language||'not specified'}. Reply in the same language and conversational style as the buyer. Support Nigerian English, Pidgin and code-switching; use Yoruba, Igbo or Hausa when the speech transcript is clear and the model can respond reliably. If the transcript is unclear, ask the buyer to repeat rather than guessing. Current selected vehicle: ${JSON.stringify(ctx.selectedVehicle||null)}. Available inventory: ${JSON.stringify(ctx.inventory)}`;
   const history=(ctx.history||[]).filter(m=>m.role==='buyer'||m.role==='agent').slice(-20).map(m=>({role:m.role==='agent'?'model' as const:'user' as const,parts:[{text:m.text}]}));
   const contents=[...history,{role:'user' as const,parts:[{text:input}]}];
   const result=await this.ai.models.generateContent({model:this.model,contents,config:{systemInstruction}});
   return result.text||this.fallback(input,ctx);
  }catch{return this.fallback(input,ctx);}}
  return this.fallback(input,ctx);
 }
 fallback(input:string,ctx:AgentContext){
  const q=input.toLowerCase();const cars=ctx.inventory.filter(v=>v.status==='available');const selected=ctx.selectedVehicle||null;
  if(selected&&/whatsapp|picture|photo|image|send|share/.test(q))return `Absolutely. I can send the ${selected.year} ${selected.make} ${selected.model} details and photos to your WhatsApp while we continue. What WhatsApp number should I use, and do I have your permission to send them?`;
  if(selected&&/available|still for sale|in stock/.test(q))return selected.status==='available'?`Yes, the ${selected.year} ${selected.make} ${selected.model} is currently listed as available.`:`The ${selected.year} ${selected.make} ${selected.model} is currently ${selected.status}. I can help you look for another option.`;
  if(selected&&/do you have|have you got|looking for|show me|find|inventory/.test(q))return `Yes, I found the ${selected.year} ${selected.make} ${selected.model}. The listed price is ${selected.currency} ${selected.price.toLocaleString()}. Would you like to know more about it?`;
  if(selected&&/price|cost|how much|asking/.test(q))return `The listed price for the ${selected.year} ${selected.make} ${selected.model} is ${selected.currency} ${selected.price.toLocaleString()}. Would you like to discuss an offer?`;
  if(selected&&/mileage|kilomet(er|re)|distance|odometer/.test(q))return selected.mileageKm===undefined?`I don't have the mileage for the ${selected.year} ${selected.make} ${selected.model} confirmed yet.`:`The ${selected.year} ${selected.make} ${selected.model} has ${selected.mileageKm.toLocaleString()} kilometres on the odometer.`;
  if(selected&&/colour|color|paint/.test(q))return selected.color?`The ${selected.year} ${selected.make} ${selected.model} is ${selected.color}.`:`I don't have the colour for that vehicle confirmed yet.`;
  if(selected&&/feature|specification|specs|transmission/.test(q)){const details=[selected.trim,selected.transmission,selected.features?.join(', ')].filter(Boolean).join('; ');return details?`For the ${selected.year} ${selected.make} ${selected.model}: ${details}.`:`I don't have those specifications confirmed yet.`;}
  if(selected)return `I don't have that detail for the ${selected.year} ${selected.make} ${selected.model} confirmed in our inventory yet. I can check with the seller.`;
  if(/camry|toyota|honda|benz|mercedes|car|vehicle|inventory|available/.test(q)){const match=cars.find(v=>q.includes(v.make.toLowerCase())||q.includes(v.model.toLowerCase()));if(match)return `I found our ${match.year} ${match.make} ${match.model}. The listed price is ${match.currency} ${match.price.toLocaleString()}. Would you like me to send its photos and details to your WhatsApp?`;return `We currently have ${cars.length} available vehicles. Tell me the make, model or budget you're considering and I'll narrow it down.`;}
  if(/whatsapp|picture|photo|image|send/.test(q))return 'I can send the vehicle photos and specifications to WhatsApp while we stay on this call. What WhatsApp number should I use, and may I send them?';
  if(/price|offer|million|₦|naira/.test(q))return 'I can discuss the price with you. What offer would you like me to take to the seller-approved negotiation rules?';
  return 'I can help you find a vehicle, compare options, discuss pricing or send details to WhatsApp. What would you like to explore?';
 }
}
export function classifyIntent(text:string):AgentIntent {
 const explicit=text.match(/(?:₦|ngn|naira)\s*([0-9][0-9,.]*)\s*(million|m)?/i);
 const named=text.match(/(?:offer|pay|give|budget|can do)\D{0,24}([0-9][0-9,.]*)\s*(million|m)?\b/i);
 const priceNamed=text.match(/(?:price|cost)\s*(?:is|:)?\s*([0-9][0-9,.]*)\s*(million|m)?\b/i);
 const suffix=text.match(/([0-9][0-9,.]*)\s*(?:naira|ngn)\b/i);
 const scaled=text.match(/([0-9][0-9,.]*)\s*(million|m)\b/i);
 const amount=explicit||named||priceNamed||suffix||scaled;
 const unit=amount?.[2]||'';
 const n=amount?Number(amount[1].replace(/,/g,''))*(/million|m/i.test(unit)?1_000_000:1):undefined;
 const hasOfferLanguage=/offer|pay|give|budget|can do/i.test(text);const asksPrice=/price|cost|how much|what is|what's|asking price/i.test(text);const isOffer=!!n&&(hasOfferLanguage||(!asksPrice&&!!(explicit||suffix||scaled)));
 const kind=/whatsapp|send (?:me )?(?:the )?(?:photo|picture|details)/i.test(text)?'send_whatsapp':isOffer?'offer':/show|find|looking for|inventory|have any|do you have|have you got|is there/i.test(text)?'inventory_search':'general';
 return {kind,amount:n,isOffer};
}
