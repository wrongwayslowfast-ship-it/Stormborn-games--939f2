// Original travel stamps. The large centrepiece is the playable regional outline.
// Icons are graphic motifs for a subject class, not drawings of specific monuments.
const stampMotifs={
 peak:'M1 43 17 10 25 25 34 5 52 43ZM10 26 18 22 23 27M28 19 34 16 42 22',
 bridge:'M2 17H51V42H44C44 17 9 17 9 42H2ZM7 17V9M45 17V9',
 waves:'M1 17Q9 11 17 17T33 17T50 17M1 27Q9 21 17 27T33 27T50 27M1 37Q9 31 17 37T33 37T50 37',
 boat:'M1 32H51L40 43H13ZM25 29V3L5 29ZM30 10V29H46Z',
 grain:'M26 48V12M26 40Q5 40 8 25Q21 26 26 40M26 29Q47 29 44 15Q30 17 26 29M26 23Q9 22 10 8Q23 10 26 23M26 14 30 1 35 10Z',
 temple:'M1 17H51L26 3ZM6 42H46M11 21V38M41 21V38M21 21V38M31 21V38',
 tower:'M10 45V20L5 14V4H14V10H22V4H31V10H38V4H47V14L42 20V45H32V35Q26 25 20 35V45ZM11 20H42',
 town:'M1 44V24L14 14 21 20V11L32 3 50 17V44ZM21 20 27 24V44M9 44V32H16V44M34 18H39V25H34Z',
 arch:'M5 43V21Q5 12 26 3Q47 12 47 21V43H37V28Q26 10 15 28V43ZM1 43H51',
 star:'M26 1 32 17 50 22 32 28 26 46 20 28 2 22 20 17Z',
 bird:'M25 26Q14 5 1 14Q18 19 19 39L27 34Q32 17 51 14Q38 5 25 26Z',
 fish:'M14 22Q30 3 50 22Q30 42 14 26L2 36V11ZM35 17V27M41 21H42',
 forest:'M26 1 9 22H17L4 38H48L35 22H43ZM26 38V47',
 train:'M10 37V9Q9 2 26 2T42 9V37ZM11 21H42M26 3V20M15 30H18M34 30H37M18 37 10 46M34 37 42 46',
 plane:'M2 29V21L21 15Q26 -10 31 15L50 21V29L31 25V36L37 41H15L21 36V25Z',
 mill:'M6 45H46M15 44 22 18 36 44M24 19 2 12 10 6ZM24 19 33 1 40 8ZM24 19 47 27 40 33Z',
 music:'M14 35V11L41 4V30M14 17 41 10M14 35A6 6 0 1 1 13 34M41 30A6 6 0 1 1 40 29',
 ball:'M26 3A20 20 0 1 1 25 3ZM26 3V43M6 23H46M12 10Q29 23 12 36M39 10Q23 23 39 36',
 bowl:'M2 21H50Q26 62 2 21M15 43H37M18 14Q13 10 18 5M28 14Q23 10 28 5M38 14Q33 10 38 5',
 cloth:'M2 5H50V42H2ZM3 23 14 9 26 23 38 9 49 23 38 38 26 23 14 38Z'
}
stampMotifs.columns=stampMotifs.temple
function fieldArt(item){
 const {country,region}=item.locations[0]
 const geo=SGE.get(country).geometry[region]
 const [x,y,w,h]=geo.b
 const seed=item.ref||item.id
 const [ink,sea,sun,paper]=[
  ['#153446','#288981','#ff8551','#fff1c3'],['#19304a','#4963a2','#fcc05c','#fff4d6'],
  ['#442648','#b35359','#ffb350','#fff3d8'],['#194348','#46815b','#febf58','#fff7d4'],
  ['#372449','#86578c','#fe9770','#faf2d6'],['#132e48','#117c9e','#f47c56','#fff2cc']
 ][seed%6]
 const label=(t,y,size,fill)=>'<text x="120" y="'+y+'" font-size="'+size+'" font-weight="700" font-family="system-ui,sans-serif" text-anchor="middle" fill="'+fill+'" '+(t.length*size>310?'textLength="206" lengthAdjust="spacingAndGlyphs"':'')+'>'+t.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</text>'
 const rays=Array.from({length:28},(_,i)=>'<path transform="rotate('+(i*360/28+seed%40)+')" d="M0 21L-6 182H6Z"/>').join('')
 const scale=Math.min(152/w,115/h)
 return '<rect width="240" height="240" fill="'+paper+'"/><svg x="6" y="6" width="228" height="173">'+
  '<rect width="228" height="173" fill="'+sea+'"/><g fill="'+paper+'" opacity=".14" transform="translate('+(36+seed%157)+' '+(35+seed%76)+')">'+rays+'</g>'+
  '<circle cx="'+(50+seed%128)+'" cy="80" r="58" fill="'+sun+'"/>'+
  '<g transform="translate(114 82) scale('+scale+') translate('+(-x-w/2)+' '+(-y-h/2)+')">'+
  '<path d="'+geo.d+'" fill-rule="evenodd" fill="'+paper+'" stroke="'+ink+'" stroke-width="2" vector-effect="non-scaling-stroke"/></g>'+
  '<path d="M0 149L228 134V176H0Z" fill="'+ink+'"/><circle cx="43" cy="133" r="34" fill="'+ink+'" stroke="'+paper+'" stroke-width="2"/>'+
  '<path transform="translate(17 109)" d="'+stampMotifs[item.art]+'" stroke="'+paper+'" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'+
  '<text x="216" y="160" text-anchor="end" font-size="12" font-family="monospace" letter-spacing="2" fill="'+paper+'">№ '+item.id+'</text></svg>'+
  label(item.name,203,16,ink)+label(item.detail,224,11,ink)
}
