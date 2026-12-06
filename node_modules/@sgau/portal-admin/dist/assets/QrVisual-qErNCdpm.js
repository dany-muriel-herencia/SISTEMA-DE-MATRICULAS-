import{c as f,r as x,j as m}from"./index-Cn7kFR-_.js";/**
 * @license lucide-react v0.383.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const v=f("Printer",[["path",{d:"M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2",key:"143wyd"}],["path",{d:"M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6",key:"1itne7"}],["rect",{x:"6",y:"14",width:"12",height:"8",rx:"1",key:"1ue0tg"}]]);/**
 * @license lucide-react v0.383.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const w=f("Wallet",[["path",{d:"M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1",key:"18etb6"}],["path",{d:"M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4",key:"xoc0q4"}]]),A=({value:h,size:c=84,className:p=""})=>{const u=x.useMemo(()=>{const a=Array.from({length:21},()=>Array(21).fill(!1)),s=(t,e)=>{for(let i=0;i<7;i++)for(let r=0;r<7;r++){const d=i===0||i===6||r===0||r===6,g=i>=2&&i<=4&&r>=2&&r<=4;a[t+i][e+r]=d||g}};s(0,0),s(0,14),s(14,0);const o=h||"UNJBG-SGAU-VERIFICADO";let n=2166136261;for(let t=0;t<o.length;t++)n^=o.charCodeAt(t),n=Math.imul(n,16777619);for(let t=0;t<21;t++)for(let e=0;e<21;e++){const i=t<8&&e<8,r=t<8&&e>=13,d=t>=13&&e<8;if(!(i||r||d)){if(t===6||e===6){a[t][e]=(t+e)%2===0;continue}n^=t*31+e*17+o.charCodeAt((t*21+e)%o.length)>>>0,n=Math.imul(n,16777619),a[t][e]=(n&1)===1}}return a},[h]);return m.jsx("svg",{width:c,height:c,viewBox:"0 0 21 21",className:`bg-white p-1 rounded border border-slate-300 shrink-0 ${p}`,"aria-label":"Código QR de verificación institucional",children:u.map((l,a)=>l.map((s,o)=>s?m.jsx("rect",{x:o,y:a,width:1,height:1,fill:"#0A2540"},`${a}-${o}`):null))})};export{v as P,A as Q,w as W};
