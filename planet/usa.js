// First US heritage series: one documented subject per state. Artwork is interpretive, not a geographic replica.
// The source directory covers public National Park Service sites, not exclusive cultural ownership.
const USHeritagePack=(names)=>{
 const entries=[
 [
  "Alabama",
  "Little River Canyon",
  7,
  "falls"
 ],
 [
  "Alaska",
  "Denali",
  7,
  "peak"
 ],
 [
  "Arizona",
  "Grand Canyon",
  7,
  "terraces"
 ],
 [
  "Arkansas",
  "Hot Springs",
  7,
  "spring"
 ],
 [
  "California",
  "Joshua Tree",
  6,
  "canopy"
 ],
 [
  "Colorado",
  "Rocky Mountain",
  7,
  "peak"
 ],
 [
  "Connecticut",
  "Weir Farm",
  1,
  "flower"
 ],
 [
  "Delaware",
  "First State",
  11,
  "hall"
 ],
 [
  "Florida",
  "Everglades",
  40,
  "mangrove"
 ],
 [
  "Georgia",
  "Jimmy Carter historic farm",
  1,
  "rice"
 ],
 [
  "Hawaii",
  "Hawaiʻi Volcanoes",
  7,
  "peak"
 ],
 [
  "Idaho",
  "Hagerman Fossil Beds",
  38,
  "terraces"
 ],
 [
  "Illinois",
  "Pullman",
  22,
  "train"
 ],
 [
  "Indiana",
  "Indiana Dunes",
  7,
  "beach"
 ],
 [
  "Iowa",
  "Effigy Mounds",
  39,
  "terraces"
 ],
 [
  "Kansas",
  "Tallgrass Prairie",
  40,
  "rice"
 ],
 [
  "Kentucky",
  "Mammoth Cave",
  7,
  "cave"
 ],
 [
  "Louisiana",
  "Jean Lafitte wetlands",
  40,
  "mangrove"
 ],
 [
  "Maine",
  "Acadia coast",
  7,
  "isles"
 ],
 [
  "Maryland",
  "Fort McHenry",
  13,
  "gate"
 ],
 [
  "Massachusetts",
  "Lowell textile mills",
  28,
  "station"
 ],
 [
  "Michigan",
  "Isle Royale",
  7,
  "isles"
 ],
 [
  "Minnesota",
  "Voyageurs waterways",
  8,
  "kayak"
 ],
 [
  "Mississippi",
  "Natchez Trace",
  21,
  "road"
 ],
 [
  "Missouri",
  "Gateway Arch",
  13,
  "arch"
 ],
 [
  "Montana",
  "Grant-Kohrs Ranch",
  1,
  "road"
 ],
 [
  "Nebraska",
  "Scotts Bluff",
  7,
  "peak"
 ],
 [
  "Nevada",
  "Great Basin",
  7,
  "pine"
 ],
 [
  "New Hampshire",
  "Saint-Gaudens historic site",
  19,
  "hall"
 ],
 [
  "New Jersey",
  "Thomas Edison laboratory",
  32,
  "station"
 ],
 [
  "New Mexico",
  "Carlsbad Caverns",
  7,
  "vault"
 ],
 [
  "New York",
  "Statue of Liberty",
  13,
  "gate"
 ],
 [
  "North Carolina",
  "Cape Hatteras",
  7,
  "beach"
 ],
 [
  "North Dakota",
  "Knife River Indian Villages",
  39,
  "canopy"
 ],
 [
  "Ohio",
  "Cuyahoga Valley railway",
  22,
  "train"
 ],
 [
  "Oklahoma",
  "Chickasaw springs",
  8,
  "spring"
 ],
 [
  "Oregon",
  "Crater Lake",
  8,
  "lake"
 ],
 [
  "Pennsylvania",
  "Steamtown railway",
  22,
  "train"
 ],
 [
  "Rhode Island",
  "Blackstone River Valley",
  28,
  "river"
 ],
 [
  "South Carolina",
  "Congaree forest",
  40,
  "canopy"
 ],
 [
  "South Dakota",
  "Badlands",
  7,
  "terraces"
 ],
 [
  "Tennessee",
  "Great Smoky Mountains",
  7,
  "pine"
 ],
 [
  "Texas",
  "Padre Island",
  7,
  "beach"
 ],
 [
  "Utah",
  "Arches",
  7,
  "arch"
 ],
 [
  "Vermont",
  "Marsh-Billings-Rockefeller",
  40,
  "pine"
 ],
 [
  "Virginia",
  "Shenandoah",
  7,
  "peak"
 ],
 [
  "Washington",
  "Mount Rainier",
  7,
  "peak"
 ],
 [
  "West Virginia",
  "New River Gorge",
  8,
  "arch"
 ],
 [
  "Wisconsin",
  "Apostle Islands",
  8,
  "isles"
 ],
 [
  "Wyoming",
  "Grand Teton",
  7,
  "peak"
 ]
]
 const normalize=s=>s.normalize('NFKD').toLowerCase().replace(/[^a-z]/g,'')
 return entries.map(([state,name,category,art],i)=>{
  const region=Object.keys(names).find(k=>normalize(names[k])===normalize(state))
  if(!region)throw Error('Missing US map region: '+state)
  const tier=Math.floor(i/10),{count,cols,rows}=Economy.config.tiers[tier]
  return {id:110001+i,collection:'usa',version:1,name,category,art,caption:state,
   description:'A collectible interpretation of '+name+' in '+state+'.',
   context:'Explore the public heritage and landscapes of this state through the National Park Service directory.',
   place:state,type:'interpretive heritage postcard',cultures:[state+' regional heritage'],
   countries:['usa'],territories:[],locations:[{country:'usa',region}],tier,count,cols,rows,
   sources:['https://www.nps.gov/aboutus/national-park-system.htm']}
 })
}
