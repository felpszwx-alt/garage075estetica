import { csvCell } from "./finance";
export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href=url; a.download=filename;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url),30000);
}
export async function deliverFile(blob: Blob, filename: string) {
  const file = new File([blob],filename,{type:blob.type});
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({files:[file]})) {
    try { await navigator.share({files:[file],title:filename});return; } catch(e) { if((e as DOMException).name==="AbortError") return; }
  }
  downloadBlob(blob,filename);
}
export async function reportBlob(rows: (string | number)[][], kind: string) {
  if(kind==="csv") return new Blob(["\uFEFF"+rows.map(r=>r.map(csvCell).join(";")).join("\r\n")],{type:"text/csv;charset=utf-8"});
  if(kind==="xlsx") {
    const {default:writeExcelFile}=await import("write-excel-file/browser");
    return writeExcelFile(rows.map(r=>r.map(v=>({type: typeof v==="number" ? Number : String,value:v})))).toBlob();
  }
  const {jsPDF}=await import("jspdf");const doc=new jsPDF();
  doc.setFontSize(16);doc.text("GARAGE075 - Relatorio financeiro",14,18);doc.setFontSize(9);
  let y=28;
  for(const r of rows.slice(1)) {
    const text=r.map((v,i)=>`${rows[0]?.[i] ?? ""}: ${v}`).join(" | ");
    const lines=doc.splitTextToSize(text,180) as string[];
    for(const line of lines) {if(y>280){doc.addPage();y=18;}doc.text(line,14,y);y+=5;}
    y+=5;
  }
  if(rows.length<=1)doc.text("Sem registros no periodo.",14,y);
  return doc.output("blob");
}
