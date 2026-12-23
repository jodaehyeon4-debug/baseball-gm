cd /root/gm; (node test/w.mjs 1366 768 gm > /tmp/1 2>&1 & node test/w.mjs 390 844 mg > /tmp/2 2>&1 & node test/w.mjs 700 900 gm >/tmp/3 2>&1 & wait); cat /tmp/1 /tmp/2 /tmp/3
