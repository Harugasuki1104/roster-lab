// Build helper. Pass an external sdist or opt in to fetching only the pinned release.
// Never import Python, bundle the tarball, or include upstream artwork/rule prose.
import {makeTerrain} from './terrain-build.mjs';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {bundledSource} from './app/source-index.mjs';
import {unpackSource,downloadSource,digest} from './app/online-source.mjs';
import {convertSource} from './app/source-convert.mjs';
import {planReview} from './app/source-review.mjs';
import {parsePack} from './app/pack-schema.mjs';
import {installRules} from './app/registry.mjs';
import {catalog} from './app/catalog.mjs';
import {makeSamples} from './app/packs.mjs';
import {inspect} from './app/roster.mjs';
import {compileSide} from './app/match.mjs';

const input=process.argv[2];
if(!input)throw Error('Expected path to pinned archive or --fetch');
const bytes=input==='--fetch'?await downloadSource(undefined,undefined,fetch,bundledSource):new Uint8Array(readFileSync(input));
const {bundle,info}=await unpackSource(bytes,bundledSource);
const raw=convertSource(bundle,info,await planReview(bundle,info));
const pack=parsePack(raw),db=catalog(pack);
installRules(pack);
const samples=makeSamples(pack,db);
if(pack.cards.length!==1015||pack.points.factions.length!==30||pack.cards.reduce((n,c)=>n+c.weapons.length,0)!==4857||
   samples.length!==5||samples.some(r=>inspect(db,r).issues.length||compileSide(db,r,'A').errors.length))
 throw Error('Unexpected coverage or unusable sample');
async function compress(data){
 const content=Buffer.from(JSON.stringify(data),'utf8');
 const gz=gzipSync(content,{level:9});
 return {version:info.version,sha:await digest(gz),length:content.length,gzip:gz.toString('base64')}
}
process.stdout.write(JSON.stringify({...await compress(raw),atlas:await compress(makeTerrain(bundle))}));
