import {MONSTER_CATEGORIES, MONSTERS} from './target-data.js';
import {DEFAULT_MARKERS} from './map-positions.js';

const STORAGE_KEY='portal-map-goblin-junkyard-v1';
const editable=document.body.dataset.mapEditor==='true';
const SIZE_KEY='portal-map-goblin-junkyard-marker-size-v1';
const goblinMonsterIds=MONSTER_CATEGORIES.flatMap(category=>category.monsters.map(([id])=>id))
  .filter(id=>id!=='junk_king'&&id!=='lycaros');
const MAPS={
  goblin_junkyard:{name:'Goblin Junkyard',subtitle:'Lv.10 - 28',image:'goblinjunkyard_map.webp',width:4096,height:2304,monsterIds:goblinMonsterIds},
  cogtown:{name:'Cogtown',subtitle:'',image:'cogtown_map.webp',width:4096,height:2304,monsterIds:[]},
  enchanted_forest:{name:'Enchanted Forest',subtitle:'',image:'enchantedforest_map.webp?v=20261212-forest',width:4092,height:2408,monsterIds:[]}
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
  barrel_champion:28
};
const $=id=>document.getElementById(id);
const viewport=$('mapViewport');
const stage=$('mapStage');
const layer=$('markerLayer');
const list=$('monsterList');
const status=$('mapStatus');
let markers=DEFAULT_MARKERS.map(marker=>({...marker}));
let goblinMarkers=markers;
let activeMapId='goblin_junkyard';
let monsterIds=goblinMonsterIds;
let activeMonster=null;
let selectedMarker=null;
let placing=false;
let zoom=1;
let monsterSize=30;
let spaceHeld=false;
let panning=false;
let suppressClick=false;
let panX=0;
let panY=0;

try { monsterSize=Math.max(16,Math.min(72,Number(localStorage.getItem(SIZE_KEY))||30)); }
catch { /* Size remains adjustable when storage is unavailable. */ }

function validMarker(item){
  return item && goblinMonsterIds.includes(item.monsterId) && Number.isFinite(item.x) &&
    Number.isFinite(item.y) && item.x>=0 && item.x<=100 && item.y>=0 && item.y<=100;
}

if(editable){
  try {
    const saved=localStorage.getItem(STORAGE_KEY);
    if(saved!==null){
      const parsed=JSON.parse(saved);
      if(Array.isArray(parsed)) markers=parsed.filter(validMarker).map((item,index)=>({...item,id:String(item.id||index)}));
    }
  } catch { /* A blocked or stale browser store should not prevent viewing the map. */ }
}
goblinMarkers=markers;

function persist(){
  if(!editable||activeMapId!=='goblin_junkyard') return;
  try { localStorage.setItem(STORAGE_KEY,JSON.stringify(markers)); }
  catch { status.textContent='บันทึกในเบราว์เซอร์ไม่ได้ กรุณาดาวน์โหลดตำแหน่งเก็บไว้'; }
}

function updateStageSize(){
  const map=MAPS[activeMapId];
  const fittedWidth=Math.min(viewport.clientWidth-4,(viewport.clientHeight-4)*map.width/map.height);
  stage.style.width=`${Math.max(1,fittedWidth)*zoom}px`;
  stage.style.setProperty('--marker-size',`${Math.round(monsterSize*zoom)}px`);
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
  if(activeMapId==='goblin_junkyard') goblinMarkers=markers;
  activeMapId=id;
  monsterIds=map.monsterIds;
  markers=id==='goblin_junkyard'?goblinMarkers:[];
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
    if(id==='tin_tortoise'){
      const type=document.createElement('em');type.textContent='Mini Boss';
      name.append(' · ',type);
    }
    const count=document.createElement('small');count.textContent=String(markers.filter(marker=>marker.monsterId===id).length);
    button.append(icon,name,count);
    button.addEventListener('click',()=>{
      activeMonster=id;selectedMarker=null;placing=false;render();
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
    if(activeMonster && marker.monsterId!==activeMonster) continue;
    const button=document.createElement(editable?'button':'span');
    if(editable) button.type='button';
    button.className='mapMarker';
    button.style.left=`${marker.x}%`;button.style.top=`${marker.y}%`;
    if(editable){
      button.classList.toggle('isSelected',selectedMarker===marker.id);
      button.setAttribute('aria-label',`${MONSTERS[marker.monsterId].name} ตำแหน่ง ${Math.round(marker.x)}%, ${Math.round(marker.y)}%`);
      button.title=MONSTERS[marker.monsterId].name;
    } else button.setAttribute('aria-hidden','true');
    const img=document.createElement('img');img.src=`./assets/monster_${marker.monsterId}.webp`;img.alt='';img.draggable=false;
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
  $('editingControls').hidden=!(editable&&activeMapId==='goblin_junkyard');
  $('selectionLabel').textContent=hasMonsters?(activeMonster?MONSTERS[activeMonster].name:'แสดงทุกชนิด'):'ยังไม่มีข้อมูลมอนสเตอร์';
  $('addMarker').disabled=!activeMonster;
  $('addMarker').textContent=placing?'ยกเลิกการเพิ่มจุด':'เพิ่มจุด';
  $('removeMarker').disabled=!selectedMarker;
  stage.classList.toggle('isPlacing',placing);
  if(!markers.length) status.textContent='ยังไม่มีจุดที่จัดวาง';
  else status.textContent=`มี ${markers.length} จุด${activeMonster?` · ${MONSTERS[activeMonster].name} ${markers.filter(m=>m.monsterId===activeMonster).length} จุด`:''}`;
}

stage.addEventListener('click',event=>{
  if(!editable||suppressClick||spaceHeld||!placing||!activeMonster) return;
  const point=pointFromEvent(event);
  markers.push({id:`${Date.now()}-${Math.random().toString(36).slice(2)}`,monsterId:activeMonster,...point});
  placing=false;persist();render();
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
$('monsterSize').value=String(monsterSize);
$('monsterSizeValue').value=`${monsterSize} px`;
$('monsterSize').addEventListener('input',event=>{
  monsterSize=Number(event.target.value);
  $('monsterSizeValue').value=`${monsterSize} px`;
  updateStageSize();
  try { localStorage.setItem(SIZE_KEY,String(monsterSize)); } catch { /* Keep the current size for this visit. */ }
});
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
  const data={map:'goblin_junkyard',imageSize:{width:4096,height:2304},markers};
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  const link=document.createElement('a');link.href=url;link.download='goblinjunkyard-monster-positions.json';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
});
$('importMarkers').addEventListener('change',async event=>{
  const file=event.target.files?.[0];if(!file) return;
  try {
    const data=JSON.parse(await file.text());
    if(data.map!=='goblin_junkyard'||!Array.isArray(data.markers)||!data.markers.every(validMarker)) throw new Error('invalid');
    markers=data.markers.map((item,index)=>({...item,id:String(item.id||index)}));
    selectedMarker=null;placing=false;persist();render();
  } catch { status.textContent='ไฟล์ตำแหน่งไม่ถูกต้อง'; }
  event.target.value='';
});

switchMap('goblin_junkyard');
