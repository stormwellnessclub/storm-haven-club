import { useEffect, useState, useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { shouldInitializeOperations, type OperationsDay } from '@/lib/operations';
export async function operationsRpc<T>(name: string, args: Record<string,unknown>): Promise<T> {
 const {data,error} = await (supabase.rpc as any)(name,args); if(error) throw new Error(error.message); return data as T;
}
export async function loadOperationsDay(date:string,kind:string,initializeToday=false) {
 const args={p_date:date,p_kind:kind};
 let day=await operationsRpc<OperationsDay>('operations_day',args);
 if(shouldInitializeOperations(day,date,initializeToday)) {
  await operationsRpc('operations_open_shift',args);
  day=await operationsRpc<OperationsDay>('operations_day',args);
 }
 return day;
}
export function useOperations(date:string,kind:string,initializeToday=false) {
 const client=useQueryClient();
 const query=useQuery({queryKey:['operations',date,kind],queryFn:()=>loadOperationsDay(date,kind,initializeToday)});
 const mutation=useMutation({mutationFn:({name,args}:{name:string;args:Record<string,unknown>})=>operationsRpc(name,args),onSuccess:()=>client.invalidateQueries({queryKey:['operations']}),onError:(e:Error)=>toast.error(e.message)});
 const sid=query.data?.shift?.id;
 useEffect(()=>{
  let timer:ReturnType<typeof setTimeout>; let subscribed=false;
  const refresh=()=>{clearTimeout(timer);timer=setTimeout(()=>client.invalidateQueries({queryKey:['operations']}),150);};
  // Round insert/update also rings for task completion, so no unfiltered task subscription is needed.
  const channel=supabase.channel(`ops-${date}-${kind}-${Math.random().toString(36).slice(2)}`);
  if(sid) channel.on('postgres_changes',{event:'*',schema:'public',table:'operations_rounds',filter:`shift_id=eq.${sid}`},refresh);
  channel.on('postgres_changes',{event:'INSERT',schema:'public',table:'operations_shifts',filter:`operation_date=eq.${date}`},refresh).subscribe(status=>{if(status==='SUBSCRIBED'){if(subscribed)refresh();subscribed=true;}});
  return()=>{clearTimeout(timer);supabase.removeChannel(channel);};
 },[client,date,kind,sid]);
 const [,setClock]=useState(0);
 const anchor=useMemo(()=>({server:query.data?Date.parse(query.data.now):Date.now(),monotonic:performance.now()}),[query.data]);
 useEffect(()=>{const id=setInterval(()=>setClock(c=>c+1),15000);return()=>clearInterval(id);},[]);
 // Anchor due-state to the server's response, avoiding an editable workstation clock.
 const serverNow=anchor.server+Math.max(0,performance.now()-anchor.monotonic);
 return {...query,mutation,serverNow};
}
