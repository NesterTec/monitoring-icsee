# Gravações: horário + paginação + play

**Date:** 2026-12-14  
**Status:** approved

## Goal

- Fix playback under `PUBLIC_BASE_PATH`
- Filter by calendar date + time-of-day window (e.g. yesterday 14:00–15:00)
- Paginate list (20/page) to avoid heavy DOM

## UX

- Camera required
- Date (single day) + hora de / hora até (`type=time`)
- Keep quick presets; custom mode uses date + times
- Pagination controls under the table

## Backend

- Query `started_at` between `date + time_from` and `date + time_to`
- `page` + `page_size=20`, return total count
