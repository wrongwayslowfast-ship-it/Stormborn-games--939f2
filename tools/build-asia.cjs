'use strict';
const fs=require('node:fs'),path=require('node:path');
const addAsia=require('./add-asia.cjs');
const game=require('../maps/asia.json');
const source=path.join(__dirname,'..','index.html');
const out=process.argv[2]||source;
const html=addAsia(fs.readFileSync(source,'utf8'),game);
fs.writeFileSync(out,html);
console.log('Stormborn Worlds 1.0.13: '+Object.keys(game.names).length+' Asia pieces integrated');
