from asteria import expansion as x


def test_priority_without_labels():
    row = {
        "kepid": "11",
        "tce_plnt_num": "1",
        "tce_period": "2.1",
        "tce_depth": "1200",
        "tce_duration": "3",
        "tce_model_snr": "12",
        "tce_impact": "0.43",
        "tce_num_transits": "5",
        "tce_bin_oedp_stat": "-2",
    }
    assert x.assess(row) == x.assess(dict(row, koi_disposition="FALSE POSITIVE"))
    assert x.assess(dict(row, tce_bin_oedp_stat="", tce_impact=""))["points"] == 3
    other = dict(row, tce_plnt_num="2", tce_model_snr="14")
    r = x.rank(
        [row, other, dict(row, kepid="20"), dict(row, kepid="31", tce_period="nan")],
        {"20"},
    )
    assert r["items"] == [x.assess(other)]
    assert r["unusable"] == r["invalid"] == r["matched"] == 1


def test_real_ranking():
    r = x.read(x.ROOT / "expansion.json")
    items = r["items"]
    assert len(items) == len({i["kic"] for i in items}) > 1000
    assert len(items) + r["matched"] + r["unusable"] == r["stars"] <= r["events"]
    assert items == sorted(
        items, key=lambda i: (-i["points"], -i["snr"], int(i["kic"]))
    )


def test_archive_follow():
    root = x.ROOT / "watch"
    report = x.read(root / "follow.json")
    index = x.read(root / "index.json")
    assert report["ids"] == [i["row"]["sha256"] for i in index["records"]]
    assert len(report["cases"]) >= 9
    for case in report["cases"]:
        original = next(i for i in index["records"] if i["row"]["id"] == case["id"])
        assert original["peaks"][0] == case["peak"]
        sectors = case["test"]["sectors"]
        assert str(case["sector"]) not in sectors
        assert len(sectors) == len(case["products"])
        for row in case["products"]:
            assert str(row["info"]["tic"]) == case["tic"]
            assert str(row["info"]["sector"]) in sectors
            x.read_series(row, root)
        if len(sectors) < 2:
            assert case["test"]["rank"] is None


def test_local_browser_can_preconnect():
    import socket
    from http.client import HTTPConnection
    from threading import Thread

    from asteria.__main__ import Handler, LocalServer

    with LocalServer(("127.0.0.1", 0), Handler) as server:
        worker = Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            with socket.create_connection(server.server_address, timeout=3):
                client = HTTPConnection("127.0.0.1", server.server_port, timeout=5)
                client.request(
                    "POST",
                    "/api/targets",
                    body="{}",
                    headers={"Content-Type": "application/json"},
                )
                result = client.getresponse()
                assert result.status == 200
                result.read()
                client.close()
        finally:
            server.shutdown()
            worker.join()


def test_historical_exclusions_are_auditable():
    import pytest

    root = x.ROOT / "watch"
    report = x.read(root / "follow.json")
    available = {r["id"] for case in report["cases"] for r in case["products"]}
    for entry in report["excluded"]:
        row = entry["row"]
        assert row["id"] not in available
        assert row["info"]["url"].startswith(x.BASE)
        with pytest.raises(ValueError, match="Fluxo inválido"):
            x.read_series(row, root)
