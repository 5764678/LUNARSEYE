#!/bin/bash
# sequential batches so the shared box is not loaded by my own runs twice
cd /tmp/claude-0/s/394161030896/scratchpad/lens/motion
U=https://lunarseye.onrender.com
node measure.mjs $U --only idle,load,dpr,offscreen,reduced --repeat 3 --throttle 0 --trace --json run-A1.json > log-A1.txt 2>&1
node measure.mjs $U --only drag,wheel,scrub,play --repeat 3 --throttle 4 --trace --json run-A2.json > log-A2.txt 2>&1
node measure.mjs $U --only site,relief,routes,panels,hover --repeat 2 --throttle 0 --json run-A3.json > log-A3.txt 2>&1
node measure.mjs $U --nodraw --only idle,drag,scrub,play --pages /,/terrain --repeat 2 --throttle 4 --json run-B.json > log-B.txt 2>&1
echo ALL_DONE > batches.done
