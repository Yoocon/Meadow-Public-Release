# Two small images from one file: the hub (web part and helper), and the terminal, which is only built when it is switched on.
FROM python:3.13-alpine AS hub
RUN mkdir -p /var/lib/meadow /var/lib/meadow-helper /run/meadow /run/meadow-terminal && chown 8090:8090 /var/lib/meadow /run/meadow-terminal && chmod 700 /var/lib/meadow /var/lib/meadow-helper
# Only alerts on the phone need a package
ARG MEADOW_ALERTS=off
RUN [ "$MEADOW_ALERTS" != on ] || pip install --no-cache-dir --only-binary :all: cryptography==51.0.1
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
COPY server /opt/meadow/server
COPY page /opt/meadow/page
COPY VERSION /opt/meadow/
USER 8090
ENTRYPOINT ["python3"]
CMD ["/opt/meadow/server/web.py"]

FROM alpine:3.23 AS terminal
RUN apk add --no-cache ttyd openssh-client bash curl \
  && adduser -D -H -u 8090 -s /sbin/nologin meadow && mkdir -p /run/meadow-terminal && chown 8090:8090 /run/meadow-terminal
COPY terminal /opt/meadow/terminal
COPY page/js/terminal-tools.js /opt/meadow/page/js/
USER 8090
CMD ["/opt/meadow/terminal/run.sh"]
