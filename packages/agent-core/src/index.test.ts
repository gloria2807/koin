import {describe,it,expect} from 'vitest';
import {SalesAgent,classifyIntent} from './index.js';

const inventory=[{id:'camry-22',make:'Toyota',model:'Camry',year:2022,price:18500000,currency:'NGN',status:'available',description:'Black Toyota Camry',color:'Black',mileageKm:42000,transmission:'Automatic',features:['Reverse camera']}];

describe('classifyIntent',()=>{
  it('does not mistake a vehicle year for an offer amount',()=>{
    expect(classifyIntent('Do you have a 2022 Camry?').kind).toBe('inventory_search');
  });
  it('does not mistake the model year in a price question for an offer',()=>{
    const intent=classifyIntent('What is the price of a 2022 Camry?');expect(intent.amount).toBeUndefined();expect(intent.isOffer).toBe(false);
  });
  it('extracts a quoted price when the amount follows the word price',()=>{
    const intent=classifyIntent('The price is 17 million');expect(intent.amount).toBe(17000000);expect(intent.isOffer).toBe(false);
  });
  it('extracts an offer amount expressed in millions',()=>{
    const intent=classifyIntent('I can pay 17 million');expect(intent.amount).toBe(17000000);expect(intent.isOffer).toBe(true);
  });
  it('keeps the offer amount when the buyer also requests WhatsApp',()=>{
    const intent=classifyIntent('I can pay 17 million and send me the pictures on WhatsApp');
    expect(intent.kind).toBe('send_whatsapp');expect(intent.amount).toBe(17000000);expect(intent.isOffer).toBe(true);
  });
});
describe('SalesAgent conversation context',()=>{
  const agent=new SalesAgent();
  it('keeps the selected vehicle available for a follow-up question',async()=>{
    const reply=await agent.respond('What colour is it?',{businessName:'Koin Motors',inventory,selectedVehicle:inventory[0],history:[{role:'buyer',text:'Do you have a 2022 Camry?'},{role:'agent',text:'Yes, I found a 2022 Toyota Camry.'}]});
    expect(reply).toContain('Black');
    expect(reply).toContain('Camry');
  });
  it('answers a WhatsApp follow-up using the vehicle from the same session',async()=>{
    const reply=await agent.respond('Send me its pictures on WhatsApp',{businessName:'Koin Motors',inventory,selectedVehicle:inventory[0],history:[{role:'buyer',text:'I am interested in the Camry.'},{role:'agent',text:'I found a 2022 Toyota Camry.'}]});
    expect(reply).toContain('WhatsApp');
    expect(reply).toContain('2022 Toyota Camry');
  });
  it('confirms a selected inventory match with the listed price',async()=>{
    const reply=await agent.respond('Do you have a 2022 Camry?',{businessName:'Koin Motors',inventory,selectedVehicle:inventory[0]});
    expect(reply).toContain('2022 Toyota Camry');expect(reply).toContain('18,500,000');
  });
  it('answers availability from the selected inventory record',async()=>{
    const reply=await agent.respond('Is it still available?',{businessName:'Koin Motors',inventory,selectedVehicle:inventory[0]});
    expect(reply).toContain('available');
  });
  it('does not invent specifications that are missing from inventory',async()=>{
    const reply=await agent.respond('What is the engine size?',{businessName:'Koin Motors',inventory,selectedVehicle:inventory[0]});
    expect(reply).toContain("don't have");
  });
});
