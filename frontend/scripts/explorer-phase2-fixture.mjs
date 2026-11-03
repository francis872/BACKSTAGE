// Application API fixtures for isolated interaction tests. Public map rendering
// is real; these fixtures never represent Atlas records or provider acceptance.
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const{createGeographyService}=require('../../backend/services/geography.service');
const{measureGeometry}=require('../../backend/spatial/geometryTools');
export function explorerPhase2Fixture(){
  const requests=[],measurements=[];
  const place={id:'declared-fixture-quibdo',name:'Quibdó · fixture aislado',displayName:'Quibdó, Chocó, Colombia · fixture, no predio real',type:'city',coordinates:[-76.658,5.691],country:'Colombia',countryCode:'co',region:'Chocó',source:{name:'Declared geographic fixture',license:'Fixture only',attribution:'Isolated test; not a real provider match',dataMode:'simulated'}};
  const collection={type:'FeatureCollection',features:[{type:'Feature',id:'isolated-municipality',properties:{MpNombre:'Quibdó · fixture aislado',Depto:'Chocó · fixture'},geometry:{type:'Polygon',coordinates:[[[-76.67,5.68],[-76.64,5.68],[-76.64,5.71],[-76.67,5.71],[-76.67,5.68]]]}}]};
  const state={requests,measurements,place,weatherUnavailable:false,geocodeUnavailable:false,terrainUnavailable:false};
  const geo=createGeographyService({mapboxToken:'',fetchImpl:async target=>{const url=new URL(target);return{ok:true,json:async()=>({elevation:url.searchParams.get('latitude').split(',').map((_value,index)=>40+index%8*10+Math.floor(index/8)*5)})};}});
  state.reply=async(endpoint,request,url)=>{
    requests.push({endpoint,method:request.method});
    const result=(body,status=200)=>({body,status});
    if(endpoint==='/geography/capabilities'||endpoint==='/soi/geo/capabilities')return result({autocomplete:true,autocomplete_provider:'isolated_fixture',elevation:true,surface:true,profiles:['driving']});
    if(endpoint==='/geography/autocomplete'||endpoint==='/geography/geocode')return state.geocodeUnavailable?result({error:'Proveedor geográfico no disponible (fixture).'},503):result({results:[place]});
    if(endpoint==='/geography/surface'){
      if(state.terrainUnavailable)return result({error:'DEM no disponible (fixture).'},503);
      try{const data=await geo.surface(9992,Object.fromEntries(url.searchParams));return result({...data,source:{...data.source,name:'Declared isolated DEM fixture, not real terrain'},provenance:{...data.provenance,data_type:'SIMULATED'},dataMode:'fixture'});}
      catch(error){return result({error:error.message},error.statusCode||500);}
    }
    if(endpoint==='/spatial/weather')return state.weatherUnavailable?result({error:'Proveedor meteorológico no disponible (fixture).'},503):result({status:'available',coordinates:place.coordinates,gridCoordinates:place.coordinates,current:{temperature_2m:27.25,weather_code:2,precipitation:0,wind_speed_10m:4},units:{temperature_2m:'°C',precipitation:'mm',wind_speed_10m:'km/h'},validAt:new Date().toISOString(),fetchedAt:new Date().toISOString(),source:{name:'Declared weather fixture',url:'https://example.invalid/weather',license:'Fixture only',dataMode:'simulated'}});
    if(endpoint==='/spatial/measure'){
      const input=JSON.parse(request.postData);measurements.push(structuredClone(input.geometry));
      return result(measureGeometry(input.geometry));
    }
    if(endpoint==='/official/layers')return result({layers:[{id:'igac-municipalities',label:'Municipios · IGAC (fixture aislado)',color:'#e5e7eb',theme:'administrative',default_on:false,queryable:true,source:'https://example.invalid/fixture'}]});
    if(endpoint==='/official/layers/igac-municipalities/features')return result({geojson:collection});
    if(endpoint==='/official/context')return result({layers:[{layer_id:'igac-municipalities',label:'Municipios · fixture aislado',status:'available',geojson:collection,fields:[{name:'MpNombre',alias:'Municipio'},{name:'Depto',alias:'Departamento'}],source:{provider:'Declared isolated fixture, not official data',url:'https://example.invalid/fixture',license:'Fixture only',reference_period:null,updated_at:null,limitations:['Synthetic interaction fixture; not official acceptance.']},fetched_at:new Date().toISOString(),truncated:false}],queried_at:new Date().toISOString(),complete:true});
    if(endpoint==='/assets/layers/horizontal-property/geojson')return result({...collection,features:[]});
    if(endpoint.startsWith('/spatial/tiles/'))return result({type:'FeatureCollection',features:[]});
    if(endpoint==='/georepository/snapshots')return result({data:[]});
    if(endpoint==='/geography/elevation')return result({samples:[{elevationM:40}],source:{name:'Declared isolated fixture'}});
    return null;
  };
  return state;
}
