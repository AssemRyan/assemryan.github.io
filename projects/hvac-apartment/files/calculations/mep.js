// Preliminary MEP layer: loads -> airflow -> equal-friction duct sizing -> duct drawing.
// ASSUMPTIONS (replace with HAP results): see assumptions.txt written at the end.
const fs=require('fs');
const RHO=1.15, NU=1.6e-5, EPS=0.00009, FR=1.0; // kg/m3, m2/s, m, Pa/m target friction
const dpPerM=(D,Q)=>{const A=Math.PI*D*D/4,v=Q/A,Re=v*D/NU;let f=0.02;for(let i=0;i<30;i++){f=Math.pow(-2*Math.log10(EPS/(3.7*D)+2.51/(Re*Math.sqrt(f))),-2);}return f/D*RHO*v*v/2;};
const roundD=Q=>{let lo=0.05,hi=1.2;for(let i=0;i<60;i++){const m=(lo+hi)/2;(dpPerM(m,Q)>FR)?lo=m:hi=m;}return hi;}; // m
const De=(a,b)=>1.3*Math.pow(a*b,0.625)/Math.pow(a+b,0.25);
const rect=(Dm,h)=>{let lo=0.1,hi=3;for(let i=0;i<60;i++){const w=(lo+hi)/2;(De(w,h)<Dm)?lo=w:hi=w;}return Math.max(Math.ceil(hi*1000/50)*50,150);}; // mm width
// --- loads (area rule of thumb, Egypt, to be replaced by HAP) ---
const rooms={living:{A:15.2,w:140},kitchen:{A:7.3,w:140},bed:{A:14.0,w:130},hall:{A:19.5,w:140}};
const SHR=0.8,dT=10; // sensible ratio, supply delta-T (K)
const ls=r=>r.A*r.w*SHR/(1.2*1.006*dT); // L/s
const L=JSON.parse(fs.readFileSync('loads.json','utf8'));
const Q={living:L.rooms.living.Ls,kitchen:L.rooms.kitchen.Ls,bed:L.rooms.bedroom.Ls,hall:L.rooms.hall.Ls};
const totalW=L.coilW, totalLs=Object.values(Q).reduce((x,y)=>x+y,0);
// --- duct segments (model metres, y down): id, x1,y1,x2,y2, flow L/s ---
const seg=[
["S1",3.25,8.05,3.25,7.5,totalLs],
["S2",3.25,7.5,3.25,3.0,Q.living+Q.kitchen+Q.bed],
["S3",3.25,3.0,1.9,3.0,Q.living+Q.kitchen],
["S4",1.9,3.0,1.9,5.2,Q.kitchen],
["S5",1.9,3.0,1.9,2.0,Q.living],
["S6",3.25,3.0,7.0,3.0,Q.bed],
["S7",3.25,7.5,6.0,7.5,Q.hall],
["S8",6.0,7.5,6.0,4.7,Q.hall/2],
["S9",6.0,7.5,6.0,7.95,Q.hall/2]];
const HT=250; // mm duct height in ceiling void
const sizes=seg.map(([id,x1,y1,x2,y2,q])=>{const Qm=q/1000,D=roundD(Qm),w=rect(D,HT/1000),A=w*HT/1e6,v=Qm/A;
 return {id,x1,y1,x2,y2,q,len:Math.hypot(x2-x1,y2-y1),Dmm:Math.round(D*1000),w,v};});
// diffusers (x,y,L/s)
const diff=[["D1",1.0,1.6,Q.living/2],["D2",2.8,1.6,Q.living/2],["D3",1.9,5.3,Q.kitchen],["D4",5.0,2.45,Q.bed/2],["D5",7.0,2.45,Q.bed/2],["D6",6.0,4.7,Q.hall/2],["D7",6.0,7.95,Q.hall/2]];
module.exports=function(api){const {line,text}=api;
 for(const s of sizes){const dx=s.x2-s.x1,dy=s.y2-s.y1,L=Math.hypot(dx,dy),nx=-dy/L,ny=dx/L,h=s.w/2000;
  const a=[s.x1+nx*h,s.y1+ny*h],b=[s.x2+nx*h,s.y2+ny*h],c=[s.x1-nx*h,s.y1-ny*h],d=[s.x2-nx*h,s.y2-ny*h];
  line('M-DUCT',a[0],a[1],b[0],b[1]);line('M-DUCT',c[0],c[1],d[0],d[1]);
  line('M-DUCT',a[0],a[1],c[0],c[1]);line('M-DUCT',b[0],b[1],d[0],d[1]);
  const mx=(s.x1+s.x2)/2+ (Math.abs(dy)>Math.abs(dx)?0.12:0),my=(s.y1+s.y2)/2-(Math.abs(dy)>Math.abs(dx)?0:0.12);
  text('M-TEXT',mx,my,0.11,`${s.w}x${HT} (${Math.round(s.q)} L/s)`,'c');}
 for(const [id,x,y,q] of diff){const h=0.15;line('M-DIFF',x-h,y-h,x+h,y-h);line('M-DIFF',x+h,y-h,x+h,y+h);line('M-DIFF',x+h,y+h,x-h,y+h);line('M-DIFF',x-h,y+h,x-h,y-h);line('M-DIFF',x-h,y-h,x+h,y+h);line('M-DIFF',x-h,y+h,x+h,y-h);text('M-TEXT',x,y+0.3,0.1,`${id} ${Math.round(q)} L/s`,'c');}
 // AHU (ducted unit) in corridor ceiling void
 const ux=2.75,uy=8.05,uw=1.0,uh=0.7;line('M-EQUIP',ux,uy,ux+uw,uy);line('M-EQUIP',ux+uw,uy,ux+uw,uy+uh);line('M-EQUIP',ux+uw,uy+uh,ux,uy+uh);line('M-EQUIP',ux,uy+uh,ux,uy);
 text('M-EQUIP',ux+uw/2,uy+0.3,0.11,'AHU / ducted unit','c');text('M-EQUIP',ux+uw/2,uy+0.5,0.1,'(ceiling void)','c');
 // return grille in corridor
 line('M-DIFF',3.0,9.5,3.5,9.5);text('M-TEXT',3.25,9.7,0.1,'RETURN grille','c');
 text('M-TEXT',0,12.5,0.16,`MEP prelim.: El Mahalla El Kubra 30.974N 31.165E | calc. coil load ${(totalW/1000).toFixed(1)} kW (${(totalW/3517).toFixed(1)} TR) | supply ${Math.round(totalLs)} L/s | equal friction ${FR} Pa/m`,'l');
 text('M-TEXT',0,12.8,0.13,'Own hand calc (loads.csv) - cross-check with HAP / Duct Sizer.','l');
 let o='seg;from;to;flow_Ls;round_dia_mm;rect_mm;velocity_ms;length_m\n';
 for(const s of sizes)o+=`${s.id};(${s.x1},${s.y1});(${s.x2},${s.y2});${s.q.toFixed(0)};${s.Dmm};${s.w}x${HT};${s.v.toFixed(1)};${s.len.toFixed(2)}\n`;
 fs.writeFileSync('duct_schedule.csv',o);
 console.log(o);console.log('Total load W',totalW.toFixed(0),'TR',(totalW/3517).toFixed(2),'L/s',totalLs.toFixed(0));
 return {totalW,totalLs};};
