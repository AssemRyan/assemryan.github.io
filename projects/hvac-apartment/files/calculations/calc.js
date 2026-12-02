// Preliminary cooling load calculation (CLTD/SHGF-style hand method), El Mahalla El Kubra, Egypt.
// Plan top = NORTH (assumed). All inputs are ASSUMPTIONS listed in loads_assumptions.txt.
const fs=require('fs');
const A={ // assumptions
 lat:30.974,lon:31.165,elev_m:10,
 Tout:38,Tin:24,Wout_gkg:15.2,Win_gkg:9.3,           // design summer (to be verified vs ASHRAE/ECP data)
 H:3.0,Uwall:1.4,Uglass:5.6,SC:0.55,CLF:0.85,
 CLTDwall:{SE:14,NE:12,SW:20},CLTDglass:8,SHGF:{SE:400,NE:330,SW:480},
 light_Wm2:8,safety:1.10,dTsupply:10,
 shade:0.6,OA_Ls:25,                     // ventilation + infiltration (ASHRAE 62.2 style, ~0.15 L/s.m2 + 3.5 L/s per bedroom+1, plus infiltration)
 people:{sens:70,lat:45}};
const wall=(len,gl,dir)=>(len*A.H-gl)*A.Uwall*A.CLTDwall[dir];
const glass=(a,dir)=>a*(A.Uglass*A.CLTDglass+A.SHGF[dir]*A.SC*A.CLF*A.shade);
const R={
 living:{area:15.2,ppl:3,equip:150,env:wall(3.85,2.85,'SE')+wall(3.95,0,'NE'),gl:glass(2.85,'SE'),note:'SE wall 3.85 m, SE window 1.9x1.5, NE wall 3.95 m'},
 kitchen:{area:7.3,ppl:1,equip:500,equipL:200,env:wall(1.9,0,'NE'),gl:0,note:'NE wall 1.9 m, fridge/appliances 500 W + 200 W latent'},
 bedroom:{area:14.0,ppl:2,equip:100,env:wall(3.95,4.1,'SE')+wall(3.55,0,'SW'),gl:glass(4.1,'SE'),note:'SE wall 3.95 m with 2 windows 0.8x1.5 + balcony door 0.8x2.1, SW wall 3.55 m'},
 hall:{area:19.5,ppl:2,equip:100,env:wall(4.95,0,'SW'),gl:0,note:'SW wall 4.95 m, no windows'}};
let out={rooms:{},meta:A};let sumS=0,sumL=0,sumLs=0;
let csv='room;area_m2;envelope_W;glass_W;people_W;lights_W;equip_W;sensible_W(+10%);latent_W;supply_L/s\n';
for(const [k,r] of Object.entries(R)){
 const ppl=r.ppl*A.people.sens,lights=r.area*A.light_Wm2,eq=r.equip;
 const sens=(r.env+r.gl+ppl+lights+eq)*A.safety, lat=(r.ppl*A.people.lat+(r.equipL||0))*A.safety;
 const Ls=sens/(1.2*1.006*A.dTsupply);
 out.rooms[k]={area:r.area,sens,lat,Ls};sumS+=sens;sumL+=lat;sumLs+=Ls;
 csv+=`${k};${r.area};${r.env.toFixed(0)};${r.gl.toFixed(0)};${ppl};${lights.toFixed(0)};${eq};${sens.toFixed(0)};${lat.toFixed(0)};${Ls.toFixed(0)}\n`;}
const oaS=1.2*A.OA_Ls*(A.Tout-A.Tin), oaL=3010*(A.OA_Ls/1000)*(A.Wout_gkg-A.Win_gkg);
const coilW=sumS+sumL+oaS+oaL;
out.oa={Ls:A.OA_Ls,sens:oaS,lat:oaL};out.coilW=coilW;out.totalLs=sumLs;out.sumS=sumS;out.sumL=sumL;
csv+=`\nSUM rooms;;;;;;;${sumS.toFixed(0)};${sumL.toFixed(0)};${sumLs.toFixed(0)}\nOutdoor air ${A.OA_Ls} L/s;;;;;;;${oaS.toFixed(0)};${oaL.toFixed(0)};\nCOIL TOTAL W;${coilW.toFixed(0)};kW;${(coilW/1000).toFixed(2)};TR;${(coilW/3517).toFixed(2)}\n`;
fs.writeFileSync('loads.json',JSON.stringify(out,null,1));fs.writeFileSync('loads.csv',csv);
fs.writeFileSync('loads_assumptions.txt',`COOLING LOAD - PRELIMINARY HAND CALCULATION
Location: El Mahalla El Kubra, Egypt (about ${A.lat}N, ${A.lon}E, ~${A.elev_m} m)
Design: outdoor ${A.Tout}C DB / humidity ratio ${A.Wout_gkg} g/kg; indoor ${A.Tin}C / ${A.Win_gkg} g/kg (50% RH). VERIFY against ASHRAE / Egyptian Code climate data.
Building: apartment on an intermediate floor (no roof, no floor gain), ceiling height ${A.H} m. Plan top = SOUTHEAST (confirmed by user): top wall faces SE, right wall SW, left wall NE, bottom NW.
Walls U=${A.Uwall} W/m2K (200 mm hollow brick, plastered); glass single clear U=${A.Uglass}, SC=${A.SC} (curtains), CLF ${A.CLF}.
CLTD walls SE/NE/SW = ${A.CLTDwall.SE}/${A.CLTDwall.NE}/${A.CLTDwall.SW} K; glass CLTD ${A.CLTDglass} K; SHGF SE/NE/SW = ${A.SHGF.SE}/${A.SHGF.NE}/${A.SHGF.SW} W/m2. Approximate values, not table look-ups.
Internal: lights ${A.light_Wm2} W/m2; people ${A.people.sens} W sensible + ${A.people.lat} W latent each; TV/appliances per room.
Shading: neighbouring taller buildings, reported shade on the balcony; solar on glass x0.6 (estimate, not measured). Floor 5 of 14: no roof or floor gain.
Shading: neighbouring taller buildings, reported shade on the balcony; solar on glass x${A.shade} (estimate, not measured). Floor 5 of 14: no roof or floor gain.
Window sizes: living SE 1.9x1.5; bedroom SE 2x(0.8x1.5) + balcony door 0.8x2.1; none elsewhere (from the chosen sketch).
Outdoor air + infiltration ${A.OA_Ls} L/s at the coil. Safety factor ${A.safety}. Supply air delta-T ${A.dTsupply} K.
Not done: hourly peak search, real solar tables, wall/roof time lag, duct gains. Replace with HAP (or a table-based method) before final selection.
`);
console.log(csv);
