from nvr.recorder import RecorderManager


def test_cleanup_broken_ts_removes_old_tiny_files(tmp_path, monkeypatch):
    root = tmp_path / "cameras" / "1" / "2026-12-14"
    root.mkdir(parents=True)
    tiny = root / "old.ts"
    tiny.write_bytes(b"x" * 1024)
    growing = root / "fresh.ts"
    growing.write_bytes(b"y" * 1024)

    # Make tiny look old; keep fresh recent.
    import os
    import time

    old = time.time() - 120
    os.utime(tiny, (old, old))

    mgr = RecorderManager()
    removed = mgr.cleanup_broken_ts(tmp_path, min_age_sec=60)
    assert str(tiny) in removed
    assert not tiny.exists()
    assert growing.exists()


def test_repair_recording_endpoint(auth_client, tmp_path, monkeypatch):
    from nvr.recorder import recorder_manager

    calls = {"repair": 0}

    def fake_repair(db):
        calls["repair"] += 1
        return {"removed_ts": 2, "removed_paths": ["a.ts", "b.ts"], "recording_cameras": [2, 3]}

    monkeypatch.setattr(recorder_manager, "repair", fake_repair)
    r = auth_client.post("/settings/repair-recording")
    assert r.status_code == 200
    assert calls["repair"] == 1
    assert "Gravação reparada" in r.text
    assert "2 arquivo" in r.text
