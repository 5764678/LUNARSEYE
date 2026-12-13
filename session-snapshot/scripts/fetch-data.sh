#!/usr/bin/env bash
cd /tmp/claude-0/s/394161030896/scratchpad/data
get() { out="$1"; url="$2"; code=$(curl -s -m 300 --compressed -o "$out" -w "%{http_code} %{size_download}B %{time_total}s" "$url"); echo "$code $out"; }
get health.json "https://lunarseye.onrender.com/api/health"
get datasets.json "https://lunarseye.onrender.com/api/v1/datasets"
get sun-year.json "https://lunarseye.onrender.com/api/v1/ephemeris/sun?start_utc=2027-01-01T00%3A00%3A00Z&end_utc=2028-01-01T00%3A00%3A00Z&step_s=3600"
get sun-90d.json "https://lunarseye.onrender.com/api/v1/ephemeris/sun?start_utc=2027-01-01T00%3A00%3A00Z&end_utc=2027-04-01T00%3A00%3A00Z&step_s=3600"
get sun-30d.json "https://lunarseye.onrender.com/api/v1/ephemeris/sun?start_utc=2027-01-01T00%3A00%3A00Z&end_utc=2027-01-31T00%3A00%3A00Z&step_s=3600"
get scene-384.json "https://lunarseye.onrender.com/api/v1/terrain/scene?grid_size=384"
for pair in "shackleton:6f10133c-c805-5f9a-bca5-2bbd2058efff" "malapert:077362d8-ff32-5440-b9e4-8358e4f411f0" "connecting-ridge:91d5b1cd-a013-5587-a197-97254c02e844"; do
  name="${pair%%:*}"; id="${pair##*:}"
  get "timeline-$name-year.json" "https://lunarseye.onrender.com/api/v1/sites/$id/timeline?start_utc=2027-01-01T00%3A00%3A00Z&end_utc=2028-01-01T00%3A00%3A00Z&step_s=3600"
  get "timeline-$name-90d.json" "https://lunarseye.onrender.com/api/v1/sites/$id/timeline?start_utc=2027-01-01T00%3A00%3A00Z&end_utc=2027-04-01T00%3A00%3A00Z&step_s=3600"
  get "timeline-$name-30d.json" "https://lunarseye.onrender.com/api/v1/sites/$id/timeline?start_utc=2027-01-01T00%3A00%3A00Z&end_utc=2027-01-31T00%3A00%3A00Z&step_s=3600"
  get "terrain-$name.json" "https://lunarseye.onrender.com/api/v1/sites/$id/terrain?footprint_radius_m=50"
done
get compare-demo-trio.json "https://lunarseye.onrender.com/api/v1/compare?site_ids=91d5b1cd-a013-5587-a197-97254c02e844,077362d8-ff32-5440-b9e4-8358e4f411f0,6f10133c-c805-5f9a-bca5-2bbd2058efff&start_utc=2027-01-01T00%3A00%3A00Z&end_utc=2028-01-01T00%3A00%3A00Z&step_s=3600"
echo FETCH-DONE
