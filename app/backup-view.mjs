import {inAndroid} from './android.mjs';
import {h,btn,sel} from './html.mjs';
import {uuid,backup} from './library.mjs';
export function when(t){
 if(!t)return '尚未保存';
 const d=new Date(t),pad=n=>String(n).padStart(2,'0');
 return (d.getMonth()+1)+'月'+d.getDate()+'日 '+[d.getHours(),d.getMinutes(),d.getSeconds()].map(pad).join(':')
}
// Shell is the pristine build template. It never contains the current DOM, other
// editions' sample data, local history, or file permissions.
export function portablePage(shell,runtime,rs,pack=null){
 const seed={samples:[],portable:{pack,id:uuid(),at:Date.now(),data:JSON.parse(backup(rs))}};
 const encoded=JSON.stringify(seed).replaceAll('<','\\u003c').replaceAll('\u2028','\\u2028').replaceAll('\u2029','\\u2029');
 return shell.replace('/*SCRIPT*/',()=>runtime).replace('/*SEED*/',()=>encoded)
}
export function saveLabel(vault){
 const {file,pending,blocked}=vault.status;
 if(blocked)return ['保存已暂停 · 请备份','保存暂停',true];
 if(pending&&!vault.current())return ['正在保存至本机','保存中',false];
 if(vault.fileSaved())return ['●　文件已同步','已同步',false];
 if(!vault.current())return ['仅本次会话 · 请备份','仅本次 · 请备份',true];
 if(['changed','permission','error'].includes(file.state))return ['本机已存 · 请检查备份','备份待查',true];
 return ['●　已保存至此设备','已保存',false]
}
export function storageNotice(vault){
 const s=vault.status;
 if(s.blocked)return s.blocked;
 if(!s.pending&&!vault.current()&&!vault.fileSaved())return '未能在本机保存军表。关闭前请导出 JSON 或随身版。';
 if(['changed','permission','error'].includes(s.file.state))return s.file.detail+' 军表保留在本机。';
 return ''
}
export function storagePanel(vault,count){
 const s=vault.status,f=s.file,both=s.database==='ready'&&s.local==='ready',info=storageNotice(vault);
 const where=both?'本机已保存两份副本':s.database==='ready'?'本机数据库已保存':s.local==='ready'?'本机已保存':'本机存储不可用';
 const line=info||((s.pending?'正在保存':where)+'　·　'+when(s.at));
 const android=inAndroid();
 const action=!android&&s.persisted===false?btn('retain','申请长期保留','','link'):'';
 const fileState={off:'未关联',ready:'已同步',writing:'正在写入',permission:'等待授权',changed:'文件已变更',error:'写入中断'}[f.state];
 return `<div class="vault-top ${info?'warning':''}"><b>${count} 份军表</b> <span>${h(line)}</span></div>
 <div class="vault-actions">
 ${btn('saveall','导出全部 JSON','','primary')}${btn('restore','导入 JSON 备份')}
 ${btn('portable','保存随身版 HTML')}${btn('history','找回军表 · '+s.history.length+' 个版本','',s.history.length?'':'muted')}
 </div>
 <p>换设备或更新前请导出一份 JSON。导入只追加军表。随身版把应用和当前全部军表存成一个独立文件，包含原文，之后的编辑不会自动写回文件。</p>
 ${android?'<p>军表自动保存在此应用中。导出时可使用安卓文件选择器，选好目录再保存。</p>':f.available?`<section class="filebox"><h3>文件自动备份 <span class="badge">${fileState}</span></h3>
 ${f.name?'<strong>'+h(f.name)+'</strong>'+(f.at?'　'+when(f.at):''):''}
 <p>${h(f.detail||(!f.name?'选择一个新的 JSON 文件。每次修改后，工坊会自动把全库写进这个文件。':'每次修改后更新此文件。断开关联会保留已写入的文件。'))}</p>
 <div class="flex">${!s.blocked&&!['writing'].includes(f.state)?(f.state==='permission'||f.state==='error'?btn('resumeFile','重新授权','','primary'):'')+btn('connectFile',f.name?'另选新文件':'关联新文件') : ''}${f.name&&f.state!=='writing'?btn('stopFile','断开关联','','ghost'):''}</div></section>`:'<p>此浏览器不提供文件自动写入，可下载 JSON 或随身版。</p>'}
 <div class="retain">${android?'':s.persisted===true?'浏览器已允许长期保留数据。':s.persisted===false?'浏览器尚未授予长期保留。':''}${action}
 <small>${android?'卸载应用或清除应用数据会移除本机记录。':'清除浏览器数据仍会移除本机记录。'}${s.database==='ready'?'版本记录最多保留 8 份。':'本机版本记录当前不可用。'}${s.local==='full'?'本地存储空间已满。':''}</small></div>
 ${s.blocked&&s.blocked.includes('原存档')?btn('damaged','导出无法读取的原存档'):''}`
}
export function backupView(vault,count,examples,portable){
 return `<div id="vault">${storagePanel(vault,count)}</div>
 ${portable?'<p>这份随身版使用独立军表库，起始快照取自 '+when(portable.at)+'。</p>':''}
 ${examples?btn('examples','补回缺少的样表','','link'):''}`
}
export function versionsPanel(history,id,rosters){
 if(!history.length)return '<p>尚无早期版本。本机数据库可用时，编辑军表后会保留近期版本。</p>';
 return `<p>选择修改前的版本，点一份军表将其找回为副本。当前军表都会保留。</p>
 ${sel('version',history.map(v=>[v.id,when(v.at)+' · '+v.reason+' · '+v.n+' 份']),id,'class="full" aria-label="选择保存版本"')}
 <div class="version-list">${rosters.map((r,i)=>`<button data-a="recover" data-v="${i}" class="picker"><span><strong>${h(r.name)}</strong><small>${h(r.faction)}　·　${r.units.length} 单位</small></span><b>找回副本</b></button>`).join('')||'<p>此时军表库为空。</p>'}</div>`
}
