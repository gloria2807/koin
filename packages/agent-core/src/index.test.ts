import {describe,it,expect} from 'vitest';
import {SalesAgent} from './index.js';

const inventory=[{id:'camry-22',make:'Toyota',model:'Camry',year:2022,price:18500000,currency:'NGN',status:'available',description:'Black Toyota Camry',color:'Black',mileageKm:42000,transmission:'Automatic',features:['Reverse camera']}];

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
  it('answers availability from the selected inventory record',async()=>{\n    const reply=await agent.respond('Is it still available?',{businessName:'Koin Motors',inventory,selectedVehicle:inventory[0]});\n    expect(reply).toContain('available');\n  });\n  it('does not invent specifications that are missing from inventory',async()=>{
    const reply=await agent.respond('What is the engine size?',{businessName:'Koin Motors',inventory,selectedVehicle:inventory[0]});
    expect(reply).toContain("don't have");
  });
});
