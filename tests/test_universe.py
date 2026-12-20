import json
from pathlib import Path

from asteria.universe import build


def test_observed_map():
    atlas = json.loads(Path("web/public/universe.json").read_text(encoding="utf8"))
    systems = atlas["systems"]
    assert len({s["id"] for s in systems}) == len(systems) > 100
    for s in systems:
        assert s["id"].isdecimal()
        assert 0 <= s["ra"] < 360 and -90 <= s["dec"] <= 90
        assert (
            s["plx"] >= 10 and 0 < s["error"] <= s["plx"] / 10 and 0 < s["ruwe"] <= 1.4
        )
        assert s["planets"]
        for p in s["planets"]:
            assert p["period"] > 0 and p["axis"] > 0
            assert p["radius"] is None or p["radius"] > 0
            assert p["e"] is None or 0 <= p["e"] < 1
            if p["derived"]:
                assert p["mass"] > 0


def test_crossmatch_and_limits():
    star = {
        "source_id": "2635476908753563008",
        "ra": "346.62652",
        "dec": "-5.04353",
        "ref_epoch": "2016",
        "parallax": "80.21",
        "parallax_error": "0.0716",
        "ruwe": "1.05",
    }
    p = {
        "hostname": "TRAPPIST-1",
        "gaia_dr3_id": "Gaia DR3 " + star["source_id"],
        "pl_name": "TRAPPIST-1 e",
        "pl_orbper": "6.101013",
        "pl_orbsmax": "",
        "pl_rade": "0.92",
        "st_mass": "0.0898",
        "pl_orbeccen": "",
    }
    p.update({key + "lim": "0" for key in ["pl_orbper", "pl_rade", "st_mass"]})

    def systems(rows, s):
        return build(rows, [s], "test")["systems"]

    result = systems([{**p, "pl_radelim": "1"}], star)[0]["planets"][0]
    assert result["radius"] is None and result["e"] is None
    assert result["derived"] and abs(result["axis"] - 0.02925) < 0.0001
    assert not systems([p, {**p, "hostname": "other"}], star)
    assert not systems([{**p, "pl_orbperlim": "-1"}], star)
    for key, value in [
        ("ruwe", "2"),
        ("parallax", ""),
        ("parallax_error", "10"),
        ("parallax", "-1"),
    ]:
        assert not systems([p], {**star, key: value})
