import type {Conversation,ConversationMessage,WhatsAppHandoff} from '@koin/contracts';

export interface ConversationPersistence {
  load():Promise<Conversation[]>;
  save(conversation:Conversation):Promise<void>;
}

export class ConversationStore {
  private sessions=new Map<string,Conversation>();
  private persistence?:ConversationPersistence;
  private writes:Promise<void>=Promise.resolve();
  private persistenceError?:unknown;

  async initialize(persistence?:ConversationPersistence){
    this.persistence=persistence;
    if(!persistence)return;
    const restored=await persistence.load();
    for(const conversation of restored)this.sessions.set(conversation.id,conversation);
  }

  private persist(conversation:Conversation){
    if(!this.persistence)return;
    const snapshot=JSON.parse(JSON.stringify(conversation)) as Conversation;
    this.writes=this.writes.then(()=>this.persistence!.save(snapshot)).catch(error=>{this.persistenceError=error;});
  }

  async flush(){
    await this.writes;
    if(this.persistenceError){const error=this.persistenceError;this.persistenceError=undefined;throw error;}
  }

  create(id:string,caller:string):Conversation {
    const existing=this.sessions.get(id);
    if(existing){if(caller&&caller!=='unknown')existing.caller=caller;this.persist(existing);return existing;}
    const c:Conversation={id,caller,status:'active',startedAt:new Date().toISOString(),messages:[]};
    this.sessions.set(id,c);this.persist(c);return c;
  }
  get(id:string){return this.sessions.get(id);}
  append(id:string,message:ConversationMessage){const c=this.sessions.get(id);if(!c)throw new Error('Conversation not found');c.messages.push(message);this.persist(c);return c;}
  attachVehicle(id:string,vehicleId:string){const c=this.sessions.get(id);if(!c)throw new Error('Conversation not found');c.vehicleId=vehicleId;this.persist(c);return c;}
  setWhatsAppHandoff(id:string,handoff:WhatsAppHandoff|undefined){const c=this.sessions.get(id);if(!c)throw new Error('Conversation not found');c.whatsappHandoff=handoff;this.persist(c);return c;}
  attachWhatsApp(id:string,to:string,status:string,sid?:string){const c=this.sessions.get(id);if(!c)throw new Error('Conversation not found');c.whatsapp={to,status,sid};c.whatsappMessages??=[];c.whatsappMessages.push({to,status,sid,createdAt:new Date().toISOString(),consentedAt:c.whatsappHandoff?.consentedAt,purpose:c.whatsappHandoff?'buyer-requested vehicle details':undefined});if(c.whatsappHandoff)c.whatsappHandoff={...c.whatsappHandoff,to,status,sid};this.persist(c);return c;}
  updateDelivery(sid:string,status:string){for(const c of this.sessions.values()){const delivery=c.whatsappMessages?.find(m=>m.sid===sid);if(delivery){delivery.status=status;if(c.whatsapp?.sid===sid)c.whatsapp.status=status;if(c.whatsappHandoff?.sid===sid)c.whatsappHandoff.status=status;this.persist(c);return c;}if(c.whatsapp?.sid===sid){c.whatsapp.status=status;this.persist(c);return c;}}return undefined;}
  findByWhatsApp(to:string){const normalized=to.replace(/^whatsapp:/,'').replace(/\s/g,'');return [...this.sessions.values()].filter(c=>c.whatsapp?.to.replace(/^whatsapp:/,'').replace(/\s/g,'')===normalized).sort((a,b)=>b.startedAt.localeCompare(a.startedAt))[0];}
  interruptLastAgentMessage(id:string,heardText:string){const c=this.sessions.get(id);if(!c)throw new Error('Conversation not found');const last=c.messages[c.messages.length-1];if(last?.role==='agent'&&last.channel==='voice')c.messages.pop();if(heardText.trim())c.messages.push({id:`interrupt-${Date.now()}`,role:'agent',text:heardText.trim(),channel:'voice',createdAt:new Date().toISOString()});this.persist(c);return c;}
  setInspectionRequest(id:string,request:Conversation['inspectionRequest']|undefined){const c=this.sessions.get(id);if(!c)throw new Error('Conversation not found');c.inspectionRequest=request;this.persist(c);return c;}
  flagHuman(id:string,reason:string){const c=this.sessions.get(id);if(!c)throw new Error('Conversation not found');c.escalation={status:'pending',reason,createdAt:new Date().toISOString()};this.persist(c);return c;}
  resolveHuman(id:string){const c=this.sessions.get(id);if(!c)throw new Error('Conversation not found');if(c.escalation)c.escalation={...c.escalation,status:'resolved',resolvedAt:new Date().toISOString()};this.persist(c);return c;}
  updateInspection(id:string,status:'confirmed'|'declined'){const c=this.sessions.get(id);if(!c)throw new Error('Conversation not found');if(c.inspectionRequest)c.inspectionRequest={...c.inspectionRequest,status,confirmedAt:new Date().toISOString()};this.persist(c);return c;}
  reopen(id:string){const c=this.sessions.get(id);if(!c)return undefined;c.status='active';c.endedAt=undefined;this.persist(c);return c;}
  finish(id:string,status:'completed'|'needs_human'='completed'){const c=this.sessions.get(id);if(!c)return undefined;c.status=status;c.endedAt=new Date().toISOString();this.persist(c);return c;}
  list(){return [...this.sessions.values()];}
}
