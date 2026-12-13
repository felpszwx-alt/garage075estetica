import { expect,it } from "vitest";
import { adjustmentAmount,revenue,csvCell } from "@/lib/finance";
it("computes fixed, percentage and discount adjustments on service base",()=>{
 expect(adjustmentAmount(200,"fixed",30)).toBe(30);
 expect(adjustmentAmount(200,"percent",10)).toBe(20);
 expect(adjustmentAmount(200,"discount",15)).toBe(-15);
});
it("status updates cannot duplicate realized revenue",()=>{
 expect(revenue([{id:"1",total:100,status:"finalizado"},{id:"1",total:100,status:"entregue"},{id:"2",total:50,status:"cancelado"}])).toBe(100);
});
it("CSV escapes spreadsheet formulas",()=>expect(csvCell("=1+1")).toBe('"\'=1+1"'));
