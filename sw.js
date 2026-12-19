// The game is a single HTML document. Never cache leaderboard requests.
const version='stormborn-worlds-1.2.3'
const game=new URL('index.html',self.registration.scope).href
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(version)
 await cache.add(new Request(game,{cache:'reload'}))
 await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('stormborn-worlds-')&&key!==version)await caches.delete(key)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url)
 if(event.request.mode==='navigate'&&[self.registration.scope,game].includes(url.origin+url.pathname)){
  event.respondWith(caches.open(version).then(async c=>(await c.match(game))||fetch(event.request)))
 }
})
