// Les consultes del resum també s'executen al banc de proves de SQLite.
export function passportSummaryQuery(period: boolean) {
  return `WITH
    old_country AS MATERIALIZED (SELECT key,value FROM json_each(?)),
    territory_names AS MATERIALIZED (SELECT key,value FROM json_each(?)),
    place_names AS MATERIALIZED (SELECT key,value FROM json_each(?)),
    capital_ids AS MATERIALIZED (SELECT value AS id FROM json_each(?)),
    presence AS (
      SELECT COALESCE(c.value, v.kind||':'||v.id) AS id,
        CASE v.kind WHEN 'country' THEN 'countryVisit' WHEN 'region' THEN 'regionVisit' ELSE 'cityVisit' END AS kind,
        v.first_seen_at AS moment
      FROM visited_places v LEFT JOIN old_country c ON v.kind='country' AND c.key=v.id
      UNION ALL
      SELECT COALESCE(a.value,g.territory_id),'countryVisit',g.first_seen_at FROM geography_visits g
      LEFT JOIN territory_names a ON a.key=g.territory_id WHERE g.territory_id LIKE 'country:%'
    ), awards AS (
      SELECT COALESCE(a.value,w.territory) AS id,
        CASE w.kind WHEN 'country' THEN 'countryAward' WHEN 'zone' THEN 'zoneAward' ELSE 'regionAward' END AS kind,
        w.unlocked_at AS moment FROM unlock_awards w LEFT JOIN territory_names a ON a.key=w.territory
    ), places AS (
      SELECT COALESCE(a.value,v.place) AS id, CASE WHEN c.id IS NULL THEN 'landmark' ELSE 'capital' END AS kind, v.first_at AS moment
      FROM poi_visits v LEFT JOIN place_names a ON a.key=v.place LEFT JOIN capital_ids c ON c.id=v.place
      WHERE c.id IS NOT NULL OR v.category<>'city'
    ), first_dates AS (
      SELECT kind,id,MIN(CASE WHEN moment BETWEEN 0 AND 8640000000000000 AND moment=CAST(moment AS INTEGER) THEN moment END) AS first_at
      FROM (SELECT * FROM presence UNION ALL SELECT * FROM awards UNION ALL SELECT * FROM places) GROUP BY kind,id
    ) SELECT kind,COUNT(*) AS total,CASE WHEN kind IN ('countryAward','regionAward','zoneAward') THEN json_group_array(id) END AS ids
      FROM first_dates ${period ? 'WHERE first_at>=? AND first_at<?' : ''} GROUP BY kind`;
}

export const historicalAreaQuery = "SELECT COALESCE(SUM(area),0) AS area FROM daily_exploration";
