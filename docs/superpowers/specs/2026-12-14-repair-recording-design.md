# Reparar gravação (UI)

**Date:** 2026-12-14  
**Status:** approved

## Goal

Superadmin can repair stuck recording from the web UI without SSH: clean broken `.ts` leftovers and restart ffmpeg recorders.

## UX

- Page: **Configurações**
- Control: button **Reparar gravação** (superadmin only) with confirm dialog
- Result flash: files removed + cameras recording again

## Backend

`POST /settings/repair-recording` (auth: superadmin)

1. Under storage `cameras/**`, delete stable `.ts` that fail remux / are tiny (&lt; 256 KiB) or unplayable after remux attempt
2. `recorder_manager.stop_all()` then `start_background()` + `reconcile(db)`
3. Redirect to settings with success summary

## Out of scope

- Deleting `.mp4`
- Changing quota / paths
- Per-camera repair (covered by existing retry-reachability)
