import { act, cleanup, render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
const state = vi.hoisted(() => ({ data: { unacknowledgedCount: 1, latestMemberMessageAt: null }, listeners: [] as any[] }));
vi.mock('@/hooks/useAdminSupportNotifications',()=>({useAdminSupportNotifications:()=>({data:state.data})}));
vi.mock('@/hooks/useReliableRealtime',()=>({useReliableRealtime:(args:any)=>{state.listeners=args.listeners;return {status:'connected'};}}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{rpc:vi.fn()}}));
import { AdminSupportChime, setIsMuted } from './AdminSupportChime';
let audio: any[]=[];
beforeEach(()=>{
 vi.useFakeTimers();localStorage.clear();sessionStorage.clear();state.data={unacknowledgedCount:1,latestMemberMessageAt:null};audio=[];
 class TestAudio { paused=true;currentTime=0; preload=''; src=''; volume=1;load(){} play(){audio.push('play');return Promise.resolve();}pause(){}addEventListener(){}removeEventListener(){} }
 vi.stubGlobal('Audio',TestAudio);setIsMuted(false);
});
afterEach(()=>{cleanup();vi.useRealTimers();vi.unstubAllGlobals();});
function mount(){const client=new QueryClient({defaultOptions:{queries:{retry:false}}});const view=()=> <QueryClientProvider client={client}><AdminSupportChime /></QueryClientProvider>;return {client,view,...render(view())};}
it('does not play recurring reminders once all requests are Received',async()=>{
 state.data.unacknowledgedCount=0;mount();await act(async()=>{vi.advanceTimersByTime(120000);});expect(audio).toHaveLength(0);
});
it('mute prevents recurring support sounds on this browser',async()=>{
 setIsMuted(true);mount();await act(async()=>{vi.advanceTimersByTime(120000);});expect(audio).toHaveLength(0);
});
it('conversation updates immediately invalidate every support station view',async()=>{
 const {client}=mount();const invalidate=vi.spyOn(client,'invalidateQueries');
 await act(async()=>{state.listeners.find(l=>l.table==='email_conversations'&&l.event==='UPDATE').callback({new:{acknowledged_at:'now'}});});
 for(const key of ['admin-support-notifications','checkin-support-conversations','kiosk-support-conversations','admin-email-conversations','admin-email-messages'])expect(invalidate).toHaveBeenCalledWith({queryKey:[key]});
});
