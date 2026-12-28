export function h(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
export function btn(a,t,v='',cls=''){return `<button class="${cls}" data-a="${a}" data-v="${h(v)}">${t}</button>`}
export function options(xs,val){return xs.map(x=>{const [v,t]=Array.isArray(x)?x:[x,x];return `<option value="${h(v)}" ${String(v)===String(val)?'selected':''}>${h(t)}</option>`}).join('')}
export function sel(key,xs,v,attr=''){return `<select data-field="${key}" ${attr}>${options(xs,v)}</select>`}
export function field(key,v,attr=''){return `<input data-field="${key}" value="${h(v)}" ${attr}>`}
export function num(key,v,max=100,min=1){return field(key,v,`type="number" min="${min}" max="${max}"`)}
export function badge(s){return `<span class="badge">${h(s)}</span>`}
export function title(tag,name,actions='',note=''){return `<div class="title"><div><small class="tag">${tag}</small><h1>${name}</h1>${note?'<p>'+note+'</p>':''}</div><div class="flex">${actions}</div></div>`}
export function warnings(w){return w.length?`<div class="notice">${w.map(x=>'<div>'+h(x)+'</div>').join('')}</div>`:''}
