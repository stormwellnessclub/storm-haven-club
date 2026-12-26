import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi, beforeEach } from 'vitest';
const mocks=vi.hoisted(()=>({invoke:vi.fn(),success:vi.fn(),error:vi.fn()}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{auth:{getSession:async()=>({data:{session:{access_token:'stub'}}})},functions:{invoke:mocks.invoke}}}));
vi.mock('@/contexts/AuthContext',()=>({useAuth:()=>({user:{id:'staff'}})}));
vi.mock('sonner',()=>({toast:{success:mocks.success,error:mocks.error}}));
import { useUndoAdminAction } from './useAdminRefunds';
function setup(){const client=new QueryClient({defaultOptions:{mutations:{retry:false}}});return renderHook(()=>useUndoAdminAction(),{wrapper:({children})=><QueryClientProvider client={client}>{children}</QueryClientProvider>});}
beforeEach(()=>vi.clearAllMocks());
describe('undo confirmation',()=>{
 it.each([{success:false},{success:true}])('never confirms an unconfirmed requested refund: %j',async data=>{
  mocks.invoke.mockResolvedValue({data,error:null});const {result}=setup();await act(async()=>{await expect(result.current.mutateAsync({actionLogId:'entry',includeRefund:true})).rejects.toThrow();});expect(mocks.success).not.toHaveBeenCalled();expect(mocks.error).toHaveBeenCalled();
 });
 it.each([['pending','Action undone. Refund requested; Stripe is still processing it.'],['succeeded','Action undone and refund processed']])('shows %s accurately',async(status,message)=>{
  mocks.invoke.mockResolvedValue({data:{success:true,refund:{status}},error:null});const {result}=setup();await act(async()=>{await result.current.mutateAsync({actionLogId:'entry',includeRefund:true});});await waitFor(()=>expect(mocks.success).toHaveBeenCalledWith(message));
 });
 it('says no refund for undo only',async()=>{
  mocks.invoke.mockResolvedValue({data:{success:true,refund:null},error:null});const {result}=setup();await act(async()=>{await result.current.mutateAsync({actionLogId:'entry',includeRefund:false});});expect(mocks.success).toHaveBeenCalledWith('Action undone. No refund was processed.');
 });
});
