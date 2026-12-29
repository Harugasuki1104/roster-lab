import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {readBundlePack,unpackEmbedded} from './app/bundled.mjs';
export async function snapshotForTests(){
 const script=fileURLToPath(new URL('snapshot.mjs',import.meta.url));
 const snapshot=JSON.parse(execFileSync(process.execPath,[script,process.env.ROSTERLAB_EMBED],{maxBuffer:16*1024*1024}));
 const {raw:pack}=await readBundlePack(snapshot);
 return {snapshot,pack,atlas:await unpackEmbedded(snapshot.atlas)}
}
