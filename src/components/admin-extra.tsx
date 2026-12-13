import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { brl, STATUSES, statusLabel } from "@/lib/slots";
import { adjustmentAmount } from "@/lib/finance";
import { deliverFile, reportBlob } from "@/lib/downloads";

export function AppointmentMoney({ id }: { id: string }) {
 const qc=useQueryClient();const [kind,setKind]=useState("fixed");const [value,setValue]=useState(0);const [reason,setReason]=useState("");
 const info=useQuery({queryKey:["money",id],queryFn:async()=>{
  const [items,adjustments,pay]=await Promise.all([supabase.from("appointment_items").select("price").eq("appointment_id",id),supabase.from("price_adjustments").select("*").eq("appointment_id",id).order("created_at"),supabase.from("payments").select("*").eq("appointment_id",id).maybeSingle()]);
  return {base:(items.data??[]).reduce((a,s)=>a+Number(s.price),0),adjustments:adjustments.data??[],pay:pay.data};
 }});
 const [msg,setMsg]=useState("");
 const adjust=useMutation({mutationFn:async()=>{
  z.object({value:z.number().positive().max(999999),reason:z.string().trim().min(2).max(500)}).parse({value,reason});
  const r=await supabase.from("price_adjustments").insert({appointment_id:id,kind,value,amount:0,reason});if(r.error)throw r.error;
 },onSuccess:()=>{setReason("");setValue(0);qc.invalidateQueries({queryKey:["money",id]});qc.invalidateQueries({queryKey:["admin-appts"]});},onError:()=>setMsg("Confira o valor e o motivo. O desconto não pode superar o total.")});
 const payment=useMutation({mutationFn:async(p:{method:string;status:string})=>{const r=await supabase.from("payments").upsert({appointment_id:id,...p,paid_at:p.status==="pago"?new Date().toISOString():null},{onConflict:"appointment_id"});if(r.error)throw r.error;},onSuccess:()=>qc.invalidateQueries({queryKey:["money",id]})});
 return <section className="space-y-3 rounded-xl border border-border p-3">
  <p className="font-semibold">Orçamento e pagamento</p>
  <p>Serviços: {brl(info.data?.base??0)} + ajustes: {brl((info.data?.adjustments??[]).reduce((s,a)=>s+Number(a.amount),0))}</p>
  {info.data?.adjustments.map(a=><p key={a.id} className="text-xs text-muted-foreground">{a.reason} — {brl(Number(a.amount))} · {new Date(a.created_at).toLocaleString("pt-BR")}</p>)}
  <div className="grid gap-2 sm:grid-cols-[auto_100px_1fr_auto]">
   <select aria-label="Tipo de ajuste" value={kind} onChange={e=>setKind(e.target.value)} className="min-h-11 w-full min-w-0 rounded-md border border-input bg-background px-3 py-2 sm:w-auto"><option value="fixed">Acréscimo R$</option><option value="percent">Acréscimo %</option><option value="discount">Desconto R$</option></select>
   <Input className="min-h-11" aria-label="Valor do ajuste" type="number" min="0" value={value} onChange={e=>setValue(Number(e.target.value))}/>
   <Input className="min-h-11" aria-label="Motivo do ajuste" maxLength={500} placeholder="Motivo obrigatório" value={reason} onChange={e=>setReason(e.target.value)}/>
   <Button className="min-h-11 w-full sm:w-auto" size="sm" disabled={adjust.isPending||value<=0||reason.trim().length<2} onClick={()=>adjust.mutate()}>Registrar ajuste</Button>
  </div>
  {value>0&&<p className="text-xs text-muted-foreground">Ajuste calculado: {brl(adjustmentAmount(info.data?.base??0,kind,value))}</p>}
  <div className="flex flex-wrap gap-2">
   <select aria-label="Forma de pagamento" value={info.data?.pay?.method??""} onChange={e=>payment.mutate({method:e.target.value,status:info.data?.pay?.status??"pendente"})} className="rounded-md border border-input bg-background p-2"><option value="">Forma de pagamento</option><option>Pix</option><option>Dinheiro</option><option>Cartão de débito</option><option>Cartão de crédito</option></select>
   <select aria-label="Status do pagamento" value={info.data?.pay?.status??"pendente"} onChange={e=>payment.mutate({method:info.data?.pay?.method??"",status:e.target.value})} className="rounded-md border border-input bg-background p-2"><option value="pendente">Pendente</option><option value="pago">Pago</option></select>
  </div>
  {msg&&<p role="alert" className="text-destructive">{msg}</p>}
 </section>;
}

export function Reschedule({ id,start,duration }: {id:string;start:string;duration:number}) {
 const qc=useQueryClient();const [at,setAt]=useState(()=>new Date(new Date(start).getTime()-3*3600000).toISOString().slice(0,16));
 const mutation=useMutation({mutationFn:async()=>{const s=new Date(at+":00-03:00");const r=await supabase.from("appointments").update({start_at:s.toISOString(),end_at:new Date(s.getTime()+duration*60000).toISOString()}).eq("id",id);if(r.error)throw r.error;},onSuccess:()=>qc.invalidateQueries({queryKey:["admin-appts"]})});
 return <div className="space-y-2"><Label>Reagendar (horário de Brasília)</Label><div className="flex flex-wrap gap-2"><Input className="min-h-11 w-full sm:max-w-xs" aria-label="Nova data e horário" type="datetime-local" value={at} onChange={e=>setAt(e.target.value)} className="max-w-xs"/><Button className="min-h-11 w-full sm:w-auto" variant="outline" size="sm" disabled={mutation.isPending} onClick={()=>mutation.mutate()}>Salvar novo horário</Button></div>{mutation.isError&&<p role="alert" className="text-destructive">Horário indisponível. Escolha outro.</p>}{mutation.isSuccess&&<p className="text-primary">Horário atualizado.</p>}</div>;
}

export function People({vehicles=false}:{vehicles?:boolean}) {
 const qc=useQueryClient();const [q,setQ]=useState("");const [open,setOpen]=useState<string>();const [name,setName]=useState("");const [phone,setPhone]=useState("");
 const data=useQuery({queryKey:["people"],queryFn:async()=>{const r=await supabase.from("customers").select("*,vehicles(*)").order("name");if(r.error)throw r.error;return r.data;}});
 const history=useQuery({queryKey:["customer-history",open],enabled:!!open,queryFn:async()=>{const r=await supabase.from("appointments").select("id,code,start_at,status,total,brand,model,plate,appointment_items(name,price)").eq("customer_id",open!).order("start_at",{ascending:false});if(r.error)throw r.error;return r.data;}});
 const save=useMutation({mutationFn:async()=>{const parsed=z.object({name:z.string().trim().min(2).max(120),phone:z.string().regex(/^\d{10,15}$/)}).parse({name,phone:phone.replace(/\D/g,"")});const r=await supabase.from("customers").update(parsed).eq("id",open!);if(r.error)throw r.error;},onSuccess:()=>qc.invalidateQueries({queryKey:["people"]})});
 const list=(data.data??[]).filter(c=>`${c.name} ${c.phone} ${c.vehicles.map(v=>v.plate).join(" ")}`.toLowerCase().includes(q.toLowerCase()));
 return <div className="space-y-4"><h1 className="text-2xl font-black">{vehicles?"Veículos":"Clientes"}</h1><Input aria-label="Buscar clientes e veículos" className="min-h-11 w-full sm:max-w-md" placeholder="Nome, telefone ou placa" value={q} onChange={e=>setQ(e.target.value)}/>
 {list.map(c=><div key={c.id} className="rounded-xl border border-border bg-card p-4"><button className="min-h-11 w-full text-left" onClick={()=>{setOpen(open===c.id?undefined:c.id);setName(c.name);setPhone(c.phone);}}><p className="font-semibold">{c.name} · {c.phone}</p><p className="text-xs text-muted-foreground">{c.vehicles.map(v=>`${v.brand} ${v.model} ${v.plate}`).join(" • ")}</p></button>
 {open===c.id&&<div className="mt-4 space-y-3 border-t border-border pt-3"><div className="grid gap-2 sm:flex sm:flex-wrap"><Input aria-label="Nome do cliente" className="min-h-11 w-full sm:max-w-xs" value={name} onChange={e=>setName(e.target.value)}/><Input aria-label="Telefone do cliente" className="min-h-11 w-full sm:max-w-xs" value={phone} onChange={e=>setPhone(e.target.value)}/><Button className="min-h-11 w-full sm:w-auto" size="sm" onClick={()=>save.mutate()}>Salvar cliente</Button></div>{save.isError&&<p className="text-destructive">Confira nome e telefone.</p>}
 {c.vehicles.map(v=><p key={v.id} className="text-sm">{v.vehicle_type==="car"?"Carro":"Moto"} · {v.brand} {v.model} {v.year} · {v.color} · {v.plate}</p>)}
 <p className="font-semibold">Histórico · Total em serviços concluídos: {brl((history.data??[]).filter(a=>["finalizado","entregue"].includes(a.status)).reduce((s,a)=>s+Number(a.total),0))}</p>
 {history.data?.map(a=><div key={a.id} className="border-b border-border py-2 text-sm"><p>{a.code} · {new Date(a.start_at).toLocaleDateString("pt-BR")} · {statusLabel(a.status)} · {brl(Number(a.total))}</p><p className="text-muted-foreground">{a.appointment_items.map(i=>i.name).join(", ")}</p></div>)}</div>}
 </div>)}{list.length===0&&<p className="text-muted-foreground">Nenhum cadastro encontrado.</p>}</div>;
}

export function Financial() {
 const [from,setFrom]=useState(new Date().toISOString().slice(0,7)+"-01");const [to,setTo]=useState(new Date().toISOString().slice(0,10));const [vehicle,setVehicle]=useState("");const [q,setQ]=useState("");const [service,setService]=useState("");
 const r=useQuery({queryKey:["financial",from,to],queryFn:async()=>{const result=await supabase.from("appointments").select("*,appointment_items(name,price,is_addon),payments(method,status),price_adjustments(amount,reason)").in("status",["finalizado","entregue"]).gte("finished_at",from+"T00:00:00-03:00").lte("finished_at",to+"T23:59:59-03:00").order("finished_at");if(result.error)throw result.error;return result.data;},enabled:!!from&&!!to});
 const list=(r.data??[]).filter(a=>(!vehicle||a.vehicle_type===vehicle)&&`${a.customer_name} ${a.code}`.toLowerCase().includes(q.toLowerCase())&&(!service||a.appointment_items.some(i=>i.name.toLowerCase().includes(service.toLowerCase()))));
 const total=list.reduce((s,a)=>s+Number(a.total),0);
 const byService=new Map<string,{qty:number;total:number}>();for(const a of list)for(const i of a.appointment_items){const v=byService.get(i.name)??{qty:0,total:0};v.qty++;v.total+=Number(i.price);byService.set(i.name,v);}
 const [file,setFile]=useState<{blob:Blob;kind:string}>();const [busy,setBusy]=useState(false);
 async function prepare(kind:string){setBusy(true);const rows:(string|number)[][]=[["Data","Código","Cliente","Veículo","Placa","Serviços e valores","Adicionais","Ajustes","Total","Forma","Pagamento"],...list.map(a=>[new Date(a.finished_at??a.start_at).toLocaleDateString("pt-BR"),a.code,a.customer_name,`${a.brand} ${a.model}`,a.plate,a.appointment_items.filter(i=>!i.is_addon).map(i=>`${i.name}: ${brl(Number(i.price))}`).join("; "),a.appointment_items.filter(i=>i.is_addon).map(i=>`${i.name}: ${brl(Number(i.price))}`).join("; "),a.price_adjustments.map(i=>`${i.reason}: ${brl(Number(i.amount))}`).join("; "),Number(a.total),a.payments?.method??"",a.payments?.status??"pendente"])];try{setFile({blob:await reportBlob(rows,kind),kind});}finally{setBusy(false);}}
 return <div className="space-y-4"><h1 className="text-2xl font-black">Análises e contabilidade</h1>
 <div className="grid gap-3 rounded-xl border border-border bg-card p-4 sm:grid-cols-3"><div><Label>Data inicial</Label><Input aria-label="Data inicial" type="date" value={from} onChange={e=>setFrom(e.target.value)}/></div><div><Label>Data final</Label><Input aria-label="Data final" type="date" value={to} onChange={e=>setTo(e.target.value)}/></div><select aria-label="Filtrar veículo" className="rounded-md border border-input bg-background p-2" value={vehicle} onChange={e=>setVehicle(e.target.value)}><option value="">Carros e motos</option><option value="car">Carro</option><option value="moto">Moto</option></select><Input className="min-h-11" placeholder="Cliente ou código" value={q} onChange={e=>setQ(e.target.value)}/><Input className="min-h-11" placeholder="Serviço" value={service} onChange={e=>setService(e.target.value)}/></div>
 <div className="grid gap-3 sm:grid-cols-3">{[["Faturamento",brl(total)],["Serviços realizados",list.reduce((s,a)=>s+a.appointment_items.length,0)],["Ticket médio",brl(list.length?total/list.length:0)]].map(([k,v])=><div key={k} className="rounded-xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">{k}</p><p className="text-2xl font-bold text-primary">{v}</p></div>)}</div>
 <div className="flex flex-wrap gap-2">{["csv","xlsx","pdf"].map(k=><Button key={k} className="min-h-11 flex-1 sm:flex-none" variant="outline" disabled={busy} onClick={()=>prepare(k)}>Gerar {k.toUpperCase()}</Button>)}{file&&<Button className="min-h-11 flex-1 sm:flex-none" onClick={()=>deliverFile(file.blob,`GARAGE075-relatorio.${file.kind}`)}>Baixar {file.kind.toUpperCase()}</Button>}</div>
 <div className="overflow-x-auto rounded-xl border border-border bg-card"><table className="w-full text-left text-sm"><thead><tr>{["Data","Cliente","Veículo","Total","Pagamento"].map(k=><th key={k} className="p-3">{k}</th>)}</tr></thead><tbody>{list.map(a=><tr key={a.id} className="border-t border-border"><td className="p-3">{new Date(a.finished_at??a.start_at).toLocaleDateString("pt-BR")}</td><td className="p-3">{a.customer_name}</td><td className="p-3">{a.brand} {a.model} · {a.plate}</td><td className="p-3">{brl(Number(a.total))}</td><td className="p-3">{a.payments?.status??"pendente"}</td></tr>)}</tbody></table></div>
 <h2 className="font-semibold">Serviços por volume de vendas</h2>{[...byService.entries()].sort((a,b)=>b[1].qty-a[1].qty).map(([k,v])=><div key={k} className="flex justify-between rounded-md border border-border p-3 text-sm"><span>{k} · {v.qty}x</span><span>{brl(v.total)}</span></div>)}{!list.length&&<p className="text-muted-foreground">Nenhum serviço concluído no período.</p>}
 </div>;
}

export function Gallery({completed=false}:{completed?:boolean}) {
 const qc=useQueryClient();const r=useQuery({queryKey:["gallery-admin"],queryFn:async()=>{const {data,error}=await supabase.from("appointment_photos").select("*,appointments(code,customer_name,status,start_at,total,brand,model,plate)").order("created_at",{ascending:false});if(error)throw error;const signed=await supabase.storage.from("vehicle-photos").createSignedUrls((data??[]).map(p=>p.path),3600);return (data??[]).map((p,i)=>({...p,url:signed.data?.[i]?.signedUrl??""}));}});
 const list=(r.data??[]).filter(p=>!completed||["finalizado","entregue"].includes(p.appointments?.status??""));
 return <div className="space-y-4"><h1 className="text-2xl font-black">{completed?"Serviços prestados":"Galeria de fotos"}</h1><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{list.map(p=><figure key={p.id} className="overflow-hidden rounded-xl border border-border bg-card"><img src={p.url} alt={p.caption||"Foto do veículo"} loading="lazy" className="aspect-video w-full object-cover"/><figcaption className="space-y-1 p-3 text-sm"><p className="font-semibold">{p.appointments?.brand} {p.appointments?.model} · {p.appointments?.plate}</p><p>{p.appointments?.customer_name} · {p.appointments?.code}</p><p className="text-muted-foreground">{p.caption}</p><Button className="min-h-11 w-full" size="sm" variant="outline" onClick={async()=>{if(!p.published&&!confirm("Publicar somente com autorização do cliente. Confirma?"))return;const r=await supabase.from("appointment_photos").update({published:!p.published}).eq("id",p.id);if(!r.error)qc.invalidateQueries({queryKey:["gallery-admin"]});}}>{p.published?"Retirar da galeria pública":"Publicar foto autorizada"}</Button></figcaption></figure>)}</div>{!list.length&&<p className="text-muted-foreground">Nenhuma foto cadastrada.</p>}</div>;
}
