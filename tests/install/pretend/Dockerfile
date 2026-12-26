# A Debian like the one under Proxmox, with systemd, and a pretend Proxmox: pveum, pveversion and the API on port 8006.
FROM geerlingguy/docker-debian13-ansible
COPY pretend.py /usr/local/sbin/pretend.py
COPY pretend.service /etc/systemd/system/
RUN chmod 755 /usr/local/sbin/pretend.py && ln -s pretend.py /usr/local/sbin/pveum && for tool in pveversion pct pvesm vzdump; do ln -s pretend.py /usr/local/sbin/$tool; done && systemctl enable pretend
STOPSIGNAL SIGRTMIN+3
CMD ["/lib/systemd/systemd"]
