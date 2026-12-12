import {describe,it,expect} from 'vitest';import {getPublicVehicles,offer} from './services.js';
describe('Koin services',()=>{it('does not expose seller minimum prices in inventory responses',()=>{expect(getPublicVehicles()[0]).not.toHaveProperty('minimumPrice')});it('routes below-floor offers for review',()=>{expect(offer(16500000,'veh-camry-22').action).toBe('escalate')});});
