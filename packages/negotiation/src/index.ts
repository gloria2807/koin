import type { NegotiationDecision, NegotiationPolicy } from '@koin/contracts';
/** Pure business logic. Never send minimumPrice to the LLM or browser. */
export function evaluateOffer(amount:number, policy:NegotiationPolicy):NegotiationDecision {
  if(!Number.isFinite(amount)||amount<=0) return {action:'reject',offer:amount,reason:'Offer amount is invalid.',requiresHuman:false};
  if(amount>=policy.autoAcceptAt) return {action:'accept',offer:amount,reason:'Offer meets the seller-approved acceptance threshold.',requiresHuman:false};
  if(amount>=policy.minimumPrice) {
    const counter=Math.min(policy.autoAcceptAt,Math.max(amount,Math.ceil((amount+policy.autoAcceptAt)/2/policy.counterStep)*policy.counterStep));
    return {action:'counter',offer:amount,counterOffer:counter,reason:'Offer is within the permitted range but needs a counter-offer.',requiresHuman:false};
  }
  if(amount>=policy.requiresApprovalBelow) return {action:'escalate',offer:amount,reason:'Offer is below the automated negotiation floor and needs seller approval.',requiresHuman:true};
  return {action:'reject',offer:amount,reason:'Offer is below the seller-approved negotiation range.',requiresHuman:false};
}
export function publicPolicy(policy:NegotiationPolicy){return {askingPrice:policy.askingPrice,autoAcceptAt:policy.autoAcceptAt};}
