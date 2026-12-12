import {describe,it,expect} from 'vitest';
import {evaluateOffer,publicPolicy} from './index.js';
const policy={vehicleId:'camry-22',askingPrice:20000000,minimumPrice:17000000,autoAcceptAt:19000000,counterStep:100000,requiresApprovalBelow:15000000};
describe('seller-controlled negotiation',()=>{
  it('accepts only at or above the configured auto-accept threshold',()=>{
    expect(evaluateOffer(19000000,policy).action).toBe('accept');
  });
  it('counters offers inside the permitted range',()=>{
    const result=evaluateOffer(18000000,policy);expect(result.action).toBe('counter');expect(result.counterOffer).toBeDefined();
  });
  it('escalates offers below the private floor when they meet the review threshold',()=>{
    expect(evaluateOffer(16000000,policy).action).toBe('escalate');
  });
  it('rejects offers below the seller review threshold',()=>{
    expect(evaluateOffer(14000000,policy).action).toBe('reject');
  });
  it('does not expose the private minimum in the public policy view',()=>{
    expect(publicPolicy(policy)).not.toHaveProperty('minimumPrice');
  });
});
