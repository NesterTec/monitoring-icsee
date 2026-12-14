from nvr.db import SessionLocal
from nvr.models import Camera, Site, User
from nvr.security import encrypt_secret


def test_rename_does_not_remap_host_to_vpn(auth_client, app_env):
    db = SessionLocal()
    user = db.query(User).first()
    site = db.query(Site).filter(Site.owner_user_id == user.id).first()
    assert site is not None
    # Ensure site has distinct LAN/VPN blocks like production.
    site.lan_cidr = "192.168.1.0/24"
    site.vpn_cidr = "10.20.1.0/24"
    cam = Camera(
        site_id=site.id,
        name="Old Name",
        host="192.168.1.4",
        host_lan="192.168.1.4",
        username="u",
        password_enc=encrypt_secret("p"),
        enabled=True,
        recording_enabled=True,
        dashboard_visible=True,
    )
    db.add(cam)
    db.commit()
    db.refresh(cam)
    cam_id = cam.id
    db.close()

    r = auth_client.post(
        f"/cameras/{cam_id}",
        data={
            "name": "New Name",
            "host_lan": "192.168.1.4",
            "username": "u",
            "password": "",
            "rtsp_port": "554",
            "channel": "1",
            "stream_sub": "1",
            "stream_main": "0",
            "enabled": "on",
            "recording_enabled": "on",
            "dashboard_visible": "on",
        },
        follow_redirects=False,
    )
    assert r.status_code in (302, 303)

    db = SessionLocal()
    cam = db.get(Camera, cam_id)
    assert cam.name == "New Name"
    assert cam.host == "192.168.1.4"
    assert cam.host_lan == "192.168.1.4"
    db.close()
