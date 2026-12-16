# Copies builds/pb.txt onto the booted simulator's clipboard whenever it changes (test typing helper).
last=""
while true; do
  m=$(stat -f %m builds/pb.txt 2>/dev/null)
  if [ "$m" != "$last" ]; then xcrun simctl pbcopy booted < builds/pb.txt; last="$m"; fi
  sleep 1
done
