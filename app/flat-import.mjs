// Recovery path only for a paste with all indent levels stripped. Use this
// member's card to identify gear, then prove the candidate against every slot.
// Unknown weapon strings must not disappear by being treated as model names.
import {modelTitle} from './labels-zh.mjs';
import {norm,findProfile} from './catalog.mjs';
import {matchMember} from './importer.mjs';
import {fitMember} from './kit-fit.mjs';
const modelHints=/士官|中士|军士|骑士长|剑之兄弟|连队老兵[AB]|旗手|连队冠军|药剂师|鸦翼勇士|鸦翼狩猎大师|先驱者|先遣者摩托|焚狱者|翼卫|哨卫|侦查兵|军团战士|终结者$|禁军卫士|死翼骑士|鸦翼黑骑士|入侵者|常胜护卫|控诉者|猎巫者|突击仲裁者|侵略者|先遣者|根除者|天鹰终结者|仲裁者|肃卫老兵/;
function plausible(name,x,c){
 const tag=norm(name);
 return tag&&([x.name,c.name,...c.composition.flatMap(k=>[k.name,modelTitle(k.name)])].some(s=>norm(s)===tag)||
  tag.length>=2&&norm(x.name).includes(tag)||modelHints.test(name))
}
export function recoverIndent(db,r,x,entry){
 if(!x.composition||!x.items.length||!x.items.every(i=>i.kind==='unknown')||new Set(x.items.map(i=>i.indent)).size!==1)return;
 const c=db.card.get(entry?.cardId);
 if(!c||!c.composition.length||x.items.length>120)return;
 const models=[],items=[];
 const probe=items=>matchMember({...x,items,cardId:c.id},entry.fid,[c],db.aliases);
 let carrier=null;
 for(const raw of x.items){
  const item={...raw},team=item.name.endsWith('〔全队〕');
  if(team)item.name=item.name.slice(0,-4);
  item.kind='gear';
  const result=probe([item]);
  if(result.loadout.length&&!result.warnings.length){
   if(!carrier)return;
   if(!team){item.carrier=carrier.name;item.bin=models.length-1}
  }else{
   if(team||item.points!=null||!plausible(item.name,x,c))return;
   item.kind='model';carrier=item;
   models.push({name:item.name,count:item.count,profile:findProfile(c,item.name)})
  }
  items.push(item)
 }
 if(!models.length)return;
 const res=probe(items);
 if(res.warnings.length)return;
 const fit=fitMember(db,{pid:entry.pid,cardId:c.id,models,gear:res.loadout});
 if(!fit.ok)return;
 x.items=items;
 const index=r.warnings.findIndex(s=>s.includes(x.name)&&s.includes('的模型与装备缩进不清'));
 if(index>=0)r.warnings.splice(index,1);
 r.recoveredIndent=(r.recoveredIndent||0)+1
}

