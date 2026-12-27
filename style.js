'use strict';
// شكل الخريطة: طبقاتنا فوق بيانات OpenMapTiles، بألوان هادية وطرق سريعة واضحة
const SAT={type:'raster',tiles:['https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],tileSize:256,maxzoom:18,attribution:'Imagery: Esri, Maxar, Earthstar Geographics'},SATL={id:'sat',type:'raster',source:'sat',layout:{visibility:'none'},paint:{'raster-brightness-min':['interpolate',['linear'],['zoom'],11,.28,16,.1],'raster-contrast':.1}};
// على القمر الصناعي: صورة أفتح، وطرق رفيعة بلون رملي ورمادي، وأسماء بيضاء
const Z=(...z)=>['interpolate',['exponential',1.5],['zoom'],...z],SATP={hwc:['#2b2415',Z(5,.8,10,2.4,14,6.5,18,24)],hw:['#efd595',Z(5,.4,10,1.3,14,4.5,18,20)],lnkc:['#e2cc93',Z(11,.6,18,9)],mjc:['rgba(20,24,28,.45)',Z(9,.8,14,3.6,18,20)],mj:['#b4b8bb',Z(9,.5,14,2.4,18,17)]},OLD={};
function setSat(map,on){for(const l of map.getStyle().layers){if(!l.source&&l.id!=='bg')continue;const src=l['source-layer'];if(l.id==='sat')map.setLayoutProperty(l.id,'visibility',on?'visible':'none');
 else if(src==='building'||['mn','mnc','svc','rail','river','tun'].includes(l.id))map.setLayoutProperty(l.id,'visibility',on?'none':'visible');
 else if(SATP[l.id]){OLD[l.id]=OLD[l.id]||[l.paint['line-color'],l.paint['line-width']];const[c,w]=on?SATP[l.id]:OLD[l.id];map.setPaintProperty(l.id,'line-color',c);map.setPaintProperty(l.id,'line-width',w)}
 else if(l.type==='symbol'&&l.id!=='ref'){OLD[l.id]=OLD[l.id]||l.paint['text-color'];map.setPaintProperty(l.id,'text-color',on?'#fff':OLD[l.id]);map.setPaintProperty(l.id,'text-halo-color',on?'rgba(10,20,30,.9)':'#fff')}}}
// الزحمة: خطوط عريضة على الطريق نفسه، أخضر وأصفر وأحمر
const FLOW=(()=>{const lv=['to-number',['get','traffic_level'],1],col=['case',['==',['get','road_closure'],true],'#5c1210',['<',lv,.15],'#a31712',['<',lv,.4],'#f0412f',['<',lv,.75],'#ffc93c','#16df9a'],two=['==',['get','traffic_road_coverage'],'one_side'];
 const lay=(id,types,min,w,off)=>({id,type:'line',source:'flow','source-layer':'Traffic flow',minzoom:min,filter:['in',['get','road_type'],['literal',types]],layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':col,'line-width':Z(...w),'line-offset':['interpolate',['exponential',1.5],['zoom'],...off.flatMap((v,i)=>i%2?[['case',two,v,0]]:[v])]}});
 return[lay('flow3',['Major local road','Local road','Minor local road'],14,[14,1.6,18,6],[14,1.4,18,6]),lay('flow2',['Secondary road','Connecting road'],12,[12,1.8,14,3,18,9],[12,1,14,2,18,8]),lay('flow1',['Motorway','International road','Major road'],5,[5,1.4,9,3.4,11,5,14,7,18,16],[5,0,11,.6,14,3,18,10])]})();
// لوحة رقم الطريق
function shield(map){const c=document.createElement('canvas');c.width=60;c.height=44;const x=c.getContext('2d'),b=(m,r,f)=>{x.fillStyle=f;x.beginPath();x.roundRect(m,m,60-2*m,44-2*m,r);x.fill()};b(0,10,'#fff');b(3,8,'#5f9a3c');b(7,5,'#fff');map.addImage('shield',x.getImageData(0,0,60,44),{pixelRatio:2,stretchX:[[16,44]],stretchY:[[16,28]],content:[11,9,49,35]})}
function mapStyle(base){
 const src=Object.keys(base.sources).find(k=>base.sources[k].type==='vector'),w=(...z)=>['interpolate',['exponential',1.5],['zoom'],...z];
 const cls=(...c)=>['in',['get','class'],['literal',c]],name=['coalesce',['get','name:ar'],['get','name']],F=['Noto Sans Regular'],B=['Noto Sans Bold'];
 const fill=(id,l,color,filter,x={})=>({id,type:'fill',source:src,'source-layer':l,...(filter?{filter}:{}),paint:{'fill-color':color,...x}});
 const road=(id,c,color,width,min=5)=>({id,type:'line',source:src,'source-layer':'transportation',minzoom:min,filter:['all',cls(...c),['!=',['get','brunnel'],'tunnel']],layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':color,'line-width':width}});
 const text=(id,l,size,color,o={})=>({id,type:'symbol',source:src,'source-layer':l,...(o.min?{minzoom:o.min}:{}),...(o.max?{maxzoom:o.max}:{}),...(o.filter?{filter:o.filter}:{}),layout:{'text-field':name,'text-font':o.font||F,'text-size':size,'text-max-width':8,...o.layout},paint:{'text-color':color,'text-halo-color':'#fff','text-halo-width':1.6}});
 const HW=['motorway','trunk'],MJ=['primary','secondary'],MN=['tertiary','minor'],SV=['service','track'];
 const POI=['match',['get','class'],['restaurant','fast_food','cafe','bar','bakery'],'#c65f10',['hospital','pharmacy','clinic'],'#c8342b',['shop','grocery','clothing_store','mall'],'#2a66c9',['park','garden','pitch','stadium'],'#24854c','#5f6b78'];
 return{...base,sources:{...base.sources,sat:SAT},layers:[
 {id:'bg',type:'background',paint:{'background-color':'#f4f3f0'}},
 fill('res','landuse','#efeeeb',cls('residential','suburb','neighbourhood')),fill('ind','landuse','#ebebe9',cls('commercial','industrial','retail','railway')),fill('sch','landuse','#eceaf2',cls('school','university','college')),fill('hos','landuse','#f8e6e4',cls('hospital')),fill('pit','landuse','#c3ebcc',cls('pitch','stadium','playground','cemetery')),
 fill('sand','landcover','#f3ecd8',cls('sand')),fill('grass','landcover','#d0efd6',cls('grass','wood','farmland')),fill('park','park','#cdeed3'),fill('water','water','#8fd6ea'),SATL,
 {id:'river',type:'line',source:src,'source-layer':'waterway',paint:{'line-color':'#8fd6ea','line-width':w(10,1,16,4)}},
 {...road('tun',[...HW,...MJ,...MN],'#c9d3de',w(10,1.5,18,16),11),filter:['all',cls(...HW,...MJ,...MN),['==',['get','brunnel'],'tunnel']]},
 road('svc',SV,'#e3e6ea',w(14,1,18,8),14),road('mnc',MN,'#d3d8de',w(12,.8,14,3,18,21),12),road('mjc',MJ,'#b3bfcc',w(9,1.4,14,7,18,31),9),
 road('mn',MN,'#ffffff',w(12.500,.4,14,2,18,18),12.5),road('mj',MJ,'#d9e2ec',w(9,.8,14,5.2,18,27),9),
 road('hwc',HW,'#6f8fb0',w(5,.8,10,3.2,14,10,18,38)),road('hw',HW,'#a3bdd8',w(5,.4,10,2,14,7.5,18,33)),
 road('lnkc',['motorway_link','trunk_link'],'#6f8fb0',w(11,1,18,16),11),
 {id:'rail',type:'line',source:src,'source-layer':'transportation',minzoom:12,filter:cls('rail','transit'),paint:{'line-color':'#b9bec5','line-width':1.4}},
 {id:'bld',type:'fill-extrusion',source:src,'source-layer':'building',minzoom:15,paint:{'fill-extrusion-color':'#e4e6ea','fill-extrusion-height':['interpolate',['linear'],['zoom'],15,0,16,['coalesce',['get','render_height'],5]],'fill-extrusion-base':['coalesce',['get','render_min_height'],0],'fill-extrusion-opacity':.75}},
 {id:'bnd',type:'line',source:src,'source-layer':'boundary',filter:['==',['get','admin_level'],2],paint:{'line-color':'#8a9097','line-width':1.2}},
 {id:'route-slot',type:'background',paint:{'background-opacity':0}},
 text('rn','transportation_name',w(13,11,18,16),'#47525e',{min:12,layout:{'symbol-placement':'line'}}),
 {id:'poid',type:'circle',source:src,'source-layer':'poi',minzoom:15,filter:['<=',['coalesce',['get','rank'],99],30],paint:{'circle-radius':5.5,'circle-color':POI,'circle-stroke-color':'#fff','circle-stroke-width':1.5}},
 text('poi','poi',12,POI,{min:15,filter:['<=',['coalesce',['get','rank'],99],30],layout:{'text-anchor':'top','text-offset':[0,.7]}}),
 {id:'ref',type:'symbol',source:src,'source-layer':'transportation_name',minzoom:8,filter:['all',['has','ref'],['<=',['length',['to-string',['get','ref']]],5],cls(...HW,...MJ)],layout:{'symbol-placement':'line','symbol-spacing':420,'text-field':['get','ref'],'text-font':B,'text-size':11,'text-rotation-alignment':'viewport','icon-rotation-alignment':'viewport','icon-image':'shield','icon-text-fit':'both'},paint:{'text-color':'#20262b'}},
 text('wn','water_name',13,'#2b7f98'),
 text('hood','place',w(11,12,15,16),'#5f6872',{min:11,max:16,filter:cls('suburb','quarter','neighbourhood','village','hamlet')}),
 text('city','place',w(4,12,11,22),'#24292f',{max:13,font:B,filter:cls('city','town')}),text('ctry','place',14,'#24292f',{max:7,font:B,filter:cls('country')})]}}
