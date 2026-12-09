#!/bin/bash
# netra.sh : start / stop the NETRA backend and frontend (systemd user services).
#
#   ./netra.sh start      (default)
#   ./netra.sh stop
#   ./netra.sh restart
#   ./netra.sh status
#
# The AI program (people counting) is separate: systemctl --user start|stop netra-ai
# (see README.md). Logs: backend/logs/
UNITS="netra-backend netra-frontend"
cmd="${1:-start}"
case "$cmd" in
  start)   systemctl --user start $UNITS ;;
  stop)    systemctl --user stop $UNITS ;;
  restart) systemctl --user restart $UNITS ;;
  status)  ;;
  *) echo "usage: $0 start|stop|restart|status"; exit 1 ;;
esac
for u in $UNITS netra-ai; do
  printf "%-16s %s\n" "$u" "$(systemctl --user is-active $u 2>&1)"
done
