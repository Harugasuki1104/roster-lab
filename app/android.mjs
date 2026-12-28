// Only the offline Android activity supplies this origin and a private MessagePort.
// Opening an exported page in any browser keeps ordinary Blob downloads.
export function inAndroid(host=globalThis){
 return host.location?.origin==='https://appassets.androidplatform.net'&&
  host.location.pathname==='/roster/index.html'&&/\bRosterLabApp\/[\d.]+/.test(host.navigator?.userAgent||'')
}
export function* fileMessages(file,text){
 yield 'save:'+file.replace(/[<>:"/\\|?*\x00-\x1f\x7f]/g,'_');
 for(let i=0;i<text.length;){
  let end=Math.min(i+32768,text.length);
  if(end<text.length&&/[\uD800-\uDBFF]/.test(text[end-1]))end--;
  yield 'data:'+text.slice(i,end);
  i=end
 }
 yield 'end'
}
export function androidFiles(notify,host=globalThis){
 if(!inAndroid(host))return null;
 let port=null,busy=false;
 const receive=e=>{
  if(e.data!=='roster-lab:android'||!e.ports?.length||port)return;
  port=e.ports[0];
  host.removeEventListener('message',receive);
  port.onmessage=({data})=>{
   busy=false;
   notify(data==='ok'?'文件已保存':data==='cancel'?'已取消保存':data==='large'?'文件过大，请分批导出军表':'文件未保存，请检查存储空间或选择其他位置')
  };
  port.start()
 };
 host.addEventListener('message',receive);
 return {save(file,text){
  if(!port)return notify('文件选择器尚未就绪，请稍后重试');
  if(busy)return notify('请先完成上一次保存');
  if(text.length>32*1024*1024)return notify('文件过大，请分批导出军表');
  busy=true;
  try{for(const part of fileMessages(file,text))port.postMessage(part)}
  catch(error){busy=false;notify('无法导出文件，请重新打开工坊再试')}
 }}
}
