// PDF.js runs in two separate JS realms. Prefix both vendor modules, including
// the worker when it runs on the main thread. These bindings are module-local:
// neither the browser's Promise nor ArrayBuffer.prototype is modified.
// Keep native classes when present. No source text comes from the user's PDF.
const promiseSupport = `
const Promise = typeof globalThis.Promise.withResolvers === 'function'
 ? globalThis.Promise : class extends globalThis.Promise {
  static withResolvers() {
   let resolve,reject;
   const promise = new this((ok,fail)=>{ resolve=ok; reject=fail });
   return {promise,resolve,reject};
  }
 };
`;

// Older WebViews can silently produce a nearly blank page when the worker
// fails to finish a font buffer. Only the worker allocates these buffers.
const bufferSupport = `
const ArrayBuffer = typeof globalThis.ArrayBuffer.prototype.transferToFixedLength === 'function'
 ? globalThis.ArrayBuffer : class extends globalThis.ArrayBuffer {
  static [Symbol.hasInstance](value) { return value instanceof globalThis.ArrayBuffer }
  static get [Symbol.species]() { return globalThis.ArrayBuffer }
  transferToFixedLength(length=this.byteLength) {
   const copy = new globalThis.ArrayBuffer(length);
   const used = Math.min(copy.byteLength,this.byteLength);
   new Uint8Array(copy).set(new Uint8Array(this,0,used));
   structuredClone(null,{transfer:[this]});
   return copy;
  }
 };
`;

export function pdfModulePrefix(worker) {
 return worker ? promiseSupport+bufferSupport : promiseSupport;
}

// Give a useful stage and engine version, never a local file path or raw error.
export function guideFailure(error,stage,ua=globalThis.navigator?.userAgent||'') {
 const text=String(error?.message||'');
 if(/^(请选用 2026|当前浏览器无法核验|手册页数不符)/.test(text))return text;
 const major=/\bChrome\/(\d{2,4})\./.exec(ua)?.[1];
 const env=/\bRosterLabApp\//.test(ua)?'安卓 WebView':'浏览器';
 const version=major?' '+major:'';
 if(stage==='verify')return '未能读取 PDF。请将文件保存到「下载」目录再选择，或直接点「高清原图」。';
 if(stage==='render')return '手册已打开，但本页绘制失败（'+env+version+'）。可用右上角页码链接查看原图。';
 return 'PDF 已校验通过，阅读器启动失败（'+env+version+'）。请点右上角的手册页码在应用外查看。';
}
