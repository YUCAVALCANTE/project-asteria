import numpy as np
import pytest
from astropy.io import fits

from asteria import data


def test_fits(tmp_path):
    h = fits.PrimaryHDU()
    h.header.update(KEPLERID=42, OBSMODE="long cadence", QUARTER=2)
    cols = [
        fits.Column(name=k, format="D", array=v)
        for k, v in {
            "TIME": [1, 2, 2, 3, 5, np.nan],
            "PDCSAP_FLUX": np.ones(6),
            "PDCSAP_FLUX_ERR": np.ones(6),
            "SAP_FLUX": np.ones(6),
            "SAP_QUALITY": [0, 0, 0, 1, 0, 0],
        }.items()
    ]
    table = fits.BinTableHDU.from_columns(cols)
    table.header.update(
        BJDREFI=2454833, BJDREFF=0.0, TIMESYS="TDB", TIMEDEL=1, TIMEUNIT="d"
    )
    path = tmp_path / "test.fits"
    fits.HDUList([h, table]).writeto(path, checksum=True)
    meta, curve = data.read_fits(path, 42)
    assert meta["usable"] == 3 and meta["gaps"] == 1
    assert curve["time"][curve["mask"]].tolist() == [1, 2, 5]
    with pytest.raises(ValueError):
        data.read_fits(path, 43)
    broken = bytearray(path.read_bytes())
    broken[-1] ^= 1
    path.write_bytes(broken)
    with pytest.raises(ValueError, match="Checksum"):
        data.read_fits(path, 42)


def test_catalog_schema(monkeypatch):
    monkeypatch.setattr(data, "tap", lambda q: [{"column_name": "pl_name"}])
    with pytest.raises(ValueError, match="hostname"):
        data.catalog()
