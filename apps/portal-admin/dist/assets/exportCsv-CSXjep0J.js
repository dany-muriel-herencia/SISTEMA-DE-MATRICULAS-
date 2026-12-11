import{c as a}from"./index-Dc0KheD_.js";/**
 * @license lucide-react v0.383.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const v=a("Download",[["path",{d:"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4",key:"ih7n3h"}],["polyline",{points:"7 10 12 15 17 10",key:"2ggqvy"}],["line",{x1:"12",x2:"12",y1:"15",y2:"3",key:"1vk2je"}]]);function y(n,r,d){const c=t=>{const o=t==null?"":String(t);return/[",\r\n;]/.test(o)?`"${o.replace(/"/g,'""')}"`:o},i="\uFEFF"+[r.map(c).join(","),...d.map(t=>t.map(c).join(","))].join(`\r
`),l=new Blob([i],{type:"text/csv;charset=utf-8;"}),s=URL.createObjectURL(l),e=document.createElement("a");e.href=s,e.setAttribute("download",n.endsWith(".csv")?n:`${n}.csv`),document.body.appendChild(e),e.click(),document.body.removeChild(e),URL.revokeObjectURL(s)}export{v as D,y as d};
