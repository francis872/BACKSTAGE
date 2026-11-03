export function terrainPreferences(camera={}){
  camera=camera||{};
  const mode=['none','relief','slope','contours'].includes(camera.terrainMode)?camera.terrainMode:'none';
  const exaggeration=typeof camera.terrainExaggeration==='number'&&Number.isFinite(camera.terrainExaggeration)&&camera.terrainExaggeration>=.5&&camera.terrainExaggeration<=3?camera.terrainExaggeration:1;
  return{mode,exaggeration};
}
export const effectiveTerrainMode=(view,mode)=>view==='3d'?'3d':mode;
export function captureMapCamera(map,preferences){
  const center=map.getCenter(),bounds=map.getBounds();
  return{center:[center.lng,center.lat],zoom:map.getZoom(),pitch:map.getPitch(),bearing:map.getBearing(),bounds:[bounds.getWest(),bounds.getSouth(),bounds.getEast(),bounds.getNorth()],terrainMode:preferences.mode,terrainExaggeration:preferences.exaggeration};
}
