"""Localize the existing Android fallback without touching links or storage."""
import json
from pathlib import Path
import sys

root = Path(__file__).resolve().parents[1]
strings = json.loads((root / "rankings" / "locale-recovery.json").read_text())
names = {
    "en":"English","vi":"Tiếng Việt","es":"Español","zh":"简体中文",
    "hi":"हिन्दी","ar":"العربية","fr":"Français","pt":"Português",
    "bn":"বাংলা","ru":"Русский","ja":"日本語","id":"Bahasa Indonesia",
}
extra = json.loads((root / "rankings" / "locale-extra.json").read_text())
names.update({key: value["name"] for key,value in extra.items()})
keys = [
    "Open Stormborn Worlds",
    "The browser did not open the installed app. No game progress was changed. If you return to your save, it will still be there.",
    "Return to your original game save",
]
labels = {
    "en":"Interface language","vi":"Ngôn ngữ giao diện","es":"Idioma de la interfaz",
    "zh":"界面语言","hi":"इंटरफ़ेस की भाषा","ar":"لغة الواجهة","fr":"Langue de l’interface",
    "pt":"Idioma da interface","bn":"ইন্টারফেসের ভাষা","ru":"Язык интерфейса",
    "ja":"表示言語","id":"Bahasa antarmuka",
}
labels.update({key: row["strings"]["Interface language"] for key,row in extra.items()})
rows = {key:[names[key],labels[key]] + [strings.get(key,{}).get(k,k) for k in keys] for key in names}
payload = json.dumps(rows, ensure_ascii=True).replace("<","\\u003c")
script = r"""
;(()=>{
 const rows=REPLACE_ROWS
 const resolve=value=>{const code=(value||'').toLowerCase().split('-')[0];return ({tl:'fil',iw:'he'})[code]||code}
 let selected=resolve(navigator.language)
 try{selected=resolve(localStorage.getItem('stormborn.interface.language'))||selected}catch{}
 if(!Object.hasOwn(rows,selected))selected='en'
 const picker=document.createElement('select')
 picker.id='swLanguage'
 const wrap=document.createElement('label')
 const label=document.createElement('span')
 wrap.append(label,' ',picker)
 document.querySelector('main').prepend(wrap)
 const rtl=code=>['ar','fa','he'].includes(code)
 for(const [code,[name]] of Object.entries(rows)){
  const opt = new Option(name,code);opt.lang=code;opt.dir=rtl(code)?'rtl':'ltr';picker.append(opt)
 }
 const render=()=>{
  const [,interfaceLanguage,title,help,back]=rows[selected]
  picker.value=selected
  label.textContent=interfaceLanguage
  document.documentElement.lang=selected
  document.documentElement.dir=rtl(selected)?'rtl':'ltr'
  document.title=title
  document.querySelector('h1').textContent=title
  document.querySelector('main p').textContent=help
  document.querySelector('main a').textContent=back
 }
 picker.onchange=()=>{selected=picker.value;try{localStorage.setItem('stormborn.interface.language',selected)}catch{};render()}
 render()
})()
""".replace("REPLACE_ROWS",payload)
src=(root/"android-links"/"app-link.html").read_text()
assert src.count("</body>")==1 and "</script>" not in script
Path(sys.argv[1]).write_text(src.replace("</body>","<script>"+script+"</script></body>"))

