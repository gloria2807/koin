import {createHmac,timingSafeEqual} from 'node:crypto';

function base64url(value:string){return Buffer.from(value).toString('base64url');}
function signature(value:string,secret:string){return createHmac('sha256',secret).update(value).digest('base64url');}
function safeEqual(a:string,b:string){
  const left=Buffer.from(a),right=Buffer.from(b);
  return left.length===right.length&&timingSafeEqual(left,right);
}
export function adminCredentialsConfigured(){
  const email=process.env.KOIN_ADMIN_EMAIL||'';const password=process.env.KOIN_ADMIN_PASSWORD||'';const secret=process.env.JWT_SECRET||'';
  return !!(email&&email!=='owner@example.com'&&password.length>=12&&!password.includes('replace-with')&&secret.length>=32&&!secret.includes('replace-with'));
}
export function authenticateAdmin(email:string,password:string){
  const expectedEmail=process.env.KOIN_ADMIN_EMAIL||'';
  const expectedPassword=process.env.KOIN_ADMIN_PASSWORD||'';
  return safeEqual(email.trim().toLowerCase(),expectedEmail.trim().toLowerCase())&&safeEqual(password,expectedPassword);
}
export function createAdminToken(email:string){
  const secret=process.env.JWT_SECRET;
  if(!secret||secret.length<32)throw new Error('JWT_SECRET must contain at least 32 characters.');
  const header=base64url(JSON.stringify({alg:'HS256',typ:'JWT'}));
  const payload=base64url(JSON.stringify({sub:email,role:'admin',iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+60*60*12}));
  const unsigned=`${header}.${payload}`;
  return `${unsigned}.${signature(unsigned,secret)}`;
}
export function verifyAdminToken(token:string){
  const secret=process.env.JWT_SECRET;
  if(!secret||secret.length<32)return false;
  const parts=token.split('.');
  if(parts.length!==3)return false;
  const unsigned=`${parts[0]}.${parts[1]}`;
  if(!safeEqual(signature(unsigned,secret),parts[2]))return false;
  try{
    const payload=JSON.parse(Buffer.from(parts[1],'base64url').toString('utf8'));
    return payload.role==='admin'&&typeof payload.sub==='string'&&payload.exp>Math.floor(Date.now()/1000);
  }catch{return false;}
}
