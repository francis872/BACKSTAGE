import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require=createRequire(new URL('../package.json',import.meta.url));
const {build}=require('esbuild'),React=require('react'),{renderToString}=require('react-dom/server'),Module=require('node:module');
const filename=fileURLToPath(new URL('../territorial-search-render-check.cjs',import.meta.url));
const built=await build({entryPoints:[fileURLToPath(new URL('../src/components/TerritoryLiveBar.jsx',import.meta.url))],bundle:true,platform:'node',format:'cjs',write:false,jsx:'automatic',loader:{'.css':'empty'},external:['react','react-dom'],logLevel:'silent'});
const compiled=new Module(filename);compiled.filename=filename;compiled.paths=require.resolve.paths('react');compiled._compile(built.outputFiles[0].text,filename);
const{default:Search,WeatherSummary,DeviceLocationButton,TerritoryWeatherPanel,formatTime}=compiled.exports;
const render=(component,props={})=>renderToString(React.createElement(component,props));

test('search, device location and Airheart render as independent tools, without an always-open weather window',()=>{
  const context={organization_id:7,territory:{name:'Known place',coordinates:[0,0]}};
  const search=render(Search,{compact:true,active:true,operationalContext:context});
  assert(search.includes('live-place-query'));assert(search.includes('role="combobox"'));assert(search.includes('Known place'));
  assert(!search.includes('Mi ubicación'));assert(!search.includes('meteorología'));assert(!search.includes('search-weather-context'));
  const device=render(DeviceLocationButton);assert(device.includes('Mi ubicación'));assert(!device.includes('live-place-query'));
  const weather=render(TerritoryWeatherPanel,{operationalContext:context,active:false});assert(weather.includes('Airheart'));assert(weather.includes('Actualizar meteorología'));assert(weather.includes('disabled'));
});

test('weather distinguishes absent values, dated provider evidence and failed refresh without fabricated measurements',()=>{
  const missing=render(WeatherSummary,{weather:{status:'available',current:{},units:{},validAt:'bad date'}});
  assert(missing.includes('Sin dato'));assert(!missing.includes('0 °C'));assert(missing.includes('Fecha no disponible'));
  const available=render(WeatherSummary,{weather:{status:'available',current:{temperature_2m:0,weather_code:0},units:{temperature_2m:'°C'},validAt:'2026-11-02T00:00:00Z',fetchedAt:'2026-11-02T00:01:00Z',source:{name:'Open-Meteo'}},error:'Provider unavailable'});
  assert(available.includes('0 °C'));assert(available.includes('Despejado'));assert(available.includes('última consulta'));assert(available.includes('Open-Meteo'));
  assert.equal(formatTime(null),'Sin fecha disponible');assert.equal(formatTime('invalid date'),'Fecha no disponible');
});
