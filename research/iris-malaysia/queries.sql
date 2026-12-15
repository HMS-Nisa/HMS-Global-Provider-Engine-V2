-- Iris queries used for the Malaysia matching run, 2026-12-15 (MYT).
-- Run through the HealthMetrics Iris connector (run_query) under Khairul's grant.
-- Domain: Reference_Modules. Provider/branch tables only: no member, patient,
-- employee, ticket, claim, guarantee-letter or billing table was queried.
-- Iris data is synced daily to the end of the previous day.

-- 0. Sizing (query_id c2dff27b-5200-4810-8ae2-6e93788df35e): 9,312 rows.
SELECT COUNT(*) AS N
FROM GLEM_ENGINE.GLEM_MODULES.PANEL_INFO p
LEFT JOIN GLEM_ENGINE.GLEM_MODULES.PANEL_LOCATIONS_INFO l ON l.PANEL_ID = p.PANEL_ID
WHERE p.PANEL_COUNTRY = 'MY' OR l.COUNTRY_CODE = 'MY';

-- 1. Extract (query_id bada0524-afd0-4712-92a0-7d8fb1a123e6): 9,312 rows,
--    7,682 panels, 9,299 branches. Save the run_query JSON as iris-extract.json.
SELECT p.PANEL_ID, p.PANEL_NAME, p.PANEL_CODE, p.PANEL_TYPE, p.PANEL_COUNTRY, p.PANEL_STATE,
       p.PANEL_CITY, p.IS_ACTIVE AS PANEL_IS_ACTIVE, p.PANEL_LOCATION_COUNT,
       l.PANEL_LOCATION_ID, l.PANEL_LOCATION_NAME, l.STREET, l.CITY, l.STATE, l.POSTCODE,
       l.COUNTRY_CODE, l.IS_ACTIVE AS LOCATION_IS_ACTIVE, l.IS_SHOWN_TO_MEMBERS
FROM GLEM_ENGINE.GLEM_MODULES.PANEL_INFO p
LEFT JOIN GLEM_ENGINE.GLEM_MODULES.PANEL_LOCATIONS_INFO l ON l.PANEL_ID = p.PANEL_ID
WHERE p.PANEL_COUNTRY = 'MY' OR l.COUNTRY_CODE = 'MY'
ORDER BY p.PANEL_ID, l.PANEL_LOCATION_ID;

-- 2. Branch visibility (query_id 31e7832d-18c0-4659-ab03-3eac03a37536): 9,299 rows.
--    Save as iris-visibility.json. (An earlier variant without the change fields,
--    query_id a317c775-f064-4efd-a7a8-f754fd113dbe, was superseded by this one.)
SELECT PANEL_LOCATION_ID, HIDDEN_REASON, IS_VISIBLE_ON_LOCATOR, IS_SHOWN_TO_MEMBERS,
       VISIBILITY_LAST_CHANGED_AT, VISIBILITY_LAST_CHANGED_BY_TYPE
FROM GLEM_ENGINE.GLEM_MODULES.PANEL_LOCATIONS_INFO
WHERE COUNTRY_CODE = 'MY' OR COUNTRY_CODE IS NULL
ORDER BY PANEL_LOCATION_ID;

-- Re-run: python3 -I match_iris_malaysia.py <repo>/research iris-extract.json iris-visibility.json <out_dir>
