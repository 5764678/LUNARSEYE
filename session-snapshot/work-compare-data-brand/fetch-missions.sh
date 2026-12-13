#!/usr/bin/env bash
# Read-only GETs of the public compare endpoint, with the mission answers the app's own hint text describes.
cd /tmp/claude-0/s/394161030896/scratchpad/work-compare-data-brand/missions
B0="91d5b1cd-a013-5587-a197-97254c02e844,077362d8-ff32-5440-b9e4-8358e4f411f0,6f10133c-c805-5f9a-bca5-2bbd2058efff,8279e5c1-1c03-5ceb-8060-a3efc927b961,76b88395-c17e-53c0-9818-232cd70323cf,abc2742f-cbc2-5b14-8f2b-0549264d8bcd,9f6da8b3-e159-517b-bb12-f48174ed38c0,ded68ad0-77bd-5ed1-9fba-6d3a23431600,ed5d90f6-affb-50f8-ac3f-c8740de58b55"
B1="7405c621-90ea-5ddd-8c15-98ad450f25b3,db61e9f4-1fd1-51b6-b30d-79c9723e2e57,9cb5547f-3f63-5e31-b60f-9af861e6d8e0,7bfe01c1-0a5e-59d4-a02f-3afdf2118749,66d3179d-597e-5a6f-b360-c3034b187bbc,fbd3906c-aa8e-5ee6-a620-02615ee0e522,c3682325-6e45-5eab-a9d0-6ca30923a971,62d5f09c-5c81-5064-bdcd-e167a797b9d9,6e647e14-21d8-5b70-b58e-758d0b9ac053"
B2="28dabc7b-af56-527f-8f19-7c1b34015b8b,df2f9490-0a24-5d84-b771-93900250d14a,e45a5a21-1ba1-5e78-b73e-186ad8c8606f,fc949a07-f6cb-5927-aaba-83d47d875b36,d905836f-c62b-57bb-9ce5-02eb7c52ace3,e53ea40a-09a7-52c7-95fd-29f25eb3d3e9,e356d54e-a8bc-59bd-85a0-54e120eb60f8,4613d677-d2c0-542b-90a8-db13a8b71cb0,daf7a9e5-48e6-5f7e-83f5-863768ae7e6a"
WIN="start_utc=2027-01-01T00%3A00%3A00Z&end_utc=2028-01-01T00%3A00%3A00Z&step_s=3600"
BASE="https://lunarseye.onrender.com/api/v1/compare"
declare -A M
M[solar_direct]="&power=high&comms=high&landing=low"
M[nuclear_relay_rover]="&power=none&comms=none&landing=high"
M[solar_storage_relay]="&power=medium&comms=none&landing=high"
i=0
for name in solar_direct nuclear_relay_rover solar_storage_relay; do
  b=0
  for B in "$B0" "$B1" "$B2"; do
    curl -s -m 300 --compressed -o "${name}-${b}.json" -w "${name} batch ${b}: %{http_code} %{size_download}B %{time_total}s\n" "${BASE}?site_ids=${B}&${WIN}${M[$name]}"
    b=$((b+1))
  done
done
echo MISSIONS-DONE
