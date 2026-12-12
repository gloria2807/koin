import type {Conversation,ConversationMessage} from '@koin/contracts';
export class ConversationStore {
 private sessions=new Map<string,Conversation>();
 create(id:string,caller:string):Conversation {const c:Conversation={id,caller,status:'active',startedAt:new Date().toISOString(),messages:[]};this.sessions.set(id,c);return c;}
 get(id:string){return this.sessions.get(id);}
 append(id:string,message:ConversationMessage){const c=this.sessions.get(id);if(!c) throw new Error('Conversation not found');c.messages.push(message);return c;}
 attachVehicle(id:string,vehicleId:string){const c=this.sessions.get(id);if(!c) throw new Error('Conversation not found');c.vehicleId=vehicleId;return c;}
 attachWhatsApp(id:string,to:string,status:string,sid?:string){const c=this.sessions.get(id);if(!c) throw new Error('Conversation not found');c.whatsapp={to,status,sid};return c;}
 updateDelivery(sid:string,status:string){for(const c of this.sessions.values()){if(c.whatsapp?.sid===sid){c.whatsapp.status=status;return c;}}return undefined;}
 list(){return [...this.sessions.values()];}
}
