import {btn,h} from './html.mjs';
import {release} from './online-source.mjs';
const link=(url,label)=>`<a href="${url}" rel="noopener noreferrer" target="_blank">${label} ↗</a>`;
export function sourceCredit(){
 return link('https://40kdc.alpacasoft.dev/','Powered by 40kdc-data')
}
export function sourceAction(ctx){
 if(ctx.portable||ctx.online)return '';
 return ctx.cached?btn('cached','使用已下载数据','','primary'):btn('online','一键获取真实数据','','primary')
}
function attribution(){
 return `<p class="src-license">${sourceCredit()}<br>© 2026 Alpaca Software 与 40kdc 社区贡献者。社区整理内容依 ${link('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0')} 使用。本机筛选、转换并补充部分中文别名。原作权利由各权利方保留。</p>`
}
export function sourcePanel(ctx){
 if(ctx.portable)return ctx.online?attribution():'';
 const main=ctx.cached||ctx.online?btn('online','重新下载同一版','','secondary'):sourceAction(ctx);
 return `<section class="src-panel">
 <div class="src-heading"><div><h3>实战数据</h3><small>11 版　·　${release.date}　·　2.36 MB</small></div>
 ${ctx.online?'<span class="src-chip">正在使用</span>':ctx.cached?'<span class="src-chip">已下载</span>':''}</div>
 <p>按需从 ${link('https://pypi.org/project/wh40kdc/'+release.version+'/','PyPI')} 获取社区版 wh40kdc ${release.version}。校验后可离线使用，不会上传军表，也不会后台更新。</p>
 <div class="pack-ops">${ctx.cached&&!ctx.online?sourceAction(ctx):''}${main}${btn('choosearchive','选择已下载的压缩包')}</div>
 <details class="src-more"><summary>内容范围与离线下载</summary>
 <p>包含有分值的常规单位、武器档位、配装、团策与强化。不含传奇和巡逻队专用卡。保留英文名和部分中文别名。特殊编组和未实现的条件请对照原卡。</p>
 <p>实卡与演练各提供五份小型试算表。上位表请点「赛事参考」。部分特保和武器档已按同版资料修正，详见${link('https://github.com/Harugasuki1104/roster-lab/blob/v0.2.0/PACKS.md','版本核对记录')}。Wolf Guard Headtakers 的分数需人工确认。</p>
 <p>也可用浏览器${link(release.url,'下载原文件')}，在这里选择 ${release.name}，无需解压。</p>
 <small>SHA-256　<code>${release.sha}</code></small></details>
 ${attribution()}</section>`
}
export function sourceProgress(){
 return `<div class="src-progress"><p id="source-status" role="status" aria-live="polite">正在准备…</p>
 <progress id="source-meter" value="0" max="100" aria-label="数据准备进度"></progress>
 <small>${sourceCredit()}　·　${release.date}</small>
 <p>校验完成后自动切换。原有军表会保存在各自的数据包中。</p></div>`
}
export function sourceFailure(msg,ctx){
 return `<div class="src-error" role="alert"><strong>未切换数据包</strong><p>${h(msg)}</p>当前军表和数据仍可使用。</div>
 <p>若无法直接联网，可${link(release.url,'用浏览器下载原文件')}，再选择压缩包。无需解压。</p>
 <div class="pack-ops">${btn('online','重新下载','','primary')}${btn('choosearchive','选择已下载的压缩包')}${ctx.cached&&!ctx.online?sourceAction(ctx):''}</div>${attribution()}`
}
