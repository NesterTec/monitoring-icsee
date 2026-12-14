from datetime import datetime, timedelta

from nvr.db import SessionLocal
from nvr.models import Camera, RecordingSegment, User
from nvr.security import encrypt_secret


def _seed_segments(auth_client, app_env):
    db = SessionLocal()
    user = db.query(User).first()
    cam = Camera(
        name="Cam Rec",
        host="192.168.1.50",
        host_lan="192.168.1.50",
        username="u",
        password_enc=encrypt_secret("p"),
        enabled=True,
        recording_enabled=True,
        dashboard_visible=True,
    )
    # attach to user's site if any
    from nvr.models import Site

    site = db.query(Site).filter(Site.owner_user_id == user.id).first()
    if site:
        cam.site_id = site.id
    db.add(cam)
    db.commit()
    db.refresh(cam)
    storage = app_env / "recordings" / "cameras" / str(cam.id)
    storage.mkdir(parents=True, exist_ok=True)
    base = datetime.now().replace(hour=14, minute=0, second=0, microsecond=0) - timedelta(days=1)
    for i in range(25):
        started = base + timedelta(minutes=i * 2)
        path = storage / f"{started.strftime('%H%M%S')}.mp4"
        path.write_bytes(b"\x00" * 2048)
        db.add(
            RecordingSegment(
                camera_id=cam.id,
                path=str(path),
                started_at=started,
                ended_at=None,
                size_bytes=2048,
            )
        )
    db.commit()
    cam_id = cam.id
    db.close()
    return cam_id, base.strftime("%Y-%m-%d")


def test_recordings_day_hours_and_pagination(auth_client, app_env):
    cam_id, day = _seed_segments(auth_client, app_env)
    r = auth_client.get(
        f"/recordings?camera_id={cam_id}&day={day}&time_from=14:00&time_to=15:00&page=1"
    )
    assert r.status_code == 200
    assert "Página 1/" in r.text or "página 1/" in r.text.lower()
    assert day in r.text
    assert "page=2" in r.text

    r2 = auth_client.get(
        f"/recordings?camera_id={cam_id}&day={day}&time_from=14:00&time_to=15:00&page=2"
    )
    assert r2.status_code == 200
    assert "Página 2/" in r2.text or "página 2/" in r2.text.lower()
