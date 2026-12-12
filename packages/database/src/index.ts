import {createClient,type SupabaseClient} from '@supabase/supabase-js';
export function createDatabase(url?:string,key?:string):SupabaseClient|null {if(!url||!key)return null;return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});}
