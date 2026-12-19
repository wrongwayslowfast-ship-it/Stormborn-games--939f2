// Each entry links a subject to a documented destination, not an exclusive cultural origin.
const VietnamPack=()=>{
 const places={
  H:['Hà Nội','01','https://vietnam.travel/place-to-go/red-river-delta/ha-noi/','Red River urban life','Hà Nội is the national capital on the Red River.'],
  B:['Hạ Long','22','https://vietnam.travel/place-to-go/red-river-delta/ha-long/','Hạ Long fishing communities','Fishing communities share the bay with visiting boats.'],
  S:['Sa Pa','15','https://vietnam.travel/place-to-go/northern-midlands-mountains/sapa/','Northern highland communities','Sa Pa sits above a valley of working farms in the northern mountains.'],
  N:['Ninh Bình','37','https://vietnam.travel/place-to-go/red-river-delta/ninh-binh/','Red River Delta heritage','This landscape lies at the southern gateway to the Red River Delta.'],
  U:['Huế','46','https://vietnam.travel/place-to-go/north-central-coast/hue/','Huế heritage','Huế served as the Nguyễn imperial capital from 1802 to 1945.'],
  A:['Hội An','48','https://vietnam.travel/place-to-go/central-vietnam/hoi-an/','Hội An trading port','Chinese, Japanese and European merchants helped shape this trading port.'],
  D:['Đà Nẵng','48','https://vietnam.travel/place-to-go/south-central-coast-central-highlands/da-nang/','Central coast urban life','The city links the coast with inland landscapes and major transport routes.'],
  L:['Đà Lạt','68','https://vietnam.travel/place-to-go/south-central-coast-central-highlands/dalat/','Central Highlands','The cool highland town developed as a summer retreat during French colonial rule.'],
  T:['Nha Trang','56','https://vietnam.travel/place-to-go/south-central-coast-central-highlands/nha-trang/','South central coast','A railway station and a nearby airport connect this coastal city with other regions.'],
  P:['Phong Nha','44','https://vietnam.travel/place-to-go/north-central-coast/phong-nha/','Phong Nha river communities','The village is a gateway to Phong Nha–Kẻ Bàng National Park.'],
  C:['Cần Thơ','92','https://vietnam.travel/place-to-go/mekong-delta/can-tho/','Mekong Delta river communities','River trade and orchard farming both shape life in the delta.'],
  Q:['Phú Quốc','91','https://vietnam.travel/place-to-go/mekong-delta/phu-quoc/','Island fishing and farming','Fishing and agriculture remain important alongside tourism on this island.'],
  M:['Hồ Chí Minh City','79','https://vietnam.travel/place-to-go/southeastern-vietnam/ho-chi-minh-city/','Southern urban life','The expanded city includes craft villages and coastal landscapes.']
 }
 // ID suffix, destination, category, illustration motif, subject, educational note.
 const entries=[
 [1,'A',19,'lantern','Hội An lantern','Lanterns light the streets of the old trading town after dusk.'],
 [2,'Q',1,'pepper','Island pepper','Pepper gardens grow one of the island’s distinctive crops, black pepper.'],
 [3,'B',23,'kayak','Bay kayak','A narrow kayak lets paddlers explore sheltered water among the bay’s rocky islands.'],
 [4,'L',6,'flower','Highland sunflowers','Wild sunflowers bloom in the hills around Đà Lạt in late autumn.'],
 [5,'C',1,'fruit','Delta orchard','Seasonal fruit draws visitors to the orchards during May to August.'],
 [6,'S',1,'rice','Sa Pa rice stalks','Farmers grow rice on steps cut into the valley slopes.'],
 [7,'Q',17,'bottle','Fish sauce','Phú Quốc is known for fish sauce. Traditional barrel houses are part of the island’s food heritage.'],
 [8,'T',7,'beach','Nha Trang beach','An urban beach follows the shore close to the centre of Nha Trang.'],
 [9,'A',17,'dumpling','White rose dumplings','These dumplings are one of the dishes closely associated with Hội An.'],
 [10,'H',8,'river','Red River','The Red River runs past the capital, linking the city to a much wider river basin.'],
 [11,'C',23,'cargo','Market boat','Early in the morning, boats bring the floating market to life.'],
 [12,'A',21,'bike','Countryside bicycle','A ride beyond the old town passes fields on the way to the coast.'],
 [13,'L',6,'pine','Pine hillside','Pine forests grow on the hills around this highland resort.'],
 [14,'B',9,'float','Floating village','Some local fishing communities have made homes on the water for generations.'],
 [15,'U',8,'meander','Perfume River','The river winds through the former royal capital, connecting sites along its banks.'],
 [16,'Q',17,'grill','Night market grill','Vendors near Dương Đông prepare fresh seafood at the night market.'],
 [17,'S',21,'road','Mountain switchback','Winding roads follow the steep terrain from town toward the valley floor.'],
 [18,'N',8,'rowboat','Ninh Bình boat tour','Visitors take boats along waterways beneath steep limestone towers.'],
 [19,'A',17,'noodle','Cao lầu','Cao lầu is a local noodle dish. Nearby farms supply the town’s markets with herbs and vegetables.'],
 [20,'D',22,'train','North–South railway','Đà Nẵng is a stop on the rail corridor linking northern and southern Vietnam.'],
 [21,'P',7,'cave','Hang Én cave pool','Turquoise pools lie inside the vast cave chambers at Hang Én.'],
 [22,'S',26,'gondola','Fansipan cable car','A cable car climbs from the Sa Pa area toward the summit of Fansipan.'],
 [23,'Q',40,'canopy','Island forest reserve','Much of Phú Quốc lies within a protected biosphere landscape.'],
 [24,'L',8,'lake','Xuân Hương Lake','The lake is a focal point of the city, near the central market.'],
 [25,'M',40,'mangrove','Cần Giờ mangroves','The wider Hồ Chí Minh City area includes coastal mangrove environments.'],
 [26,'B',23,'cruise','Overnight cruise','Cruises depart from ports such as Tuần Châu and Bãi Cháy to visit the bay.'],
 [27,'U',12,'pagoda','Huế pagoda','Historic pagodas are part of the city’s religious landscape alongside imperial monuments.'],
 [28,'A',23,'sampan','Thu Bồn sampan','Small boats come and go from the old ferry quay along the Thu Bồn River.'],
 [29,'T',7,'isles','Hòn Mun seascape','Hòn Mun is one of the islands on routes through Nha Trang Bay.'],
 [30,'L',31,'stall','Flower market','The central market brings fresh flowers and highland produce into the city.'],
 [31,'S',7,'peak','Fansipan summit','At 3,143 metres, Fansipan rises high above the surrounding ridge line.'],
 [32,'U',11,'gate','Imperial citadel','The citadel was a centre of Nguyễn royal authority. The illustration interprets a fortified gateway.'],
 [33,'A',11,'shops','Merchant houses','Old shop houses along the river reflect Hội An’s centuries of maritime trade.'],
 [34,'D',26,'arch','Coastal city bridge','Modern bridges are landmarks of the city. This study depicts a bridge form rather than a particular span.'],
 [35,'P',8,'falls','Thác Gió Falls','A forest trek in the Phong Nha area leads to this waterfall.'],
 [36,'Q',26,'cable','Hòn Thơm crossing','An overwater cable car passes above islets and fishing villages on the way to Hòn Thơm.'],
 [37,'H',31,'street','Old Quarter streets','The city’s Old Quarter brings historic streets, shops and street food into close proximity.'],
 [38,'T',7,'spring','Mineral springs','Hot springs and mud baths are found in the hills north of the city.'],
 [39,'C',12,'temple','Delta Khmer pagoda','The Sóc Trăng area of today’s Cần Thơ is known for Khmer pagodas. This is a stylized roof study.',['Khmer communities of the Mekong Delta']],
 [40,'L',22,'station','Đà Lạt railway station','The historic station is part of the city’s colonial architectural heritage.'],
 [41,'B',7,'karst','Hạ Long towers','Sea water surrounds limestone towers and islands. From a boat, the gaps form channels through the bay.'],
 [42,'S',1,'terraces','Golden rice terraces','In autumn, golden terraces trace the contours of the valley. Each level provides a flatter growing surface.'],
 [43,'A',11,'covered','Japanese Bridge','The covered bridge stands in Hội An’s old town and reflects the port’s Japanese connections.',['Hội An trading port','Japanese merchant heritage']],
 [44,'N',7,'trangan','Tràng An landscape','The UNESCO-listed landscape combines limestone peaks, waterways and a long history of human occupation.'],
 [45,'P',7,'vault','Limestone cavern','The park’s limestone mountains contain extensive cave systems. The illustration shows a stylized cross-section.'],
 [46,'U',11,'tomb','Royal tomb complex','The tombs of Nguyễn emperors form part of the city’s royal heritage. This scene combines landscape and architecture.'],
 [47,'D',7,'marble','Marble Mountains','These mountains are a distinctive part of the coastal landscape around Đà Nẵng.'],
 [48,'C',31,'market','Floating market fleet','Several boats form a market on the water. Waterways serve as both routes and trading places.'],
 [49,'S',31,'highmarket','Bắc Hà Sunday market','Traders from several highland communities gather at Bắc Hà on Sundays. The scene depicts market stalls.',['Bắc Hà trading communities']],
 [50,'A',11,'hall','Phúc Kiến Assembly Hall','This assembly hall is one of the historic sites in Hội An’s trading quarter. The illustration is an architectural interpretation.',['Hội An trading port','Chinese merchant heritage']]
 ]
 return entries.map(([number,key,category,art,name,description,cultures])=>{
  const [place,region,slug,affiliation,context]=places[key]
  const tier=Math.floor((number-1)/10),{count,cols,rows}=Economy.config.tiers[tier]
  return {id:100000+number,collection:'vn',version:1,name,category,art,description,context,place,
   type:'documented regional subject',cultures:cultures||[affiliation],countries:['vietnam'],territories:[],
   locations:[{country:'vietnam',region}],tier,count,cols,rows,
   sources:[slug]}
 })
}
