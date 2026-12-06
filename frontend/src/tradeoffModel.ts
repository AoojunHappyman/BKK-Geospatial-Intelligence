import type {District,MetricKey} from './types';
export const tradeoffCriteria=[
 {key:'transit_coverage',label:'พื้นที่ใกล้รถไฟฟ้า 800 ม.',prefer:'มากกว่า',higher:true},
 {key:'population_density',label:'ความหนาแน่นประชากร',prefer:'น้อยกว่า',higher:false},
 {key:'healthcare_per_100k',label:'ศูนย์สุขภาพต่อแสนคน',prefer:'มากกว่า',higher:true},
] satisfies {key:MetricKey;label:string;prefer:string;higher:boolean}[];
export function districtTradeoffs(focus:District,other:District){return tradeoffCriteria.map(c=>{
 const a=focus[c.key],b=other[c.key];
 const delta=a==null||b==null?null:a-b;
 return {...c,a,b,delta,outcome:delta===null?'missing':delta===0?'equal':(c.higher?delta>0:delta<0)?'advantage':'tradeoff'};
});}
