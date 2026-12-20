"""Regression tests for safe local review and quarterly comparison."""
import argparse
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).resolve().parent))
import process_edition as pipeline
from edition_diff import benchmark, compare, digest
from edition_ocr import candidates, prepare, read, save


class EditionTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.old = self.root / "old/SC001/001.png"
        self.new = self.root / "new/SC001/001.png"
        self.old.parent.mkdir(parents=True)
        self.new.parent.mkdir(parents=True)
        self.im = Image.new("RGB", (500, 400), "white")
        draw = ImageDraw.Draw(self.im)
        draw.rectangle((3, 3, 496, 396), outline="black")
        for y in [14, 26, 45]:
            draw.line((3, y, 496, y), fill="black")
        self.im.save(self.old)
        self.im.save(self.new, compress_level=0)
        self.item = {"pdfPage": 1, "image": "table.png", "status": "candidate",
                     "header": {"lOR": "SC001", "sequence": "001"},
                     "references": [], "sha256": digest(self.new)}
        self.fields = dict.fromkeys(pipeline.STRINGS, "verified")
        self.fields.update(self.item["header"], lastUpdated="23/01/19")
        self.fields.update({k: [] for k in pipeline.LISTS})
        self.decision = {"action": "map", "checks": dict.fromkeys(pipeline.CHECKS, True),
                         "fields": self.fields, "source": self.item["sha256"]}

    def test_reencoded_pixels_and_small_changes(self):
        self.assertEqual(compare(self.old, self.new)["match"], "pixels")
        self.im.putpixel((23, 20), (254, 255, 255))
        self.im.save(self.new)
        self.assertEqual(compare(self.old, self.new)["change"], "header_only")
        self.im.putpixel((25, 42), (0, 0, 0))
        self.im.save(self.new)
        out = self.root / "diff"
        self.assertEqual(compare(self.old, self.new, out)["change"], "minor")
        self.assertTrue((out / "detail-0.png").exists())
        self.assertTrue((out / "changes.png").exists())

    def test_registration_never_allows_reuse(self):
        self.im.resize((550, 440)).save(self.new)
        self.assertNotEqual(compare(self.old, self.new)["change"], "identical")

    def test_inventory_additions_and_removals(self):
        self.new.rename(self.new.with_name("002.png"))
        result = benchmark(self.root / "old", self.root / "new", self.root / "test.json", 1)
        self.assertEqual(result["changes"], {"removed": 1, "new": 1})

    def test_connection_candidate_needs_review(self):
        self.item["references"] = list(candidates("To Kilmarnock $C031 seq 001", "SC001", "001"))
        self.assertIn("$C031", self.item["references"][0]["ocrContext"])
        with self.assertRaisesRegex(ValueError, "SC031/001"):
            pipeline.check_record(self.fields, self.decision, self.item)
        self.fields["connections"] = ["To Kilmarnock — SC031, sequence 001"]
        self.assertEqual(pipeline.check_record(self.fields, self.decision, self.item), "SC001/001")
        self.decision["checks"]["connectionsRechecked"] = False
        with self.assertRaisesRegex(ValueError, "visual"):
            pipeline.check_record(self.fields, self.decision, self.item)

    def test_invalid_fields(self):
        for field, value in (("sequence", "1"), ("lOR", "../SC001"), ("transcription", ""),
                             ("lastUpdated", "2026"), ("speeds", "20 mph"), ("elr", "")):
            with self.subTest(field=field), self.assertRaises(ValueError):
                pipeline.check_record({**self.fields, field: value}, self.decision, self.item)

    def test_cache_and_source_binding(self):
        folder = self.root / "1"
        folder.mkdir()
        self.new.rename(folder / "table.png")
        save(folder / "source.json", self.item)
        save(folder / "words.json", {})
        with patch("edition_ocr.render") as render:
            self.assertEqual(prepare(folder, None, None, 1, 80), self.item)
            render.assert_not_called()
        save(folder / "review.json", self.decision)
        with self.assertRaisesRegex(ValueError, "does not match"):
            pipeline.review_page({**self.item, "sha256": "changed"}, folder, None, "scotland")
        self.assertEqual(read(folder / "review.json"), self.decision)

    def test_exact_match_is_only_a_proposal(self):
        folder = self.root / "1"
        folder.mkdir()
        self.new.rename(folder / "table.png")
        self.fields["connections"] = ["To Kilmarnock — SC031, sequence 001"]
        pipeline.write_record(self.root, "scotland", "2026-09", 2, self.fields, self.old)
        row, fields = pipeline.review_page(self.item, folder, self.root, "scotland")
        self.assertEqual(row["action"], "pending")
        self.assertEqual(row["change"], "identical")
        self.assertEqual(fields["transcription"], "verified")
        self.assertEqual(fields["connections"], [])
        self.assertEqual(read(folder / "prior-connections.json"), self.fields["connections"])

    def test_generated_batch_runs_real_validator_and_crop_audit(self):
        # A synthetic PDF with long rules exercises the same render/crop path.
        folder = self.root / "1"
        folder.mkdir()
        pdf = self.root / "sample.pdf"
        self.im.save(pdf, "PDF", resolution=220)
        with patch("edition_ocr.extract", return_value={"suggestedLOR": "SC001",
                                                       "suggestedSequence": "001"}):
            source = prepare(folder, pdf, pipeline.executable(), 1, 0)
        args = argparse.Namespace(region="scotland", edition="2026-12", pdf=pdf)
        rows = {1: {"action": "map", "route": "SC001/001"}, 2: {"action": "skip", "reason": "blank"}}
        path = pipeline.generate(self.root, args, "1-2", [1, 2], rows, {1: self.fields})
        project = self.root / path
        self.assertEqual(digest(project / "src/assets/scotland/SC001/001.png"), source["sha256"])
        self.assertIn("1 indexed, 1 skipped", (project / "validation.log").read_text())
        self.assertEqual(read(project / "exclusions.json"), {"2": "blank"})


if __name__ == "__main__":
    unittest.main()
