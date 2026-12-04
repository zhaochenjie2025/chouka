import { readFile, rename, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readPlayers } from '../js/cards.js';
import { rarityForRating, validBirthDate } from '../js/profile.js';

const normalized = value => value?.normalize('NFKD').toLowerCase().replace(/\p{M}|[^\p{L}\p{N}]/gu,'');
export const playerIdentity = (name,birthDate) => normalized(name)+'/'+birthDate;
const sourceKeys = record=>Object.entries(record.sourceIds??{}).map(([source,id])=>source+':'+id);
const protectedFields = ['id','playerId','fictional'];

export function mergePlayers(existing,batch) {
  const players=new Map(existing.map(player=>[player.id,{...player}]));
  const sources=new Map();
  const identities=new Map();
  for(const card of existing){
    for(const key of sourceKeys(card))sources.set(key,card.id);
    if(!card.fictional && card.birthDate)identities.set(playerIdentity(card.latin||card.name,card.birthDate),card.id);
  }
  let added=0;
  let updated=0;
  for(const update of batch){
    if(update.fictional!==false || !sourceKeys(update).length || typeof update.latin!=='string' || !validBirthDate(update.birthDate))throw new Error('Invalid import identity: '+update.id);
    const identity=playerIdentity(update.latin,update.birthDate);
    const matches=new Set([players.has(update.id)?update.id:null,identities.get(identity),...sourceKeys(update).map(key=>sources.get(key))].filter(Boolean));
    if(matches.size>1)throw new Error('Conflicting identity: '+update.id);
    const existingId=[...matches][0];
    const previous=players.get(existingId);
    if(previous?.fictional)throw new Error('Existing fictional ID conflict: '+update.id);
    const {priorCard, ...incoming}=update;
    if(priorCard===true && !previous)throw new Error('Missing existing card: '+update.id);
    if(previous && !sourceKeys(previous).some(key=>sourceKeys(update).includes(key)) &&
       playerIdentity(previous.latin||previous.name,previous.birthDate)!==identity)throw new Error('Unconfirmed identity: '+update.id);
    const changed={...previous,...incoming,sourceIds:{...previous?.sourceIds,...update.sourceIds}};
    if(previous)for(const key of protectedFields)changed[key]=previous[key];
    if(previous && incoming.portraitDefault && !previous.portraitDefault){
      changed.portrait=previous.portrait;
      changed.portraitDefault=previous.portraitDefault;
      changed.portraitSource=previous.portraitSource;
    }
    if(changed.deceased===true){
      Object.assign(changed,{careerStatus:'retired',clubStatus:'retired',club:null,league:null});
      delete changed.clubBadge;
      delete changed.clubMembership;
      delete changed.clubSource;
      delete changed.clubVerifiedAt;
    }
    changed.rarity=changed.rating==null?null:rarityForRating(changed.rating);
    for(const key of sourceKeys(changed))sources.set(key,changed.id);
    identities.set(identity,changed.id);
    players.set(changed.id,changed);
    if(!previous) added++;
    else if(JSON.stringify(previous)!==JSON.stringify(changed)) updated++;
  }
  return {players:[...players.values()],added,updated};
}

async function main(input,output='players.json'){
  if(!input)throw new Error('Usage: node scripts/import-players.mjs normalized-batch.json [players.json]');
  const target=resolve(output);
  const existing=JSON.parse(await readFile(target,'utf8'));
  const batch=JSON.parse(await readFile(input,'utf8'));
  if(!Array.isArray(batch))throw new Error('Import must be a JSON array');
  const result=mergePlayers(existing,batch);
  readPlayers(result.players);
  if(result.added || result.updated){
    const content=JSON.stringify(result.players,null,2).replace(/\[\n((?:\s+(?:\d+|null),?\n){6})\s+\]/g,
      (_match,values)=>'['+values.trim().split(/\s+/).join(' ')+']');
    await writeFile(target+'.tmp',content+'\n');
    await rename(target+'.tmp',target);
  }
  console.log(JSON.stringify({added:result.added,updated:result.updated,total:result.players.length}));
}

if(import.meta.url===pathToFileURL(resolve(process.argv[1]??'.')).href){
  main(process.argv[2],process.argv[3]).catch(error=>{console.error(error.message);process.exitCode=1;});
}
