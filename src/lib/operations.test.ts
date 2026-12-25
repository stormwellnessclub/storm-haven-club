import { expect,it } from 'vitest';
import { detroitDate, operationsProgress, operationsRoundStatus, suggestedRoundTimes, type OperationRound } from './operations';
const round:OperationRound={id:'round-1',shift_id:'shift',kind:'round',round_number:1,label:'Round 1',due_at:'2026-12-26T17:00:00Z',started_at:null,completed_at:null,appointment_id:null};
it('only completed tasks contribute to progress, not needs attention',()=>{expect(operationsProgress([{status:'completed'},{status:'needs_attention'},{status:'pending'}])).toEqual({total:3,completed:1,pending:1,issues:1,percentage:33});});
it('independent upcoming and overdue rounds never inherit another round completion',()=>{expect(operationsRoundStatus(round,[{status:'pending'}],Date.parse('2026-12-26T16:00:00Z'))).toBe('Upcoming');expect(operationsRoundStatus(round,[{status:'pending'}],Date.parse('2026-12-26T18:00:00Z'))).toBe('Overdue');expect(operationsRoundStatus(round,[{status:'completed'}],Date.parse('2026-12-26T18:00:00Z'))).toBe('Completed');});
it('unresolved issues keep a round incomplete',()=>{expect(operationsRoundStatus(round,[{status:'needs_attention'}],Date.parse('2026-12-26T16:00:00Z'))).toBe('Needs Attention');});
it('uses the Detroit day, not UTC, at midnight boundaries',()=>{expect(detroitDate(new Date('2026-12-26T03:00:00Z'))).toBe('2026-12-25');});
it('suggests five independent due times for an eight-hour shift',()=>{expect(suggestedRoundTimes('08:00','16:00')).toEqual(['09:36','11:12','12:48','14:24','16:00']);});
