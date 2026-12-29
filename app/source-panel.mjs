import {btn,h} from './html.mjs';
import {canUseBundle} from './bundled.mjs';
import {bundledSource,release,compareVersions} from './source-index.mjs';
import {appVersion,repoURL,checkAppRow} from './app-release.mjs';
const link=(url,label)=>`<a href="${h(url)}" rel="noopener noreferrer" target="_blank">${h(label)} ↗</a>`;
export function sourceCredit(){
 return link('https://40kdc.alpacasoft.dev/','Powered by 40kdc-data')
}
export function sourceAction(ctx){
 if(ctx.portable)return '';
 if(ctx.online)return (canUseBundle(ctx)?btn('bundled','使用内置 '+bundledSource.version):'')+btn('online','更新数据','','primary');
 if(!ctx.cached&&canUseBundle(ctx))return btn('bundled','使用内置实战数据','','primary');
 return ctx.cached?btn('cached','使用已下载数据','','primary'):btn('online','一键获取真实数据','','primary')
}
function attribution(){
 return `<p class="src-license">${sourceCredit()}<br>© 2026 Alpaca Software 与 40kdc 社区贡献者。社区整理内容依 ${link('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0')} 使用。已筛选数值、转换配装与地图并补充部分中文别名。原作权利由各权利方保留。</p>`
}
const project='https://pypi.org/project/wh40kdc/';
const size=i=>(i.bytes/1e6).toFixed(2)+' MB';
function archiveFor(ctx){
 const i=ctx.installed;
 if(ctx.offered&&(!i||compareVersions(ctx.offered.version,i.version)>0))return ctx.offered;
 return i||(ctx.snapshot?bundledSource:release)
}
export function sourcePanel(ctx){
 if(ctx.portable)return (ctx.online?attribution():'')+checkAppRow();
 const info=ctx.installed,prev=ctx.previous,disk=archiveFor(ctx);
 const newer=prev&&info&&compareVersions(prev.version,info.version)>0;
 const inside=!!ctx.snapshot&&(!info||info.version===bundledSource.version);
 const tag=ctx.online?(inside?'正在使用 · 内置':'正在使用'):ctx.cached?'已保存':inside?'内置可用':info?'待恢复':'按需下载';
 const source=info?`<div class="src-values"><div><small>规则日期 · 11 版</small><b>${h(info.date)}</b></div><div><small>社区数据包</small><b>${link(project+info.version+'/','wh40kdc '+info.version)}</b></div></div>`:
  inside?`<p>随附实战数据 ${h(bundledSource.version)} · ${h(bundledSource.date)}，无需下载。</p>`:
  `<p>从 ${link(project,'PyPI')} 读取最新稳定版，检查版本、文件校验值和数据结构。基础版 ${h(release.version)} 约 ${size(release)}。</p>`;
 const note=ctx.online?'点击后检查新版。有兼容更新时自动下载并重算军表分数，保留手填分数。':ctx.cached?'打开实战库后，可在首页更新数据。':inside?'直接打开即可离线建表和计算。':'获取完成后可离线建表和计算。';
 return `<section class="src-panel">
 <div class="src-heading"><h3>实战数据</h3><span class="src-chip">${tag}</span></div>
 ${source}<p>${note}不会后台更新或上传军表。</p>
 <div class="pack-ops">${sourceAction(ctx)}${btn('choosearchive','选择已下载的压缩包')}</div>
 ${ctx.online&&prev?`<div class="src-history"><div><b>${newer?'较新版':'上一版'}　${h(prev.version)} · ${h(prev.date)}</b>${ctx.summary?`<small>${h(ctx.summary)}</small>`:''}</div>${btn('rollback',newer?'恢复较新版':'回退上一版')}</div>`:''}
 <details class="src-more"><summary>数据范围与离线导入</summary>
 <p>包含有分值的常规单位、武器档位、配装、团策与强化。不含传奇和巡逻队专用卡。保留英文名和部分中文别名。特殊编组和未实现的条件请对照原卡。</p>
 <p>数据日期取自社区包的单位价目。官方 FAQ 与社区更新可能有时间差。实卡与演练各提供五份小型试算表。${[release.version,bundledSource.version].includes(info?.version)?'Wolf Guard Headtakers 的分数需人工确认。':''}${link(repoURL+'/blob/v'+appVersion+'/PACKS.md','核对记录')}</p>
 <p>${link(disk.url,'下载 '+disk.name)}（${size(disk)}），选择原文件即可，无需解压。导入只接受已取得校验值的版本。首次导入新版前请先在本机点击更新，读取版本索引。</p>
 <small>压缩包 SHA-256　<code>${h(disk.sha)}</code></small></details>
 ${attribution()}</section>${checkAppRow()}`
}
export function sourceProgress(ctx,action){
 const local=['rollback','cached','archive','bundled'].includes(action);
 return `<div class="src-progress"><p id="source-status" role="status" aria-live="polite">正在准备…</p>
 <progress id="source-meter" value="0" max="100" aria-label="数据准备进度"></progress>
 <small>${sourceCredit()}${ctx.installed?'　·　当前 '+h(ctx.installed.version):''}</small>
 <p>${local?'正在检查本机数据。':'仅在有兼容新版时下载数据包。'}校验通过后自动切换，原军表会保留。</p></div>`
}
export function sourceCurrent(info){
 return `<div class="src-panel src-ok" role="status"><span class="src-chip">已是最新数据</span>
 <h3>11 版 · ${h(info.date)}</h3><p>${link(project+info.version+'/','wh40kdc '+info.version)} 已在本机保存，本次没有重复下载压缩包。</p>
 <small>以上是社区包中的规则日期。官方 FAQ 发布后，社区整理可能稍有延迟。</small></div>`
}
export function sourceFailure(msg,ctx){
 const disk=archiveFor(ctx);
 return `<div class="src-error" role="alert"><strong>未切换数据包</strong><p>${h(msg)}</p>当前军表和数据仍可使用。</div>
 <p>若无法直接联网，可${link(disk.url,'用浏览器下载 '+disk.name)}，再选择压缩包。无需解压。</p>
 <div class="pack-ops">${btn('online','重试','','primary')}${btn('choosearchive','选择已下载的压缩包')}${!ctx.installed&&!ctx.snapshot?btn('baseline','获取基础版 · '+release.date):''}${!ctx.online&&(ctx.cached||canUseBundle(ctx))?sourceAction(ctx):''}${ctx.online&&canUseBundle(ctx)?btn('bundled','使用内置数据'):''}</div>${checkAppRow()}${attribution()}`
}
