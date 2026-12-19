// Original layered postcard illustrations. A single viewBox is cropped into live tiles.
function postcard(item){
 if(item.art.startsWith('regional:'))return regionalPostcard(item)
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
 frames[a]()+line('M4 4H236V236H4Z',cream,3)+repeat(9,i=>circle(12+27*i,226,2+i%3,gold))
}

// Symbolic, original regional postcards. No claim of photographic or exact architectural accuracy.
// Preserve the existing Vietnam renderer byte-for-byte for previously released puzzle pieces.
function regionalPostcard(item){
 const seed=item.id%100, palettes=[
 ['#b9dbe7','#29485b','#a6bd8e','#f4c36b','#f5eee0'],['#ead4b9','#633d35','#bc7859','#e6ac6f','#fff1d5'],
 ['#bdcde0','#263d61','#719d9d','#efa85d','#e9edf7'],['#bcdcc2','#30594c','#84a570','#d8ba69','#f7e8cf'],
 ['#f0cbb9','#57486b','#b18c96','#ffce78','#fff6e2']]
 const [sky,ink,land,gold,paper]=palettes[seed%palettes.length]
 const r=(x,y,w,h,c)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'"/>'
 const c=(x,y,rad,f)=>'<circle cx="'+x+'" cy="'+y+'" r="'+rad+'" fill="'+f+'"/>'
 const p=(d,f)=>'<path d="'+d+'" fill="'+f+'"/>'
 const l=(d,f=ink,w=4)=>'<path d="'+d+'" fill="none" stroke="'+f+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round"/>'
 const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
 const trees=seq(6,i=>r(20+i*39,133,5,61,ink)+p('M'+(4+i*39)+' 147l18 -59 18 59Z',land))
 const house=r(55,91,130,83,paper)+p('M44 91L120 48L196 91Z',ink)+seq(3,i=>r(66+45*i,109,22,35,land))+r(111,132,20,42,ink)
 const mountain=p('M0 184L65 105L111 143L164 44L240 169V210H0Z',ink)+p('M164 44L130 99L164 85L192 104Z',paper)
 const water=r(0,161,240,60,land)+seq(9,i=>l('M'+((i*47+seed)%190)+' '+(166+i*6)+'h35',paper,2))
 const bridge=l('M11 158Q120 33 229 158',ink,12)+l('M0 155H240',ink,9)+seq(8,i=>l('M'+(23+i*28)+' 155v-'+Math.round(10+50*Math.sin(i*Math.PI/7)),ink,3))
 const motif=item.art.slice(9)
 let shape
 switch(motif){
 case 'bridge':shape=water+bridge;break
 case 'glacier':shape=mountain+p('M0 184L88 113L122 138L164 96L240 170V220H0Z',paper)+seq(6,i=>l('M'+(30+i*32)+' 169l15 -30',land,3));break
 case 'canyon':shape=p('M0 77L70 97L102 143L139 130L166 97L240 71V221H0Z',ink)+seq(5,i=>l('M0 '+(93+i*23)+'L67 '+(110+i*20)+'L105 '+(148+i*10)+'L145 '+(146+i*12)+'L178 '+(109+i*20)+'L240 '+(86+i*23),i%2?gold:land,8))+l('M108 213Q78 181 130 162',paper,6);break
 case 'spring':shape=water+seq(5,i=>'<ellipse cx="120" cy="166" rx="'+(105-i*19)+'" ry="'+(34-i*5)+'" fill="'+[ink,gold,land,paper,sky][i]+'"/>')+seq(3,i=>l('M'+(93+i*27)+' 139q-9 -18 0 -30t0 -29',paper,3));break
 case 'redwood':case 'forest':shape=seq(7,i=>r(i*38+4,46+(i%3)*13,16,174,ink)+p('M'+(i*38-17)+' 95l29 -80 29 80Z',land))+p('M0 207Q120 170 240 211V221H0Z',gold);break
 case 'dunes':shape=seq(5,i=>p('M0 '+(123+i*16)+'Q'+(48+i*12)+' '+(43+i*19)+' 240 '+(147+i*14)+'V221H0Z',i%2?land:gold));break
 case 'house':shape=house;break
 case 'hall':shape=r(35,91,170,90,paper)+p('M25 91L120 43L215 91Z',ink)+seq(5,i=>r(45+i*35,100,12,76,ink))+r(29,179,182,10,gold);break
 case 'gator':shape=water+p('M30 151Q65 116 127 144L205 130L229 155L174 164L130 168L61 166L18 189Z',ink)+c(196,145,5,gold)+seq(5,i=>p('M'+(52+i*18)+' 147l8 -12 8 12Z',land));break
 case 'volcano':shape=p('M0 211L102 83L145 83L240 211Z',ink)+p('M100 83L125 112L147 83L136 149L166 180L148 209H119L132 180L107 146Z',gold)+seq(4,i=>c(116+i*9,67-i*12,11+i*3,paper));break
 case 'lava':shape=p('M0 120L51 79L110 113L158 68L240 126V221H0Z',ink)+seq(8,i=>l('M'+(i*34)+' 145l-17 26 30 24',land,4));break
 case 'mounds':shape=seq(4,i=>p('M'+(i*64-10)+' 183q30 -'+(45+i*12)+' 64 0Z',land))+l('M0 184H240',ink,4)+seq(5,i=>l('M'+(22+i*44)+' 195h23',gold,3));break
 case 'grass':shape=seq(16,i=>l('M'+(8+i*15)+' 210q-11 -'+(25+i%5*12)+' 4 -'+(62+i%4*9),i%2?ink:gold,4));break
 case 'cave':shape=p('M0 221V0H240V221L193 134L164 78L100 68L48 117Z',ink)+seq(6,i=>p('M'+(i*40)+' 0l20 '+(42+i%3*22)+'l20 -80Z',land))+l('M48 210Q120 161 192 210',paper,5);break
 case 'trumpet':shape=l('M40 118H155Q176 118 176 93V77M40 132H132Q153 132 153 155Q153 175 131 175H93',gold,15)+p('M175 65L218 35V120L175 93Z',ink)+seq(3,i=>r(78+i*24,98,8,45,ink))+r(29,112,18,26,paper);break
 case 'lighthouse':shape=water+p('M87 185L100 65H142L153 185Z',paper)+r(97,64,48,24,ink)+p('M91 64L121 40L151 64Z',gold)+p('M121 73L12 48V100Z',gold);break
 case 'fort':shape=water+r(32,104,176,74,ink)+seq(6,i=>r(32+i*29,91,15,20,ink))+seq(5,i=>r(43+i*32,127,13,25,paper));break
 case 'mill':shape=r(18,100,189,82,ink)+seq(5,i=>r(29+i*34,111,19,27,paper))+r(174,41,22,72,ink)+seq(3,i=>c(184+i*7,34-i*12,12,paper));break
 case 'mine':shape=p('M0 215V74L120 24L240 74V215Z',land)+p('M60 215V104Q120 48 180 104V215Z',ink)+l('M78 219L110 137M164 219L130 137',gold,5);break
 case 'canoe':shape=water+p('M16 145Q120 177 224 145L192 181H48Z',ink)+l('M62 100L173 197',gold,8)+l('M158 181L185 205',paper,16);break
 case 'arch':shape=l('M42 213Q120 -87 198 213',ink,18)+l('M42 213Q120 -87 198 213',paper,10);break
 case 'ranch':shape=r(35,104,170,91,ink)+p('M23 104L120 53L217 104Z',gold)+r(92,133,57,62,paper)+l('M0 204H240M0 181H240',ink,3);break
 case 'plow':shape=c(74,160,41,ink)+c(74,160,26,paper)+l('M74 160L141 103L203 84M141 103L166 169',ink,10)+p('M135 179L194 170L212 199L153 199Z',gold);break
 case 'peak':shape=mountain;break
 case 'river':shape=trees+water+l('M0 209Q100 147 240 183',paper,10);break
 case 'bulb':shape=c(120,100,65,gold)+r(97,153,46,39,ink)+seq(4,i=>l('M98 '+(158+i*8)+'h44',paper,3))+l('M105 145L95 107L120 125L145 107L135 145',ink,4);break
 case 'cliff':shape=p('M0 50H240V221H0Z',land)+p('M16 180Q120 48 224 180Z',ink)+seq(5,i=>r(44+i*32,136-(i%2)*17,29,38,gold))+seq(5,i=>r(50+i*32,148-(i%2)*17,12,18,ink));break
 case 'statue':shape=r(79,186,82,26,ink)+p('M99 185L95 129L111 93L104 72L126 57L140 86L137 128L155 185Z',land)+l('M111 100L76 62L76 28',land,17)+p('M64 32L76 8L88 32Z',gold)+seq(5,i=>l('M125 62l'+(i*8-16)+' -16',ink,3));break
 case 'plane':shape=p('M16 105L100 91L118 48L133 48L145 94L224 109L224 125L143 120L135 174L157 191H82L105 174L101 120L16 125Z',ink)+l('M116 61H134',gold,5);break
 case 'lake':shape=mountain+water+'<ellipse cx="120" cy="170" rx="99" ry="32" fill="'+sky+'"/>'+l('M31 177Q120 205 209 177',paper,4);break
 case 'fossil':shape=seq(5,i=>r(0,80+i*26,240,26,[land,gold,ink,paper,land][i]))+seq(13,i=>c(50+i*10,121+Math.sin(i/2)*27,8,paper))+c(50,121,18,paper)+c(44,116,4,ink);break
 case 'mission':shape=r(42,102,156,86,paper)+r(77,64,86,52,paper)+p('M70 64Q120 8 170 64Z',ink)+l('M120 15V47M106 27H134',ink,5)+p('M98 188V142Q120 116 142 142V188Z',ink);break
 case 'train':shape=r(34,112,145,55,ink)+r(125,77,57,73,ink)+r(62,79,17,44,ink)+r(45,119,63,17,gold)+seq(4,i=>c(48+i*44,176,18,ink)+c(48+i*44,176,9,gold))+l('M0 205H240',paper,6);break
 case 'ship':shape=water+p('M18 145L222 145L186 182H54Z',ink)+l('M78 55V152M145 39V152',ink,5)+p('M74 62L25 133H74ZM141 45L94 132H141ZM150 55L204 132H150Z',paper);break
 case 'islands':shape=water+seq(4,i=>p('M'+(i*60)+' '+(157+i%2*18)+'q24 -43 65 0Z',ink));break
 case 'geyser':shape=water+p('M76 177Q95 146 111 162Q101 116 113 65Q112 32 120 20Q137 69 128 111Q143 130 130 162Q159 145 164 177Z',paper)+seq(5,i=>c(85+i*18,73+(i%2)*21,5,sky));break
 default:throw Error('Missing regional illustration '+motif)
 }
 // A unique border pattern also distinguishes visually related motifs and preserves tile alignment.
 return r(0,0,240,240,sky)+c(24+seed*37%192,31,21,gold)+p('M0 145L48 92L97 123L163 83L240 140V221H0Z',land)+shape+r(0,220,240,20,ink)+seq(10,i=>c(12+i*24,230,2+(seed+i)%4,(seed+i)%2?gold:paper))+l('M4 4H236V236H4Z',paper,3)
}
