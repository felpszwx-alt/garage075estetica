import { describe, it, expect } from "vitest";
import { computeSlots, toInstant } from "@/lib/slots";

const base = { date: "2030-01-07", open: "08:00", close: "12:00", intervalMin: 60, capacity: 1, now: 0 };

describe("computeSlots", () => {
  it("a 2h service only fits slots that end before closing", () => {
    expect(computeSlots({ ...base, durationMin: 120, busy: [] })).toEqual(["08:00", "09:00", "10:00"]);
  });
  it("blocks every slot overlapping a booked 2h service", () => {
    const busy = [{ start: toInstant(base.date, "09:00"), end: toInstant(base.date, "11:00") }];
    expect(computeSlots({ ...base, durationMin: 60, busy })).toEqual(["08:00", "11:00"]);
  });
  it("capacity 2 allows one simultaneous booking", () => {
    const busy = [{ start: toInstant(base.date, "09:00"), end: toInstant(base.date, "11:00") }];
    expect(computeSlots({ ...base, capacity: 2, durationMin: 60, busy })).toContain("09:00");
  });
});

it("capacity considers the peak, not sequential overlapping appointments",()=>{
 const busy=[{start:toInstant(base.date,"08:00"),end:toInstant(base.date,"09:00")},{start:toInstant(base.date,"09:00"),end:toInstant(base.date,"10:00")}];
 expect(computeSlots({...base,capacity:2,durationMin:120,busy})).toContain("08:00");
});
it("buffers and lunch periods exclude unavailable slots",()=>{
 const busy=[{start:toInstant(base.date,"08:00"),end:toInstant(base.date,"09:00")}];
 expect(computeSlots({...base,bufferMin:30,durationMin:60,busy})).not.toContain("09:00");
 expect(computeSlots({...base,durationMin:60,busy:[],pause:{start:toInstant(base.date,"10:00"),end:toInstant(base.date,"11:00")}})).not.toContain("10:00");
});
