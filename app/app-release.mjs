import {inAndroid} from './android.mjs';
import {compareVersions} from './source-index.mjs';
import {btn,h} from './html.mjs';

export const appVersion='0.2.8';
export const repoURL='https://github.com/Harugasuki1104/roster-lab';
export const latestURL=repoURL+'/releases/latest';
export const appIndex='https://api.github.com/repos/Harugasuki1104/roster-lab/releases/latest';
const releaseLink='<a class="rl-release-link" href="'+latestURL+'" target="_blank" rel="noopener noreferrer">GitHub 最新正式版 ↗</a>';
export function checkAppRow(){
 return `<div class="rl-release-row"><div><b>军表工坊 v${appVersion}</b><small>应用程序 · HTML / Android</small></div>
 <div>${btn('appupdates','检查应用更新','','secondary')}${releaseLink}</div></div>`
}
export function appStatus(latest){
 if(!latest||latest.draft!==false||latest.prerelease!==false||typeof latest.tag_name!=='string'||
    !/^v\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(latest.tag_name)||
    latest.html_url!==repoURL+'/releases/tag/'+latest.tag_name)throw Error('GitHub 版本信息不完整。');
 const version=latest.tag_name.slice(1);
 return {version,comparison:compareVersions(version,appVersion)}
}
export async function checkApp(signal,request=globalThis.fetch){
 const target=inAndroid()?'/roster/app-release.json':appIndex;
 const result=await request(target,{method:'GET',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'no-store',signal});
 if(result.status!==200||result.redirected||!result.body)throw Error('无法连接 GitHub。');
 const body=new Uint8Array(256*1024),reader=result.body.getReader();let n=0;
 try{
  while(true){
   const {done,value}=await reader.read();
   if(done)break;
   if(n+value.length>body.length)throw Error('版本信息超过上限。');
   body.set(value,n);n+=value.length
  }
 }finally{reader.cancel().catch(()=>{})}
 return appStatus(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(body.subarray(0,n))))
}
export function appUpdatePanel(){
 return `<section class="rl-release-view">
 <small>当前应用　v${appVersion}</small>
 <h3 id="app-check-result" role="status" aria-live="polite">正在查询 GitHub 正式版…</h3>
 <p>下载 HTML 或安卓 APK 请前往原仓库。更换 HTML 文件前，建议先在「备份与恢复」中导出军表。</p>
 <div class="pack-ops">${releaseLink}<a href="${repoURL}" target="_blank" rel="noopener noreferrer">项目主页 ↗</a></div>
 <p class="hint">普通 FAQ 和分数变动可在「数据包」内更新，此处只检查应用程序。</p></section>`
}
export function statusText(state){
 if(!state)return '暂时无法查询，请直接查看 GitHub 最新正式版。';
 return state.comparison>0?'发现新版本 v'+h(state.version):state.comparison===0?'当前已是最新正式版':'当前版本高于已发布的 v'+h(state.version)
}
