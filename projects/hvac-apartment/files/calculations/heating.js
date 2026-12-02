// Preliminary winter heating load (steady state, no solar, no internal gains). El Mahalla El Kubra.
const fs=require('fs');
const A={Tout:5,Tin:21,H:3.0,Uwall:1.4,Uglass:5.6,OA_Ls:25,safety:1.10}; // Tout = ASSUMED winter design temp, verify
const dT=A.Tin-A.Tout;
const wall=(len,gl)=>(len*A.H-gl)*A.Uwall*dT, glass=a=>a*A.Uglass*dT;
const R={
 living:{env:wall(3.85,2.85)+wall(3.95,0),gl:glass(2.85)},
 kitchen:{env:wall(1.9,0),gl:0},
 bedroom:{env:wall(3.95,4.1)+wall(3.55,0),gl:glass(4.1)},
 hall:{env:wall(4.95,0),gl:0}};
let csv='room;envelope_W;glass_W;total_W(+10%)\n',sum=0;
for(const [k,r] of Object.entries(R)){const t=(r.env+r.gl)*A.safety;sum+=t;csv+=`${k};${r.env.toFixed(0)};${r.gl.toFixed(0)};${t.toFixed(0)}\n`;}
const oa=1.2*1.006*A.OA_Ls*dT; // ventilation + infiltration at coil
const total=sum+oa;
const supplyLs=390, dTsup=total/(1.2*1.006*supplyLs);
csv+=`\nOutdoor air ${A.OA_Ls} L/s;;;${oa.toFixed(0)}\nTOTAL HEATING;;;${total.toFixed(0)}\nSupply air at ${supplyLs} L/s needs only +${dTsup.toFixed(1)} K (supply temp about ${(A.Tin+dTsup).toFixed(0)} C)\n`;
csv+=`Assumptions: outdoor ${A.Tout} C, indoor ${A.Tin} C, U wall ${A.Uwall}, U glass ${A.Uglass}, no solar gain, intermediate floor (no roof/floor loss), safety 10%.\n`;
fs.writeFileSync('heating.csv',csv);fs.writeFileSync('heating.json',JSON.stringify({total,sum,oa,dTsup}));console.log(csv);
