from pathlib import Path
import sys

page = Path(sys.argv[1])
script = Path(__file__).with_name('website-restore.js').read_text()
contents = page.read_text()
assert '</body>' in contents and '</script>' not in script
page.write_text(contents.replace('</body>', '<script>\n'+script+'</script></body>', 1))
