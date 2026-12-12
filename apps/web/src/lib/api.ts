const API=process.env.NEXT_PUBLIC_API_URL||'http://localhost:4000';
export async function api<T>(path:string,init?:RequestInit):Promise<T>{
  const token=typeof window!=='undefined'?window.sessionStorage.getItem('koin_admin_token'):null;
  const headers:Record<string,string>={'Content-Type':'application/json',...(init?.headers as Record<string,string>||{})};
  if(token)headers.Authorization='Bearer '+token;
  const res=await fetch(API+path,{...init,headers,cache:'no-store'});
  if(res.status===401&&path!=='/api/auth/login'&&typeof window!=='undefined'){
    window.sessionStorage.removeItem('koin_admin_token');
    window.location.assign('/login');
  }
  if(!res.ok){let message='Request failed: '+res.status;try{const body=await res.json();message=body.error||message;}catch{message=await res.text()||message;}throw new Error(message);}
  return res.json();
}
export {API};
