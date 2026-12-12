import {describe,it,expect} from 'vitest';
import {ConversationStore} from './index.js';

describe('ConversationStore',()=>{
  it('restores a session and persists new turns',async()=>{
    const saved:any[]=[];
    const store=new ConversationStore();
    await store.initialize({async load(){return [{id:'call-1',caller:'+2348012345678',status:'active',startedAt:new Date().toISOString(),messages:[]}];},async save(c){saved.push(c);}});
    store.append('call-1',{id:'m1',role:'buyer',text:'I want a Camry',channel:'voice',createdAt:new Date().toISOString()});
    await store.flush();
    expect(store.get('call-1')?.messages).toHaveLength(1);
    expect(saved.at(-1).messages[0].text).toBe('I want a Camry');
  });
  it('tracks each WhatsApp message and later delivery callbacks',async()=>{
    const store=new ConversationStore();await store.initialize();
    store.create('call-2','+2348012345678');
    store.setWhatsAppHandoff('call-2',{vehicleId:'camry-22',to:'+2348012345678',consentRequested:true,consentedAt:'2026-12-12T08:00:00.000Z'});
    store.attachWhatsApp('call-2','+2348012345678','queued','SM123');
    store.updateDelivery('SM123','delivered');
    const c=store.get('call-2')!;
    expect(c.whatsapp?.status).toBe('delivered');
    expect(c.whatsappMessages?.[0].consentedAt).toBe('2026-12-12T08:00:00.000Z');
    expect(c.whatsappMessages?.[0].status).toBe('delivered');
  });
  it('tracks inspection requests and seller escalation resolution',async()=>{
    const store=new ConversationStore();await store.initialize();store.create('call-4','+2348012345678');
    store.setInspectionRequest('call-4',{status:'requested',createdAt:'2026-12-12T08:00:00.000Z',requestedTime:'Saturday morning'});
    store.flagHuman('call-4','Offer requires seller approval.');
    expect(store.get('call-4')?.inspectionRequest?.status).toBe('requested');
    expect(store.get('call-4')?.escalation?.status).toBe('pending');
    store.resolveHuman('call-4');
    expect(store.get('call-4')?.escalation?.status).toBe('resolved');
  });
  it('reopens a completed call when its WhatsApp contact replies',async()=>{
    const store=new ConversationStore();await store.initialize();
    store.create('call-3','+2348012345678');store.attachWhatsApp('call-3','+2348098765432','delivered','SM456');
    store.finish('call-3');expect(store.get('call-3')?.status).toBe('completed');
    expect(store.findByWhatsApp('+2348098765432')?.id).toBe('call-3');
    store.reopen('call-3');expect(store.get('call-3')?.status).toBe('active');
  });
});
