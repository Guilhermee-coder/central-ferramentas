// Geração local, sem impressão e sem envio dos documentos a terceiros.
const PAGE = { w: 210, h: 297, m: 16, bottom: 277 };
const text = (v, fallback = '') => String(v || fallback).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '');
const number = v => Math.max(0, Number(v) || 0);
const money = v => new Intl.NumberFormat('pt-BR', {style:'currency', currency:'BRL'}).format(Number.isFinite(v) ? v : 0).replace(/\u00a0/g, ' ');
const date = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v.split('-').reverse().join('/') : text(v, '—');
const colors = {navy:'#173B61',ocean:'#146A94',graphite:'#353F4E',forest:'#246356'};
async function imageCanvas(url, maxSide = 2200) {
  if (typeof url !== 'string' || !/^(blob:|data:image\/(png|jpeg|webp);base64,)/.test(url)) throw new Error('Imagem inválida.');
  const img = new Image();
  img.src = url;
  await img.decode();
  const w = img.naturalWidth, h = img.naturalHeight;
  if (!w || !h || w*h > 40000000) throw new Error('Imagem inválida ou muito grande.');
  const scale = Math.min(1, maxSide / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w*scale));
  canvas.height = Math.max(1, Math.round(h*scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Não foi possível processar a imagem.');
  ctx.fillStyle = '#fff'; ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(img,0,0,canvas.width,canvas.height);
  return canvas;
}
function placeImage(doc, canvas, x, y, maxW, maxH, center = false) {
  const ratio = Math.min(maxW/canvas.width,maxH/canvas.height);
  const w = canvas.width*ratio, h = canvas.height*ratio;
  doc.addImage(canvas.toDataURL('image/jpeg',0.92),'JPEG',x+(center?(maxW-w)/2:0),y+(center?(maxH-h)/2:0),w,h,undefined,'FAST');
  canvas.width = canvas.height = 1;
}
async function newDocument() {
  const { jsPDF } = await import('jspdf');
  return new jsPDF({orientation:'portrait',unit:'mm',format:'a4',compress:true});
}
export async function prepareImagesPdf(images) {
  if (!Array.isArray(images) || !images.length || images.length > 20) throw new Error('Selecione de 1 a 20 imagens.');
  const doc = await newDocument();
  for (let i=0;i<images.length;i++) {
    const canvas = await imageCanvas(images[i].url);
    if (i) doc.addPage();
    placeImage(doc,canvas,12,12,186,273,true);
  }
  return doc.output('blob');
}
export async function prepareQuotePdf({quote,subtotal,total,discount,brand}) {
  const doc = await newDocument();
  const { autoTable } = await import('jspdf-autotable');
  const {w,m,bottom} = PAGE;
  const accent = Object.hasOwn(colors,brand?.palette) ? colors[brand.palette] : colors.navy;
  const template = brand?.template || 'executive';
  const company = text(brand?.businessName || quote.company,'Sua empresa');
  let y = 22;
  const font = (size=10,bold=false,color='#17283e') => {doc.setFont('helvetica',bold?'bold':'normal');doc.setFontSize(size);doc.setTextColor(color);};
  const newPage = () => {doc.addPage();y=20;};
  const ensure = height => {if(y+height>bottom)newPage();};
  const paragraph = (value,{size=10,bold=false,color='#17283e',width=w-2*m,x=m,line=5}={}) => {
    font(size,bold,color);
    const lines=doc.splitTextToSize(text(value),width);
    for(const item of lines){ensure(line);font(size,bold,color);doc.text(item,x,y);y+=line;}
  };
  doc.setFillColor(template==='minimal'?'#cad5dc':accent);
  doc.rect(m,12,w-2*m,template==='minimal'?0.7:1.4,'F');
  let brandX=m;
  if(brand?.logoDataUrl){
    const logo=await imageCanvas(brand.logoDataUrl,600);
    placeImage(doc,logo,m,y-4,30,17,true);
    brandX=m+35;
  }
  paragraph(company,{x:brandX,width:w-m-brandX-40,size:12,bold:true,color:accent,line:5.5});
  paragraph('PROPOSTA COMERCIAL',{x:brandX,width:w-m-brandX-40,size:8,color:'#607286',line:4});
  if(brand?.tagline) paragraph(brand.tagline,{x:brandX,width:w-m-brandX-40,size:9,line:4.5});
  font(9,true,accent);doc.text('DOCUMENTO',w-m,22,{align:'right'});
  const idLines=doc.splitTextToSize('#'+text(quote.number,'001'),35);
  doc.text(idLines,w-m,27,{align:'right'});
  y=Math.max(y,40,30+idLines.length*4)+8;
  doc.setDrawColor('#dce4ed');doc.line(m,y,w-m,y);y+=10;
  paragraph('PROPOSTA / SERVIÇOS',{size:8,bold:true,color:'#607286',line:5});
  paragraph(text(quote.title,'Proposta de serviços'),{size:20,bold:true,color:accent,line:9});
  y+=4;
  autoTable(doc,{startY:y,margin:{left:m,right:m,top:18,bottom:20},theme:'plain',styles:{font:'helvetica',fontSize:9,cellPadding:3,overflow:'linebreak',textColor:'#17283e',fillColor:'#f0f4f8'},head:[['PREPARADO PARA','DATA DE EMISSÃO','VALIDADE']],body:[[text(quote.customer,'Nome do cliente'),date(quote.date),`${number(quote.valid)} dias`]],headStyles:{fontSize:8,textColor:'#52667d',fillColor:'#f0f4f8'},columnStyles:{0:{cellWidth:90},1:{cellWidth:48},2:{cellWidth:40}}});
  y=doc.lastAutoTable.finalY+8;ensure(15);
  const rows=quote.lines.map((item,i)=>[`${String(i+1).padStart(2,'0')}  ${text(item.description,'Item sem descrição')}`,String(number(item.quantity)),money(number(item.price)),money(number(item.quantity)*number(item.price))]);
  autoTable(doc,{startY:y,margin:{left:m,right:m,top:18,bottom:20},theme:'plain',showHead:'everyPage',rowPageBreak:'avoid',head:[['DESCRIÇÃO','QTD.','VALOR UNIT.','TOTAL']],body:rows,styles:{font:'helvetica',fontSize:9,cellPadding:3,overflow:'linebreak',textColor:'#17283e',lineColor:'#dce4ed',lineWidth:{bottom:0.2}},headStyles:{fontSize:8,textColor:'#52667d',fillColor:'#f0f4f8'},columnStyles:{0:{cellWidth:90},1:{cellWidth:18,halign:'right'},2:{cellWidth:35,halign:'right'},3:{cellWidth:35,halign:'right'}}});
  y=doc.lastAutoTable.finalY+10;ensure(35);
  for(const [label,value] of [['Subtotal',money(subtotal)],['Desconto',`- ${money(discount)}`]]){font(10);doc.text(label,112,y);font(10,true);doc.text(value,w-m,y,{align:'right'});y+=7;}
  if(template!=='minimal'){doc.setFillColor(accent);doc.roundedRect(108,y-4,w-m-108,12,1,1,'F');font(10,true,'#ffffff');}else{doc.setDrawColor(accent);doc.line(108,y-4,w-m,y-4);font(10,true,accent);}
  doc.text('Total da proposta',111,y+3);doc.text(money(total),w-m-3,y+3,{align:'right'});y+=21;
  ensure(15);paragraph('CONDIÇÕES E OBSERVAÇÕES',{size:8,bold:true,color:'#607286',line:6});
  paragraph(text(quote.notes,'Nenhuma observação adicionada.'),{size:10,line:5});
  if(brand){for(const value of [brand.phone,brand.email,brand.address])if(value)paragraph(value,{size:9,color:'#52667d',line:5});}
  const pages=doc.getNumberOfPages();
  for(let i=1;i<=pages;i++){doc.setPage(i);doc.setDrawColor('#dce4ed');doc.line(m,282,w-m,282);font(8,false,'#607286');doc.text(`${i} / ${pages}`,w-m,287,{align:'right'});}
  return doc.output('blob');
}
export function downloadPdf(blob, filename) {
  const url=URL.createObjectURL(blob);
  const anchor=document.createElement('a');
  anchor.href=url;anchor.download=filename;
  try{document.body.appendChild(anchor);anchor.click();}finally{anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
}
