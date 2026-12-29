import {inchGrid} from './map-dimensions.mjs';
// Navigation and deployment geometry. Only this edition has been checked against pp. 7–53.
export const guideFile = {
 date:'2026-12-09', version:'2026.12',
 url:'https://assets.warhammer-community.com/eng_09-12_warhammer40k_event_companion-nhuujbdwr1-bkjc4crzf4.pdf',
 hash:'a71bb5889d3b254ce8e76aaee99f0a4fca9b1fe651d5fe8798ad505de135114c',
 bytes:19467138, pages:93
};
export const missions = [
 ['占领与坚守','绿','#266639','Take and Hold'],
 ['肃清敌人','红','#a6313c','Purge the Foe'],
 ['干扰','蓝','#225e98','Disruption'],
 ['侦察','青','#117f7a','Reconnaissance'],
 ['重要资产','黄','#916308','Priority Assets']
].map(([name,color,ink,en])=>({name,color,ink,en}));

export function missionId(text){
 const s=String(text||'').trim().toLowerCase().replaceAll('侦查','侦察');
 return missions.findIndex(m=>m.name===s||m.en.toLowerCase()===s)
}

// Page of layout A, A/B/C deployment families, number of neutral objectives.
const index={
 '00':[9,'sql',3], '01':[12,'hqw',4], '02':[15,'hdw',4], '03':[18,'sql',3], '04':[21,'dhl',4],
 '11':[24,'qsw',4], '12':[27,'qsw',4], '13':[30,'hdl',4], '14':[33,'hql',4],
 '22':[36,'dsw',3], '23':[39,'sqw',4], '24':[42,'qsw',4],
 '33':[45,'sdw',4], '34':[48,'dsw',3], '44':[51,'sdw',3]
};
// Cropping only changes the reading viewport, never the user's document.
const tall=new Set([12,15,16,31,33,39,43,45,51]);
const wide=new Set([42,44]);
const compact=new Set([10,11,14,17,19,20,23,26,27,32,35,40,41,47,53]);
export function guideCrop(page){
 // Tight board bounds at the five different print scales, with a narrow
 // margin for the edge rules. Full-page view retains the outer legends.
 if(page===44)return [100,245,496,777];
 if(page===42)return [102,244,494,774];
 if(tall.has(page))return [120,268,476,750];
 if(compact.has(page))return [141,244,455,670];
 return [124,274,472,744]
}
export const zones={
 s:{name:'短边阶梯',shape:'M0 0H44V12H22V20H0Z',note:'从短边量入 20″ 和 12″，在 22″ 中线分段。',axis:'短',label:[11,8]},
 q:{name:'对角扇区',shape:'M0 0H22V21A9 9 0 0 0 13 30H0Z',note:'取相对的 22″ × 30″ 象限，留出桌心半径 9″ 的圆弧。',axis:'长',label:[10,13]},
 l:{name:'长边平推',shape:'M0 0H12V60H0Z',note:'从两条长边分别量入 12″，中间留 20″。',axis:'长',label:[6,30]},
 h:{name:'短边平推',shape:'M0 0H44V18H0Z',note:'从两条短边分别量入 18″，中间留 24″。',axis:'短',label:[22,9]},
 w:{name:'长边阶梯',shape:'M0 0H14V30H8V60H0Z',note:'从长边量入 14″ 和 8″，在 30″ 中线分段。',axis:'长',label:[7,15]},
 d:{name:'斜线相对',shape:'M0 0H44L0 30Z',note:'从短边一角连到对面长边的中点，另一方旋转 180°。',axis:'短',label:[10,9]}
};
export function battlefield(left,right,variant=0){
 if(![left,right,variant].every(Number.isInteger)||variant<0||variant>2)throw new RangeError('无效的任务或布局');
 const entry=index[String(Math.min(left,right))+Math.max(left,right)];
 if(!entry)throw new RangeError('未知任务');
 const [start,styles,count]=entry,page=start+variant;
 return {page,letter:'ABC'[variant],zone:zones[styles[variant]],style:styles[variant],count:count+2,
  revised:tall.has(page)||compact.has(page)||wide.has(page),url:guideFile.url+'#page='+page}
}
export function schematic(style,angle=0){
 const {shape,label:[x,y],axis}=zones[style];
 const rect=axis==='长'?'M-1 0V60':'M0 -1H44';
 const side=(turn,color)=>`<g transform="rotate(${turn} 22 30)" fill="${color}"><path d="${shape}" fill-opacity=".19" stroke="${color}" stroke-width=".24"/><path d="${rect}" stroke="${color}" stroke-width="1"/></g>`;
 const label=(x,y,bg,t)=>`<g transform="translate(${x} ${y}) rotate(${-angle})"><circle r="3.05" fill="${bg}"/><text y=".93" font-size="2.7" fill="white" text-anchor="middle" font-weight="bold">${t}</text></g>`;
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-3 -3 50 66" role="img" aria-label="${zones[style].name}部署区示意，实际地形见手册"><rect width="44" height="60" stroke="#829698" stroke-width=".25" fill="white"/>
 ${inchGrid(angle)}
 <path d="M22 0V60M0 30H44" stroke="#92a9a7" stroke-width=".24" stroke-dasharray="1 1"/>
 ${side(0,'#b03e43')}${side(180,'#266391')}${label(x,y,'#a72f3a','攻')}${label(44-x,60-y,'#265888','守')}
 <circle cx="22" cy="30" r=".56" fill="#496461"/></svg>`
}
