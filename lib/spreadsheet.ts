import {columnLabel} from './formulas';
export type CellPoint=[number,number];
export function cellRange(a:CellPoint,b:CellPoint){return{top:Math.min(a[0],b[0]),bottom:Math.max(a[0],b[0]),left:Math.min(a[1],b[1]),right:Math.max(a[1],b[1])};}
export function translateFormula(value:string,dr:number,dc:number){
  if(!value.startsWith('='))return value;
  return value.replace(/(\$?)([A-Z]+)(\$?)(\d+)/gi,(_,lockCol:string,col:string,lockRow:string,row:string)=>{
    let index=0;for(const char of col.toUpperCase())index=index*26+char.charCodeAt(0)-64;
    const nextCol=index-1+(lockCol?0:dc),nextRow=Number(row)-1+(lockRow?0:dr);
    return nextCol<0||nextRow<0?'#REF!':`${lockCol}${columnLabel(nextCol)}${lockRow}${nextRow+1}`;
  });
}
export function pasteCells(rows:string[][],headers:string[],start:CellPoint,values:string[][]){
  const height=Math.max(rows.length,start[0]+values.length),width=Math.max(headers.length,start[1]+Math.max(0,...values.map(row=>row.length)));
  if(height>1000||width>100||height*width>10000)throw new Error('Keep tables within 10,000 cells, 1,000 rows, and 100 columns.');
  const next=Array.from({length:height},(_,r)=>Array.from({length:width},(_,c)=>rows[r]?.[c]??''));
  values.forEach((row,r)=>row.forEach((value,c)=>{next[start[0]+r][start[1]+c]=value;}));
  return{rows:next,headers:Array.from({length:width},(_,i)=>headers[i]??columnLabel(i))};
}
export const formulaSuggestions=[
  {label:'SUM',insert:'SUM(',description:'Add a range · SUM(A1:A10)'},
  {label:'AVERAGE',insert:'AVERAGE(',description:'Mean of a range'},
  {label:'MIN',insert:'MIN(',description:'Smallest value'},
  {label:'MAX',insert:'MAX(',description:'Largest value'},
  {label:'COUNT',insert:'COUNT(',description:'Count numeric cells'},
  {label:'ROUND',insert:'ROUND(',description:'Round a number · ROUND(A1, 2)'},
  {label:'ABS',insert:'ABS(',description:'Absolute value'},
  {label:'SQRT',insert:'SQRT(',description:'Square root'},
  {label:'FLOOR',insert:'FLOOR(',description:'Round down'},
  {label:'CEIL',insert:'CEIL(',description:'Round up'},
];
export const mathSuggestions=['sin','cos','tan','asin','acos','atan','sqrt','abs','log','exp','floor','ceil','pow'].map(label=>({label,insert:`${label}(`,description:`${label}(x) · mathematical function`})).concat([{label:'pi',insert:'pi',description:'Circle constant π'},{label:'a',insert:'a',description:'Adjustable parameter'}]);
