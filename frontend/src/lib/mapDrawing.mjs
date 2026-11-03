import {coordinate,studyGeometry,circleFromPoints} from '../../../shared/territorialStudy.mjs';
export const EMPTY_DRAWING={type:'FeatureCollection',features:[]};
export function drawingGeometry(mode,points,finished=false){
  if(!Array.isArray(points)||points.length>120)throw TypeError('El dibujo admite hasta 120 vértices.');
  const coordinates=points.map(coordinate);
  if(mode==='point'&&coordinates.length)return studyGeometry({type:'Point',coordinates:coordinates[0]});
  if(mode==='circle'&&coordinates.length===2)return circleFromPoints(coordinates[0],coordinates[1]);
  if(mode==='polygon'&&coordinates.length>=3&&finished)return studyGeometry({type:'Polygon',coordinates:[[...coordinates,coordinates[0]]]});
  if(mode==='line'&&coordinates.length>=2&&finished){
    if(coordinates.every(point=>point[0]===coordinates[0][0]&&point[1]===coordinates[0][1]))throw TypeError('La línea requiere al menos dos puntos distintos.');
    return{type:'LineString',coordinates};
  }
  return null;
}
export function drawingCollection(mode,coordinates,finished=false){
  if(!Array.isArray(coordinates)||coordinates.length>120)throw TypeError('El dibujo admite hasta 120 vértices.');
  coordinates=coordinates.map(coordinate);
  let geometry;try{geometry=drawingGeometry(mode,coordinates,finished);}catch{/* Invalid drafts remain editable; no invalid polygon is published. */}
  const features=geometry?[{type:'Feature',geometry,properties:{draft:false}}]:[];
  if(!geometry&&coordinates.length>1)features.push({type:'Feature',geometry:{type:'LineString',coordinates},properties:{draft:true}});
  for(const[ index,point]of coordinates.entries())features.push({type:'Feature',geometry:{type:'Point',coordinates:point},properties:{index,draft:!geometry}});
  return{type:'FeatureCollection',features};
}
// Only the visible editor attaches this listener. Panning remains a native map gesture.
export function attachDrawingInteraction(map,{mode,finished,editing,getCoordinates,getVertex=()=>0,onCoordinates,onError=()=>{}}){
  const canvas=map.getCanvas(),oldCursor=canvas.style.cursor,zoomWasEnabled=map.doubleClickZoom?.isEnabled();
  canvas.style.cursor='crosshair';if(zoomWasEnabled)map.doubleClickZoom.disable();
  const click=event=>{
    if(finished&&!editing&&mode!=='point')return;
    try{
      const previous=getCoordinates(),point=coordinate([((event.lngLat.lng+540)%360)-180,event.lngLat.lat]);
      if(editing){const index=getVertex();if(!Number.isInteger(index)||index<0||index>=previous.length)throw TypeError('Elige el vértice que quieres reubicar.');const next=previous.map(value=>[...value]);next[index]=point;drawingGeometry(mode,next,finished);onCoordinates(next);}
      else{if(previous.length>=120&&mode!=='point')throw TypeError('Máximo 120 vértices por dibujo.');onCoordinates(mode==='point'?[point]:[...previous,point]);}
    }catch(error){onError(error.message);}
  };
  map.on('click',click);
  return()=>{map.off('click',click);if(zoomWasEnabled)map.doubleClickZoom.enable();canvas.style.cursor=oldCursor;};
}
