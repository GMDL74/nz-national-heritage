'use strict';
function mapGrid(features){
 if(!features.length)return "";
 const e=v=>String(v).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
 const x=lon=>((lon+180)/360*720).toFixed(2),y=lat=>((90-lat)/180*360).toFixed(2);
 const meridians=Array.from({length:13},(_,i)=>i*60).map(p=>`<path d="M${p} 0V360"/>`).join("");
 const parallels=Array.from({length:7},(_,i)=>i*60).map(p=>`<path d="M0 ${p}H720"/>`).join("");
 return `<section class="coordinate-view"><h2>Reviewed place centroids</h2><p>Longitude and latitude grid only, not a coastline map. Each marker opens the corresponding evidence card. The plotted points describe places, not precise events.</p><svg class="coordinate-grid" viewBox="0 0 720 360" role="group" aria-label="World coordinate grid with reviewed place centroids" xmlns="http://www.w3.org/2000/svg"><g class="grid-lines">${meridians}${parallels}</g>${features.map(p=>`<a href="#place-${e(p.id)}" aria-label="${e(p.properties.label)} evidence card"><circle cx="${x(p.geometry.coordinates[0])}" cy="${y(p.geometry.coordinates[1])}" r="8" class="map-point"/><title>${e(p.properties.label)}</title></a>`).join("")}</svg><p>Use the place cards below for the same information in text.</p></section>`;
}
module.exports={mapGrid};
