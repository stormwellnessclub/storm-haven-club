import { beforeEach,expect,it,vi } from 'vitest';
import type { OperationsDay } from './operations';
const { rpc }=vi.hoisted(()=>({rpc:vi.fn()}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{rpc}}));
import { loadOperationsDay } from '@/hooks/useOperations';
const missing={now:'2026-12-29T12:00:00Z',shift:null} as OperationsDay;
beforeEach(()=>rpc.mockReset());
it('opens a missing current-day checklist automatically and reads the saved duties',async()=>{
 const saved={...missing,shift:{id:'saved'}};
 rpc.mockResolvedValueOnce({data:missing,error:null}).mockResolvedValueOnce({data:'saved',error:null}).mockResolvedValueOnce({data:saved,error:null});
 expect(await loadOperationsDay('2026-12-29','opening',true)).toEqual(saved);
 expect(rpc.mock.calls.map(c=>c[0])).toEqual(['operations_day','operations_open_shift','operations_day']);
 expect(rpc.mock.calls.every(c=>c[1].p_date==='2026-12-29'&&c[1].p_kind==='opening')).toBe(true);
});
it('does not reset an existing checklist or its completed tasks',async()=>{
 const saved={...missing,shift:{id:'saved'},tasks:[{id:'task',status:'completed',initials:'AB'}]};
 rpc.mockResolvedValue({data:saved,error:null});expect(await loadOperationsDay('2026-12-29','opening',true)).toEqual(saved);expect(rpc).toHaveBeenCalledTimes(1);
});
it('Reception reads and historical views never create checklists',async()=>{
 rpc.mockResolvedValue({data:missing,error:null});await loadOperationsDay('2026-12-29','opening');await loadOperationsDay('2026-12-28','opening',true);expect(rpc.mock.calls.map(c=>c[0])).toEqual(['operations_day','operations_day']);
});
it('surfaces staff-access refusal without trying to create a checklist',async()=>{
 rpc.mockResolvedValue({data:null,error:{message:'Staff access required'}});await expect(loadOperationsDay('2026-12-29','opening',true)).rejects.toThrow('Staff access required');expect(rpc).toHaveBeenCalledTimes(1);
});
