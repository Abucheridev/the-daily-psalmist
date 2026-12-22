CREATE TABLE IF NOT EXISTS ad_campaigns (
  id TEXT PRIMARY KEY,
  advertiser_name TEXT NOT NULL,
  contact_email TEXT NOT NULL,
  headline TEXT NOT NULL,
  description TEXT,
  image_url TEXT NOT NULL,
  destination_url TEXT NOT NULL,
  placement TEXT NOT NULL CHECK(placement IN ('home_top','home_inline','story_inline')),
  starts_at TEXT NOT NULL,
  ends_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','pending','approved','paused','rejected')),
  created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_ad_campaigns_delivery ON ad_campaigns(status, placement, starts_at, ends_at);
CREATE TABLE IF NOT EXISTS ad_daily_stats (
  campaign_id TEXT NOT NULL REFERENCES ad_campaigns(id) ON DELETE CASCADE,
  stat_date TEXT NOT NULL,
  impressions INTEGER NOT NULL DEFAULT 0,
  clicks INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(campaign_id, stat_date)
);
CREATE TABLE IF NOT EXISTS ad_event_dedup (
  campaign_id TEXT NOT NULL REFERENCES ad_campaigns(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK(event_type IN ('impression','click')),
  visitor_hash TEXT NOT NULL,
  stat_date TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(campaign_id, event_type, visitor_hash, stat_date)
);
