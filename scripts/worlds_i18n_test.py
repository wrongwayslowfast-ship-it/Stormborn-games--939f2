import copy
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from worlds_i18n import DIR, LANGUAGES, load_master, warn_new_candidates

class TranslationInventoryTest(unittest.TestCase):
    def write(self,dest,name,value):
        (dest/name).write_text(json.dumps(value),encoding='utf-8')

    def test_real_catalog(self):
        merged,groups=load_master()
        self.assertEqual(set(merged),LANGUAGES)
        self.assertEqual(list(merged),sorted(LANGUAGES))
        self.assertIn('locale-master-dynamic.json',groups)
        self.assertIn('locale-master-save.json',groups)

    def test_omission_broken_placeholder_and_locale(self):
        name='locale-master-fixture.json'
        key='Balance: {coins}'
        complete={code:{key:'Translated {coins}'} for code in LANGUAGES}
        with TemporaryDirectory() as work:
            dest=Path(work)
            self.write(dest,'translation-inventory.json',{name:[key]})
            self.write(dest,name,complete)
            load_master(dest)
            missing_all={code:{'Other': 'Translation'} for code in LANGUAGES}
            self.write(dest,name,missing_all)
            with self.assertRaisesRegex(ValueError,'missing .*Balance'):
                load_master(dest)
            broken=copy.deepcopy(complete)
            broken['he'][key]='Translation with no amount'
            self.write(dest,name,broken)
            with self.assertRaisesRegex(ValueError,'placeholder mismatch'):
                load_master(dest)
            no_ar=dict(complete)
            del no_ar['ar']
            self.write(dest,name,no_ar)
            with self.assertRaisesRegex(ValueError,'missing locale'):
                load_master(dest)

    def test_new_candidates_flag_source_and_path(self):
        with TemporaryDirectory() as work:
            dest=Path(work)
            self.write(dest,'source.json',['Known gap'])
            new={'source':'New button','locations':['rankings/panel.html'],'not_in_json_packs':['fa','vi']}
            covered={'source':'Covered button','locations':['index.html'],'not_in_json_packs':[]}
            known={'source':'Known gap','locations':['index.html'],'not_in_json_packs':['ko']}
            found=warn_new_candidates({'candidates':[new,covered,known]},dest/'source.json')
            self.assertEqual(found,[new])

if __name__ == '__main__':
    unittest.main()

