import json
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from refresh import TERMS, OUTPUT, normalize, retrieve, save


class CollectionTests(unittest.TestCase):
    def fixture(self, ident):
        award = {"awardYear":"2001","category":{"en":"Field"},"portion":"1",
                 "prizeStatus":"received","motivation":{"en":"for <i>X &amp; Y</i>"},
                 "links":[{"href":f"https://www.nobelprize.org/prizes/field/2001/{ident}/facts/"}]}
        return {"id":ident,"orgName":{"en":"Society"},"nobelPrizes":[award]}

    def test_requires_complete_source_and_checks_terms(self):
        def page(offset):
            return dict(meta=dict(offset=offset,count=2,license=TERMS+"#licence",terms=TERMS),
                        laureates=[self.fixture(str(offset))])
        records=normalize(retrieve(page))
        self.assertEqual(len(records),2)
        self.assertTrue(records[0]["organization"])
        self.assertEqual(records[0]["motivation"],"for X & Y")
        with self.assertRaises(ValueError):retrieve(lambda offset:page(0))
        with self.assertRaises(ValueError):retrieve(lambda offset:{**page(offset),"laureates":[]})
        with self.assertRaises(ValueError):retrieve(lambda offset:{"meta":{"terms":"changed"}})

    def test_rejects_link_injection_and_duplicate_awards(self):
        record=self.fixture("8")
        with self.assertRaises(ValueError): normalize([record,record])
        record["nobelPrizes"][0]["links"][0]["href"]="https://other.org/facts/"
        with self.assertRaises(ValueError): normalize([record])

    def test_snapshot_and_shrink_protection(self):
        rows=json.loads((OUTPUT/"awards.json").read_text())
        status=json.loads((OUTPUT/"status.json").read_text())
        self.assertEqual(len(rows),status["records"])
        self.assertEqual(len({r["id"] for r in rows}),status["count"])
        self.assertEqual(rows[0]["year"],status["last"])
        with tempfile.TemporaryDirectory() as temp:
            path=Path(temp)
            save(rows,path)
            old=(path/"awards.json").read_bytes()
            with self.assertRaises(ValueError): save(rows[1:],path)
            self.assertEqual((path/"awards.json").read_bytes(),old)
