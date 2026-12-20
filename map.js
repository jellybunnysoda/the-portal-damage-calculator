import {MONSTER_CATEGORIES, FOREST_MONSTER_CATEGORIES, MONSTERS} from './target-data.js';
import {DEFAULT_MARKERS,COGTOWN_MARKERS,FOREST_MARKERS,MAP_MARKER_SIZES} from './map-positions.js?v=marker-sizes-1';

const STORAGE_KEYS={
  goblin_junkyard:'portal-map-goblin-junkyard-v1',
  cogtown:'portal-map-cogtown-v1',
  enchanted_forest:'portal-map-enchanted-forest-v1'
};
const editable=document.body.dataset.mapEditor==='true';
const SIZE_KEYS={
  goblin_junkyard:{
    normal:'portal-map-goblin-junkyard-marker-size-v1',
    elite:'portal-map-goblin-junkyard-elite-size-v1',
    miniBoss:'portal-map-goblin-junkyard-mini-boss-size-v1'
  },
  cogtown:{
    normal:'portal-map-cogtown-marker-size-v1',
    elite:'portal-map-cogtown-elite-size-v1',
    miniBoss:'portal-map-cogtown-mini-boss-size-v1'
  },
  enchanted_forest:{
    normal:'portal-map-enchanted-forest-marker-size-v1',
    elite:'portal-map-enchanted-forest-elite-size-v1',
    miniBoss:'portal-map-enchanted-forest-mini-boss-size-v1'
  }
};
const SIZE_INPUTS={normal:['normalSize','normalSizeValue'],elite:['eliteSize','eliteSizeValue'],miniBoss:['miniBossSize','miniBossSizeValue']};
const goblinMonsterIds=MONSTER_CATEGORIES.flatMap(category=>category.monsters.map(([id])=>id))
  .filter(id=>id!=='junk_king'&&id!=='lycaros');
const cogtownMonsterIds=[
  'critter_goblin','barrel_champion','buckethead_goblin','scarecrow_goblin',
  'patch_hound','kettle_beetle','junk_king'
];
const forestMonsterIds=FOREST_MONSTER_CATEGORIES.flatMap(category=>category.monsters.map(([id])=>id));
const sharedForestMonsters={
  clinker:'splinter',nocturne:'parasol',inklash:'rootlash',
  glasscap:'brittlecap',ghostfrog:'sagefrog',spigot:'bellrope'
};
const sharedForestPositions=new Set(Object.values(sharedForestMonsters));
const miniBossIds=new Set(['tin_tortoise','junk_king','sir_brankal','queen_bakung']);
const eliteIds=new Set(['barrel_champion','clinker','splinter','parasol','nocturne']);
const MAPS={
  goblin_junkyard:{name:'Goblin Junkyard',subtitle:'Lv.10 - 28',image:'goblinjunkyard_map.webp',width:4096,height:2304,monsterIds:goblinMonsterIds},
  cogtown:{name:'Cogtown',subtitle:'Lv.10 - 28',image:'cogtown_map.webp',width:4096,height:2304,monsterIds:cogtownMonsterIds},
  enchanted_forest:{name:'Enchanted Forest',subtitle:'Lv.30 - 48',image:'enchantedforest_map.webp?v=20261212-forest',width:4092,height:2408,monsterIds:forestMonsterIds}
};
const monsterLevels={
  cog_crab:10,
  cup_snail:12,
  spore_deer:14,
  patch_hound:16,
  kettle_beetle:18,
  scarecrow_goblin:22,
  critter_goblin:24,
  buckethead_goblin:26,
  barrel_champion:28,
  rootlash:32,
  brittlecap:30,
  sagefrog:38,
  bellrope:40,
  parasol:38,
  splinter:48,
  glasscap:34,
  inklash:36,
  ghostfrog:42,
  spigot:44,
  lilac:46,
  anemone:48,
  nocturne:38,
  clinker:48
};
const $=id=>document.getElementById(id);
const viewport=$('mapViewport');
const stage=$('mapStage');
const layer=$('markerLayer');
const list=$('monsterList');
const status=$('mapStatus');
let markers=DEFAULT_MARKERS.map(marker=>({...marker}));
const mapMarkers={
  goblin_junkyard:markers,
  cogtown:COGTOWN_MARKERS.map(marker=>({...marker})),
  enchanted_forest:FOREST_MARKERS.map(marker=>({...marker}))
};
let activeMapId='goblin_junkyard';
let monsterIds=goblinMonsterIds;
let activeMonster=null;
let selectedMarker=null;
let placing=false;
let zoom=1;
const markerSizes=Object.fromEntries(Object.entries(MAP_MARKER_SIZES).map(([id,sizes])=>
  [id,{...sizes}]));
let spaceHeld=false;
let panning=false;
let suppressClick=false;
let panX=0;
let panY=0;

for(const [mapId,keys] of Object.entries(SIZE_KEYS)){
  try {
    if(!editable) continue;
    for(const group of ['normal','elite','miniBoss']){
      const value=localStorage.getItem(keys[group]);
      if(value===null) continue;
      const saved=Number(value);
      const max=group==='normal'?72:108;
      if(Number.isInteger(saved)&&saved>=16&&saved<=max) markerSizes[mapId][group]=saved;
    }
  } catch { /* Size remains adjustable when storage is unavailable. */ }
}

function syncSizeControls(){
  const sizes=markerSizes[activeMapId] ?? markerSizes.goblin_junkyard;
  for(const [group,[inputId,outputId]] of Object.entries(SIZE_INPUTS)){
    $(inputId).value=String(sizes[group]);
    $(outputId).value=`${sizes[group]} px`;
  }
}

function validMarkerSizes(sizes){
  return sizes&&Number.isInteger(sizes.normal)&&sizes.normal>=16&&sizes.normal<=72&&
    Number.isInteger(sizes.elite)&&sizes.elite>=16&&sizes.elite<=108&&
    Number.isInteger(sizes.miniBoss)&&sizes.miniBoss>=16&&sizes.miniBoss<=108;
}

function validMarker(item,mapId=activeMapId){
  return item && MAPS[mapId]?.monsterIds.includes(item.monsterId) && Number.isFinite(item.x) &&
    Number.isFinite(item.y) && item.x>=0 && item.x<=100 && item.y>=0 && item.y<=100;
}

function placementMonsterId(id,mapId=activeMapId){
  return mapId==='enchanted_forest' ? (sharedForestMonsters[id] ?? id) : id;
}

function normalizeMarkers(items,mapId){
  const sharedPositions=new Set();
  return items.map((item,index)=>({...item,id:String(item.id||index),monsterId:placementMonsterId(item.monsterId,mapId)}))
    .filter(item=>{
      if(mapId!=='enchanted_forest'||!sharedForestPositions.has(item.monsterId)) return true;
      const key=`${item.monsterId}:${item.x},${item.y}`;
      if(sharedPositions.has(key)) return false;
      sharedPositions.add(key);
      return true;
    });
}

if(editable){
  for(const [mapId,key] of Object.entries(STORAGE_KEYS)){
    try {
      const saved=localStorage.getItem(key);
      if(saved!==null){
        const parsed=JSON.parse(saved);
        if(Array.isArray(parsed)) mapMarkers[mapId]=normalizeMarkers(parsed.filter(item=>validMarker(item,mapId)),mapId);
      }
    } catch { /* A blocked or stale browser store should not prevent viewing the map. */ }
  }
}
markers=mapMarkers.goblin_junkyard;

function persist(){
  if(!editable||!STORAGE_KEYS[activeMapId]) return;
  mapMarkers[activeMapId]=markers;
  try { localStorage.setItem(STORAGE_KEYS[activeMapId],JSON.stringify(markers)); }
  catch { status.textContent='บันทึกในเบราว์เซอร์ไม่ได้ กรุณาดาวน์โหลดตำแหน่งเก็บไว้'; }
}

function updateStageSize(){
  const map=MAPS[activeMapId];
  const sizes=markerSizes[activeMapId] ?? markerSizes.goblin_junkyard;
  const fittedWidth=Math.min(viewport.clientWidth-4,(viewport.clientHeight-4)*map.width/map.height);
  stage.style.width=`${Math.max(1,fittedWidth)*zoom}px`;
  stage.style.setProperty('--marker-size',`${Math.round(sizes.normal*zoom)}px`);
  stage.style.setProperty('--elite-marker-size',`${Math.round(sizes.elite*zoom)}px`);
  stage.style.setProperty('--boss-marker-size',`${Math.round(sizes.miniBoss*zoom)}px`);
  $('zoomValue').value=`${Math.round(zoom*100)}%`;
}

function setZoom(nextZoom,clientX,clientY){
  const bounded=Math.max(1,Math.min(4,Math.round(nextZoom*10)/10));
  if(bounded===zoom) return;
  const rect=viewport.getBoundingClientRect();
  const pointerX=clientX==null?rect.left+rect.width/2:clientX;
  const pointerY=clientY==null?rect.top+rect.height/2:clientY;
  const before=stage.getBoundingClientRect();
  const mapX=(pointerX-before.left)/before.width;
  const mapY=(pointerY-before.top)/before.height;
  zoom=bounded;
  $('zoom').value=String(zoom);
  updateStageSize();
  const after=stage.getBoundingClientRect();
  viewport.scrollLeft+=after.left+mapX*after.width-pointerX;
  viewport.scrollTop+=after.top+mapY*after.height-pointerY;
}

function switchMap(id){
  const map=MAPS[id];
  if(!map) return;
  if(STORAGE_KEYS[activeMapId]) mapMarkers[activeMapId]=markers;
  activeMapId=id;
  monsterIds=map.monsterIds;
  markers=mapMarkers[id] ?? [];
  syncSizeControls();
  activeMonster=null;selectedMarker=null;placing=false;
  $('monsterSearch').value='';
  $('mapTitle').textContent=map.name;
  $('mapLevel').textContent=map.subtitle;
  $('mapLevel').hidden=!map.subtitle;
  const image=$('mapImage');
  image.src=`./assets/${map.image}`;
  image.alt=`แผนที่ ${map.name} แบบไม่มีมอนสเตอร์`;
  image.width=map.width;image.height=map.height;
  $('mapSelect').value=id;
  zoom=1;$('zoom').value='1';
  updateStageSize();
  viewport.scrollLeft=0;viewport.scrollTop=0;
  render();
}

function renderList(){
  const term=$('monsterSearch').value.trim().toLocaleLowerCase();
  list.replaceChildren();
  if(!monsterIds.length) return;
  for(const id of monsterIds){
    const monster=MONSTERS[id];
    if(!monster.name.toLocaleLowerCase().includes(term)) continue;
    const button=document.createElement('button');
    button.type='button';button.className='monsterChoice';
    button.setAttribute('aria-pressed',String(activeMonster===id));
    const icon=document.createElement('img');icon.src=`./assets/monster_${id}.webp`;icon.alt='';
    const name=document.createElement('span');name.textContent=monster.name;
    if(monsterLevels[id]){
      const level=document.createElement('em');level.textContent=`Lv.${monsterLevels[id]}`;
      name.append(' · ',level);
    }
    if(miniBossIds.has(id)){
      const type=document.createElement('em');type.textContent='Mini Boss';
      name.append(' · ',type);
    } else if(eliteIds.has(id)){
      const type=document.createElement('em');type.textContent='Elite';
      name.append(' · ',type);
    }
    const count=document.createElement('small');count.textContent=String(markers.filter(marker=>marker.monsterId===placementMonsterId(id)).length);
    button.append(icon,name,count);
    button.addEventListener('click',()=>{
      activeMonster=id;selectedMarker=null;render();
    });
    list.append(button);
  }
  if(!list.childElementCount){
    const empty=document.createElement('p');empty.className='mapHint';empty.textContent='ไม่พบมอนสเตอร์';list.append(empty);
  }
}

function pointFromEvent(event){
  const rect=stage.getBoundingClientRect();
  return {
    x:Math.max(0,Math.min(100,((event.clientX-rect.left)/rect.width)*100)),
    y:Math.max(0,Math.min(100,((event.clientY-rect.top)/rect.height)*100))
  };
}

function renderMarkers(){
  layer.replaceChildren();
  for(const marker of markers){
    if(activeMonster && marker.monsterId!==placementMonsterId(activeMonster)) continue;
    const displayMonsterId=activeMapId==='enchanted_forest' && activeMonster &&
      sharedForestMonsters[activeMonster]===marker.monsterId ? activeMonster : marker.monsterId;
    const button=document.createElement(editable?'button':'span');
    if(editable) button.type='button';
    button.className='mapMarker';
    button.classList.toggle('isMiniBoss',miniBossIds.has(displayMonsterId));
    button.classList.toggle('isElite',eliteIds.has(displayMonsterId));
    button.style.left=`${marker.x}%`;button.style.top=`${marker.y}%`;
    if(editable){
      button.classList.toggle('isSelected',selectedMarker===marker.id);
      button.setAttribute('aria-label',`${MONSTERS[displayMonsterId].name} ตำแหน่ง ${Math.round(marker.x)}%, ${Math.round(marker.y)}%`);
      button.title=MONSTERS[displayMonsterId].name;
    } else button.setAttribute('aria-hidden','true');
    const img=document.createElement('img');img.src=`./assets/monster_${displayMonsterId}.webp`;img.alt='';img.draggable=false;
    button.append(img);
    if(editable){
    button.addEventListener('pointerdown',event=>{
      if(placing||spaceHeld||event.button!==0) return;
      event.preventDefault();event.stopPropagation();
      selectedMarker=marker.id;button.classList.add('isSelected');
      button.setPointerCapture(event.pointerId);
      $('removeMarker').disabled=false;
    });
    button.addEventListener('pointermove',event=>{
      if(!button.hasPointerCapture(event.pointerId)) return;
      Object.assign(marker,pointFromEvent(event));
      button.style.left=`${marker.x}%`;button.style.top=`${marker.y}%`;
    });
    button.addEventListener('pointerup',event=>{
      if(!button.hasPointerCapture(event.pointerId)) return;
      button.releasePointerCapture(event.pointerId);persist();render();
    });
    button.addEventListener('click',event=>event.stopPropagation());
    }
    layer.append(button);
  }
}

function render(){
  renderList();renderMarkers();
  const hasMonsters=monsterIds.length>0;
  $('monsterSearchWrap').hidden=!hasMonsters;
  $('monsterList').hidden=!hasMonsters;
  $('monsterEmpty').hidden=hasMonsters;
  $('showAll').hidden=!hasMonsters;
  $('editingControls').hidden=!(editable&&hasMonsters&&!!STORAGE_KEYS[activeMapId]);
  $('selectionLabel').textContent=hasMonsters?(activeMonster?MONSTERS[activeMonster].name:'แสดงทุกชนิด'):'ยังไม่มีข้อมูลมอนสเตอร์';
  $('addMarker').disabled=!activeMonster;
  $('addMarker').textContent=placing?'ยกเลิกการเพิ่มจุด':'เพิ่มจุด';
  $('removeMarker').disabled=!selectedMarker;
  stage.classList.toggle('isPlacing',placing);
  if(!markers.length) status.textContent='ยังไม่มีจุดที่จัดวาง';
  else status.textContent=`มี ${markers.length} จุด${activeMonster?` · ${MONSTERS[activeMonster].name} ${markers.filter(m=>m.monsterId===placementMonsterId(activeMonster)).length} จุด`:''}`;
}

stage.addEventListener('click',event=>{
  if(!editable||suppressClick||spaceHeld||!placing||!activeMonster) return;
  const point=pointFromEvent(event);
  markers.push({id:`${Date.now()}-${Math.random().toString(36).slice(2)}`,monsterId:placementMonsterId(activeMonster),...point});
  persist();render();
});
$('addMarker').addEventListener('click',()=>{placing=!placing;selectedMarker=null;render();});
$('removeMarker').addEventListener('click',()=>{
  if(!selectedMarker) return;
  markers=markers.filter(marker=>marker.id!==selectedMarker);
  selectedMarker=null;persist();render();
});
$('showAll').addEventListener('click',()=>{activeMonster=null;selectedMarker=null;placing=false;render();});
$('mapSelect').addEventListener('change',event=>switchMap(event.target.value));
$('monsterSearch').addEventListener('input',renderList);
$('zoom').addEventListener('input',event=>setZoom(Number(event.target.value)));
syncSizeControls();
for(const [group,[inputId,outputId]] of Object.entries(SIZE_INPUTS)){
  $(inputId).addEventListener('input',event=>{
    const sizes=markerSizes[activeMapId];
    if(!sizes) return;
    sizes[group]=Number(event.target.value);
    $(outputId).value=`${sizes[group]} px`;
    updateStageSize();
    try { localStorage.setItem(SIZE_KEYS[activeMapId][group],String(sizes[group])); }
    catch { /* Keep the current size for this visit. */ }
  });
}
viewport.addEventListener('wheel',event=>{
  if(!event.deltaY) return;
  event.preventDefault();
  setZoom(zoom+(event.deltaY<0?0.2:-0.2),event.clientX,event.clientY);
},{passive:false});

function isTyping(){
  const active=document.activeElement;
  return active?.isContentEditable||['INPUT','TEXTAREA','SELECT'].includes(active?.tagName);
}
window.addEventListener('keydown',event=>{
  if(event.code!=='Space'||isTyping()) return;
  event.preventDefault();spaceHeld=true;viewport.classList.add('isPanning');
});
window.addEventListener('keyup',event=>{
  if(event.code!=='Space') return;
  spaceHeld=false;viewport.classList.remove('isPanning');
});
window.addEventListener('blur',()=>{spaceHeld=false;viewport.classList.remove('isPanning');});
viewport.addEventListener('pointerdown',event=>{
  if(!spaceHeld||event.button!==0) return;
  event.preventDefault();panning=true;suppressClick=true;
  panX=event.clientX;panY=event.clientY;
  viewport.setPointerCapture(event.pointerId);
  viewport.classList.add('isDraggingMap');
});
viewport.addEventListener('pointermove',event=>{
  if(!panning||!viewport.hasPointerCapture(event.pointerId)) return;
  viewport.scrollLeft-=event.clientX-panX;
  viewport.scrollTop-=event.clientY-panY;
  panX=event.clientX;panY=event.clientY;
});
function endPan(event){
  if(!panning||!viewport.hasPointerCapture(event.pointerId)) return;
  panning=false;viewport.releasePointerCapture(event.pointerId);
  viewport.classList.remove('isDraggingMap');
  setTimeout(()=>{suppressClick=false;},0);
}
viewport.addEventListener('pointerup',endPan);
viewport.addEventListener('pointercancel',endPan);
window.addEventListener('resize',updateStageSize);

$('exportMarkers').addEventListener('click',()=>{
  const map=MAPS[activeMapId];
  const data={map:activeMapId,imageSize:{width:map.width,height:map.height},markerSizes:{...markerSizes[activeMapId]},markers};
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  const link=document.createElement('a');link.href=url;link.download=`${activeMapId.replaceAll('_','')}-monster-positions.json`;link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
});
$('importMarkers').addEventListener('change',async event=>{
  const file=event.target.files?.[0];if(!file) return;
  try {
    const data=JSON.parse(await file.text());
    if(data.map!==activeMapId||!Array.isArray(data.markers)||!data.markers.every(item=>validMarker(item,activeMapId))) throw new Error('invalid');
    markers=normalizeMarkers(data.markers,activeMapId);
    if(validMarkerSizes(data.markerSizes)){
      markerSizes[activeMapId]={...data.markerSizes};
      syncSizeControls();updateStageSize();
      for(const [group,key] of Object.entries(SIZE_KEYS[activeMapId])){
        try { localStorage.setItem(key,String(data.markerSizes[group])); } catch { /* Keep sizes for this visit. */ }
      }
    }
    selectedMarker=null;placing=false;persist();render();
  } catch { status.textContent='ไฟล์ตำแหน่งไม่ถูกต้อง'; }
  event.target.value='';
});

switchMap('goblin_junkyard');
