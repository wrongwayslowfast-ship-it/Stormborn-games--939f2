// Original layered postcard illustrations. A single viewBox is cropped into live tiles.
function postcard(item){
 if(item.field)return fieldArt(item)
 const ink='#143047',jade='#167977',sea='#46b7b0',gold='#ffc45f',red='#d85440',cream='#fff3cd',green='#98b95a'
 const a=item.art, seed=item.id%100
 const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
 const p=(d,c=ink)=>'<path d="'+d+'" fill="'+c+'"/>'
 const line=(d,c=ink,w=2)=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-linecap="round"/>'
 const circle=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>'
 const rect=(x,y,w,h,c)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'"/>'
 const at=(x,y,k,shape)=>'<g transform="translate('+x+' '+y+') scale('+k+')">'+shape+'</g>'
 const windows=repeat(4,i=>rect(24+15*i,44,9,21,i%2?cream:ink))
 const roof=p('M0 34Q19 36 50 8Q81 36 100 34L91 41H9Z',red)+line('M6 36H94',gold,3)
 const house=rect(14,35,72,35,gold)+windows+roof+rect(9,68,82,5,ink)
 const temple=house+at(10,-12,.8,house)+at(20,-25,.6,house)
 const boat=p('M0 20Q42 28 100 17L84 34H19Z',ink)+line('M8 24L90 22',red,3)
 const sail=boat+p('M52 18L52 -38Q78 -22 85 16Z',cream)+p('M48 -25L18 17H48Z',gold)
 const tree=rect(-2,-5,4,18,ink)+p('M-19 0L0 -49L19 0Z',jade)+p('M-13 -18L0 -53L13 -18Z',green)
 const petals=repeat(10,i=>'<ellipse cx="0" cy="-13" rx="6" ry="14" fill="'+(i%2?gold:cream)+'" transform="rotate('+i*36+')"/>')+circle(0,0,10,red)
 const hills=repeat(5,i=>at(i*48-20,177,1,p('M0 0Q8 -18 12 -'+(48+(seed+i*13)%49)+' Q34 -112 46 -59L68 0Z',i%2?jade:ink)))
 const wire=line('M-5 18Q105 97 245 46',ink,3)
 const car=rect(-18,0,36,28,red)+rect(-14,3,28,14,cream)+rect(-1,0,2,18,ink)+line('M0 -12V0')
 const bowl=p('M31 135H209Q192 204 120 204Q48 204 31 135',cream)+line('M40 151Q120 175 200 151',jade,6)
 const food=repeat(8,i=>circle(59+i*17,123-(i%3)*10,15,[gold,green,red][i%3]))
 const market=house+repeat(6,i=>rect(5+i*15,34,15,15,i%2?red:cream))+at(12,15,.34,food)
 const bridge=line('M4 167Q120 29 236 167',red,14)+line('M4 163H236',ink,9)+repeat(9,i=>line('M'+(24+i*24)+' 158v-'+(12+48*Math.sin(i*Math.PI/8)),gold,4))
 const peak=p('M0 183L82 81L107 93L151 44L240 162V190Z',ink)+p('M151 44L110 96L154 78L179 103Z',cream)
 const reeds=repeat(7,i=>at(53+i*22,191,.7+(i%3)*.2,line('M0 0Q7 -72 -13 -109',jade,4)+repeat(6,j=>circle(-12+j*2,-115+j*7,5,gold))))
 const forest=repeat(7,i=>at(i*38,172+i%2*10,1+i%3*.45,tree))
 const frames={
 lantern:()=>line('M120 0V212',gold,6)+circle(120,113,68,red)+repeat(3,i=>'<ellipse cx="120" cy="113" rx="'+(17+i*20)+'" ry="68" fill="none" stroke="#ffca65" stroke-width="3"/>')+rect(99,39,42,10,ink)+rect(99,178,42,10,ink),
 pepper:()=>line('M22 195Q95 48 210 29',ink,6)+repeat(5,i=>at(68+i*28,115-i*15,1,p('M0 0Q-56 -5 -40 -60Q-4 -49 0 0',jade)+repeat(8,j=>circle(j%2*6,j*9,6,j%3?ink:red)))),
 kayak:()=>at(12,134,2,boat)+line('M53 106L172 207',gold,6)+line('M55 106L75 123',cream,12),
 flower:()=>repeat(5,i=>at(30+i*45,72+i%3*29,1.2,line('M0 0V112',jade,5)+petals)),
 fruit:()=>at(-45,-20,1.35,food)+bowl,bottle:()=>rect(105,35,30,38,ink)+rect(84,68,72,128,red)+rect(84,96,72,71,gold)+at(120,132,.9,petals)+rect(103,31,34,9,cream),
 rice:()=>reeds,beach:()=>p('M0 143Q198 164 240 235V240H0Z',gold)+line('M76 115V196',ink,6)+p('M10 122Q75 34 142 122Z',red)+p('M49 122Q76 34 105 122Z',cream),
 dumpling:()=>repeat(3,i=>at(72+i*50,120-i%2*27,1.3,petals))+bowl,
 river:()=>p('M0 125Q118 126 240 200V240H0Z',jade)+at(89,131,1,sail),
 cargo:()=>at(18,125,2,boat)+at(8,42,1,food),bike:()=>circle(61,161,40,ink)+circle(61,161,34,cream)+circle(179,161,40,ink)+circle(179,161,34,cream)+line('M61 161L90 105H155L112 161H61M112 161L84 87M73 86H98M179 161L144 75H165',red,8),
 pine:()=>forest+at(85,204,3,tree),float:()=>at(14,86,1.25,house)+at(126,110,1,house)+at(77,169,1,boat),
 meander:()=>at(14,109,.64,temple)+at(108,123,1.15,sail),grill:()=>rect(34,100,172,86,ink)+repeat(5,i=>line('M46 '+(110+i*16)+'h148',gold,3))+repeat(4,i=>at(60+38*i,0,1,line('M0 76V200',cream,5)+repeat(4,j=>circle(0,99+j*19,10,red)))),
 road:()=>p('M0 104H240V240H0Z',green)+line('M60 80C243 95 9 140 170 163S118 214 114 245',ink,26)+line('M60 80C243 95 9 140 170 163S118 214 114 245',gold,3),
 rowboat:()=>hills+at(60,151,1.2,boat)+line('M111 148L76 205',cream,5),
 noodle:()=>food+repeat(6,i=>line('M60 '+(115+i*4)+'q23 -29 47 0t53 0',cream,4))+line('M130 123L198 36M147 120L211 48',ink,5)+bowl,
 train:()=>rect(0,105,218,66,red)+rect(0,143,218,10,gold)+repeat(6,i=>rect(i*36,112,26,20,cream)+circle(i*36+9,171,11,ink))+rect(0,182,240,7,ink),
 cave:()=>p('M0 226V0H240V217Q195 40 123 67Q53 28 0 226',ink)+at(70,158,1,boat),
 gondola:()=>peak+wire+at(115,92,2,car),canopy:()=>forest+repeat(5,i=>circle(i*53,130+i%2*28,42,i%2?jade:green)),
 lake:()=>forest+at(130,119,.7,house)+at(24,160,.86,sail),
 mangrove:()=>repeat(5,i=>at(23+i*49,153-i%2*26,1,line('M0 -48V0L-20 33M0 0L19 35M0 0V42',ink,5)+circle(0,-62,39,jade)+circle(9,-75,20,green))),
 cruise:()=>at(17,123,2,boat+rect(14,3,73,18,cream)+rect(31,-11,44,15,gold)+repeat(6,i=>rect(19+i*11,7,7,8,ink))),
 pagoda:()=>at(37,91,1.65,temple),sampan:()=>at(26,126,1.9,boat+p('M20 20Q40 -30 64 20Z',gold))+line('M187 112L144 201',cream,6),
 isles:()=>hills+at(122,154,.8,sail),stall:()=>at(22,57,1.95,market)+repeat(4,i=>at(41+51*i,165,.75,petals)),
 peak:()=>peak+line('M151 49V16',ink,3)+p('M151 16L185 25L151 35',red)+forest,
 gate:()=>at(31,59,1.8,temple)+rect(0,163,240,49,red)+repeat(3,i=>rect(48+58*i,175,28,37,ink)+circle(62+58*i,175,14,ink)),
 shops:()=>repeat(3,i=>at(-18+i*85,78+i%2*11,1.05,house))+at(78,164,1,boat),
 arch:()=>bridge+at(129,183,.7,boat),falls:()=>hills+rect(89,79,60,114,sea)+repeat(6,i=>line('M'+(95+i*9)+' 80v111',cream,3)+circle(87+i*14,189,12,cream)),
 cable:()=>wire+at(48,59,1.3,car)+at(156,81,1.8,car)+at(85,169,.94,sail),
 street:()=>repeat(4,i=>at(i*64-18,60+(i%2)*23,.95,market))+repeat(5,i=>circle(15+i*51,72,11,red)),
 spring:()=>hills+repeat(4,i=>'<ellipse cx="120" cy="177" rx="'+(101-i*20)+'" ry="'+(33-i*6)+'" fill="'+[gold,jade,sea,cream][i]+'"/>')+repeat(3,i=>line('M'+(90+i*30)+' 153q15 -14 0 -29t0 -28',cream,4)),
 temple:()=>at(20,73,2,temple)+p('M113 47L120 5L127 47',gold),
 station:()=>rect(5,94,230,88,gold)+repeat(3,i=>at(5+i*77,51,1,p('M0 52L38 0L77 52Z',red)+rect(16,61,40,70,ink)))+circle(120,93,16,cream)+line('M120 82V93L129 99'),
 karst:()=>hills+at(32,167,.85,sail)+at(124,105,1.9,tree),
 terraces:()=>peak+repeat(9,i=>line('M-6 '+(116+i*14)+'Q47 '+(52+i*17)+' 120 '+(125+i*13)+'T250 '+(102+i*16),i%2?gold:green,14)),
 covered:()=>bridge+at(26,66,1.88,house),trangan:()=>hills+at(84,124,.64,temple)+at(99,175,.77,boat),
 vault:()=>p('M0 218V0H240V225L187 130L149 73L98 69L46 128Z',ink)+repeat(8,i=>p('M'+i*30+' 0l15 '+(45+i%3*20)+'l15 -90',jade))+at(69,172,1,boat),
 tomb:()=>forest+at(47,69,1.44,house)+repeat(6,i=>rect(65-i*8,169+i*9,110+i*16,6,cream)),
 marble:()=>hills+at(78,124,.63,temple)+at(21,196,1.75,tree),
 market:()=>repeat(4,i=>at(1+i%2*115,87+Math.floor(i/2)*66,.98,boat+at(-10,-59,.55,food))),
 highmarket:()=>peak+repeat(3,i=>at(i*80-10,92+i%2*28,1,market))+repeat(8,i=>circle(8+i*32,197,13,i%2?gold:red)),
 hall:()=>at(11,65,2.18,temple)+repeat(4,i=>rect(47+i*47,132,8,72,red)+circle(51+i*47,130,12,gold))
 }
 if(!frames[a])throw Error('Missing illustration '+a)
 const sky=['#8edccc','#ef9774','#aec8ef','#ffbe73','#88c7dd'][seed%5]
 return rect(0,0,240,240,sky)+circle(35+seed*37%166,47,30,cream)+
 repeat(5,i=>line('M'+(i*61+seed*9)%220+' '+(8+(seed*31+i*17)%64)+'h'+(14+i*5),cream,3))+
 p('M0 133L45 77L78 101L150 65L185 113L225 80L240 124V200H0Z',jade)+rect(0,148,240,92,sea)+
 repeat(31,i=>line('M'+((i*41+seed*3)%229)+' '+(151+i*37%87)+'h'+(8+i%6*3),i%2?cream:jade,1.8))+
 frames[a]()+ (item.caption?rect(8,197,224,23,ink)+'<text x="120" y="213" text-anchor="middle" font-size="11" font-weight="bold" fill="'+cream+'">'+item.caption+'</text>'+ '<text x="120" y="190" text-anchor="middle" font-size="9" fill="'+cream+'">'+item.name.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'})[c])+'</text>':'')+line('M4 4H236V236H4Z',cream,3)+repeat(9,i=>circle(12+27*i,226,2+i%3,gold))
}
