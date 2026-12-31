const fmt=n=>n>0&&n<.005?'&lt;0.01':Math.max(0,n).toFixed(2),percent=p=>p<=0?'0%':p<.0001?'&lt;0.01%':p>=1-1e-13?'100%':p>.99995?'&gt;99.99%':(100*p).toFixed(2)+'%';
function signed(v){
 if(Math.abs(v)<1e-10)return '0';
 return (v>0?'+':'−')+(Math.abs(v)<.005?'&lt;0.01':Math.abs(v).toFixed(2))
}
function heat(v){
 const pal=state.dir==='A'?[[244,248,248],[209,236,225],[140,208,186],[63,157,135],[20,112,99],[9,72,66]]:[[249,247,243],[250,230,207],[244,196,151],[223,146,95],[175,79,43],[115,47,30]];
 const x=bound(v,0,1)*5,i=Math.min(4,Math.floor(x)),rgb=pal[i].map((v,j)=>Math.round(v*(1-(x-i))+pal[i+1][j]*(x-i)));
 return ['rgb('+rgb.join(',')+')',rgb[0]*.28+rgb[1]*.6+rgb[2]*.12>135?'#122f38':'white']
}
function renderMatrix(recalc){
 const c=state.dir==='A',wipe=state.metric==='wipe',s=live();
 const head=(u,side,i)=>'<span class="axisName'+(u.deck?' deck-axis':'')+'">'+(u.deck?u.short.replace(' · ','<br>'):u.short)+'</span><small>T'+u.t+'　'+u.hp+'W · '+u.count+'模</small><button class="axisTarget" data-unit-axis="'+side+'" data-index="'+i+'" aria-label="单队对比 '+u.short+'"></button>';
 const band=Array.from({length:11},(_,i)=>heat(i/10)[0]).join(',');
 document.documentElement.style.setProperty('--heat','linear-gradient(90deg,'+band+')');
 $('unitkey').innerHTML=(wipe?'满血整队击杀概率':'期望伤害 / 击杀数');
 $('legendLabel').textContent=wipe?'灭队率':'扣血占比';
 $('pinBtn').classList.toggle('on',!!pinned);
 $('pinBtn').innerHTML=icon('pin')+(pinned?'取消对照':'固定对照');
 $('pinBtn').setAttribute('aria-pressed',!!pinned);$('ref').hidden=!pinned;
 if(pinned)$('ref').innerHTML='<b>对照</b>　'+pinned.caption+'　｜　第二行显示'+(wipe?'灭队率变化（百分点）':'伤害 / 击杀数变化');
 let html='<thead><tr><th scope="col">'+'<span class="desktopText">↓ '+Aname+(c?'进攻':'防守')+'<small>→ '+Bname+(c?'防守':'进攻')+'</small></span><span class="compactText">↓ A '+(c?'进攻':'防守')+'<small>→ B '+(c?'防守':'进攻')+'</small></span></th>'+cols.map((x,j)=>'<th scope="col" title="'+x.long+' · '+x.points+' 分" data-col="'+j+'">'+head(x,'B',j)+'</th>').join('')+'</tr></thead><tbody>';
 if(recalc)grid=arr.map((r,i)=>cols.map((z,j)=>calculate(c?r:z,c?z:r,s)));
 for(const [i,r] of arr.entries()){
  html+='<tr><th scope="row" title="'+r.long+' · '+r.points+' 分" data-row="'+i+'">'+head(r,'A',i)+'</th>';
  for(const [j,z] of cols.entries()){
   const x=grid[i][j],a=c?r:z,t=c?z:r,v=wipe?x.wipe:x.dmg/t.hp;
   const [bg,fg]=heat(v);
   const label=a.short+' → '+t.short+'　'+(x.contact?'伤害 '+fmt(x.dmg)+' / 击杀 '+fmt(x.kills)+'　灭队 '+percent(x.wipe):'无可用攻击');
   let value=x.contact?(wipe?percent(x.wipe):'<span class="pair">'+fmt(x.dmg)+'<i>/</i><span>'+fmt(x.kills)+'</span></span>'):'—';
   if(pinned){
    const p=pinned.grid[i][j];
    value+='<small class="diff">'+(wipe?signed(100*(x.wipe-p.wipe)):signed(x.dmg-p.dmg)+' / '+signed(x.kills-p.kills))+'</small>'
   }
   html+='<td '+(x.contact?'style="background:'+bg+';color:'+fg+'"':'class="blank"')+'><button class="cell'+(pinned?' delta':'')+'" id="m'+i+'-'+j+'" data-i="'+i+'" data-j="'+j+'" title="'+label+'" aria-label="'+label+'">'+value+'</button></td>'
  }
  html+='</tr>'
 }
 sizeGrid();
 $('matrix').innerHTML=html+'</tbody>';
 updateSelection()
}
