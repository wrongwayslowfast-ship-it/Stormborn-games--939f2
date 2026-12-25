// Field records use the existing collectible contract. Only decode the requested page.
const FieldGuide=(()=>{
 const themes={}
 function theme(codes,category,symbol,note){
  for(const code of codes.split(' '))themes[code]={category,symbol,note}
 }
 theme('AGRF CULT EST ESTO ESTR ESTT FRM FRMS FRMT GRVC GRVO RESA VIN VINS DARY SCHA BSTN',1,'grain','Field boundaries, roads and water supplies are clues to how people farm a landscape.')
 theme('GRAZ STBL RNCH',3,'grain','The seasonal availability of grass and water shapes herding routes.')
 theme('RESW ZOO RKRY',4,'bird','Wildlife populations depend on routes between feeding areas and breeding grounds.')
 theme('AQC FISH PNDSF RF',5,'fish','Water depth, temperature and salinity influence which species can live here.')
 theme('FRST GDN GROVE TREE MGV SCRB CLG',6,'forest','The leaves of plants capture sunlight. Their roots help bind soil and slow erosion.')
 theme('GYSR SPNG WLL LK LKC LKSB STM BAY FJD COVE LGN FLLS SWMP',8,'waves','Water connects inland and coastal communities. Look for the nearest watershed or coastline on the map.')
 theme('HSTS CSTL FT PAL GATE WALL TOWR CTYD',11,'tower','Look at the terrain around this site. Elevation and approaches by land or water often influenced where people built.')
 theme('CH CTRR CVNT MSQE MSTY PGDA RLG SHRN SYG TMPL',12,'arch','Religious sites are part of the built landscape. Their forms reflect different building traditions and uses.')
 theme('MNMT TMB CMTY BTL CARN PYR PYRS',13,'tower','Places of remembrance connect a community’s history with a particular location.')
 theme('OPRA THTR AMTH',16,'arch','The arrangement of a performance space shapes what an audience can see and hear.')
 theme('ART MUS ARCHV LIBR',20,'columns','Cultural collections preserve material evidence. The origin and history of an object are called its provenance.')
 theme('RD ST',21,'bridge','Roads reflect both the physical terrain and the places people need to reach.')
 theme('RRQ RSTN RSTP TRAM',22,'train','Railways need gentle gradients. Bridges, tunnels and winding paths help them cross steep ground.')
 theme('BTYD DCKY FYT HBR LTHSE MAR PIER PRT WHRF BCN',23,'boat','Sheltered water, depth and access to land routes influence where boats can call.')
 theme('AIRF AIRH AIRP',24,'plane','Aircraft can connect regions separated by mountains, ice or stretches of open water.')
 theme('CTRS',25,'plane','Launch sites and tracking stations are parts of the ground infrastructure of spaceflight.')
 theme('BDG CNL DAM WTRW',26,'bridge','A crossing or waterway can change the routes people use to reach work, markets and services.')
 theme('PS MLWND MLWTR',27,'mill','Power can come from moving air or water, sunlight or fuels. These resources vary by location.')
 theme('MFG MFGC MFGPH ML MLO MLSG',28,'mill','Processing raw materials close to their source can reduce the weight of goods shipped elsewhere.')
 theme('MNA MNAU MNN',29,'peak','The location of mineral resources reflects the geological history of a region.')
 theme('MKT MALL HTL CSNO SPA',30,'town','Trading and hospitality connect local communities with visitors and goods from farther afield.')
 theme('ADMF CTHSE CTRCM GOVL HSP PO PP SCH',31,'columns','The distance between settlements affects how people reach public services.')
 theme('ASTR OBS OBSR STNB STNR SCHT UNIV',32,'star','Research and communication sites link local observations with wider networks of knowledge.')
 theme('STDM ATHF',33,'ball','Sports grounds are also places where communities come together as spectators.')
 theme('FRSTF',38,'forest','Buried plant material can preserve details of ancient environments as minerals replace the original tissue.')
 theme('ANS RUIN',39,'columns','Archaeologists record the position of each find. Moving an object can erase clues to its age and use.')
 theme('PRK RESF RESN',40,'forest','Connected green spaces give species more room to move as local conditions change.')
 theme('BLDG HSE SQR PPL PPLA PPLA2 PPLA3 PPLC PPLH PPLL PPLS PPLX',10,'town','Local place names can preserve traces of languages and settlement patterns over many generations.')
 theme('ATOL BEACH BCH CAPE HDLD ISL ISLET PT',7,'waves','Waves and currents move sediment, changing the outline of a shore over time.')
 theme('GLCR NTK',7,'peak','Moving ice grinds rock and carries sediment. A nunatak is an exposed summit surrounded by ice.')
 theme('CRTR VLC',7,'peak','Volcanic landscapes can change suddenly in an eruption and then weather slowly over centuries.')
 theme('AREA BLOW CAVE CLF CNYN DUNE GRGE HLL LCTY MND MT MTS OAS PASS PK PLAT RDGE RGN RKS VAL',7,'peak','Relief is the difference between high and low ground. It affects drainage, travel and settlement.')
 const expansion=typeof STORMBORN_TERRITORY_COLLECTIONS==='undefined'?{pages:{},extraTypes:{}}:STORMBORN_TERRITORY_COLLECTIONS
 for(const code of Object.keys(expansion.extraTypes))if(!themes[code]){
  const aquatic=['CHN','PND','RFS'].includes(code)
  theme(code,aquatic?5:7,aquatic?'waves':'peak','A named geographic feature recorded in the gazetteer. The game uses generalized map outlines, not detailed surveys.')
 }
 const icons={1:'grain',5:'fish',7:'peak',11:'tower',12:'arch',13:'columns',14:'cloth',15:'music',17:'bowl',19:'cloth',20:'columns',21:'town',23:'boat',32:'star',39:'columns',40:'forest'}
 function page(meta,n,names){
  const {country,first,title}=meta
  return JSON.parse(FieldData[country+'/'+n]??expansion.pages[country+'/'+n]).map(([ref,name,code,region,a,b,association],i)=>{
   const {count,rows,cols}=Economy.config.tiers[n]
   const place=names[region]
   const {category,symbol,note}=ref?themes[code]:{category:code,symbol:icons[code]}
   const type=ref?(FieldTypes[code]||expansion.extraTypes[code]):Economy.categories[category-1]
   const coord=(v,p,m)=>Math.abs(v).toFixed(3)+'° '+(v<0?m:p)
   const detail=ref?coord(a,'N','S')+' · '+coord(b,'E','W'):place+' · '+title
   const countries=meta.geographyExpansion?[]:country==='arctic'?[['usa','canada','greenland','iceland','norway','sweden','finland','russia'][+region-1]]:country==='antarctica'?[]:[country]
   return {id:first+n*10+i,name,version:1,collection:country,countries,territories:meta.geographyExpansion?[country]:countries.includes('greenland')?['greenland']:[],
    cultures:[meta.geographyExpansion&&!ref?'Geography map study · '+title:title+' · '+place+' regional collection'],category,art:symbol,field:true,ref,detail,type:'regional stamp · '+type,place,
    description:ref?name+' · '+type+' · '+place+', '+title+'. '+detail+'.'+(association==='near-coast'?' Near the generalized mapped outline.':association==='territory-wide'?' Territory-wide record; the small-scale map may omit its exact island or component.':''):a,
    context:ref?note+' Map data © GeoNames, CC BY 4.0.':meta.geographyExpansion?'Educational map study based on the generalized Natural Earth source, not a named attraction.':detail+'. The marker represents one regional connection.',
    sources:ref?['https://www.geonames.org/'+ref+'/','https://creativecommons.org/licenses/by/4.0/']:[b],
    locations:[{country,region}],tier:n,count,rows,cols}
  })
 }
 return {page}
})()
