#!/usr/bin/env python3
"""
table_view.py -- the room table window for table mode (opened automatically by the pipeline).

Shows logs/live_table.txt like the table on the video screen (yellow frame, R | IN | OUT,
TOTAL in cyan, OCCUPANCY in green). Redraws only when the table changes (someone went IN/OUT)
or the window is resized. Closes by itself when the pipeline stops. Esc / q closes it.
Can also be started by hand:  python3 tools/table_view.py
"""
import argparse, html, os
import gi
gi.require_version("Gtk", "3.0")
from gi.repository import Gtk, Gdk, GLib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ap = argparse.ArgumentParser()
ap.add_argument("--file", default=os.path.join(ROOT, "logs", "live_table.txt"))
ap.add_argument("--parent", type=int, default=0, help="close when this process (the pipeline) ends")
ap.add_argument("--title", default="")
ap.add_argument("--font", type=int, default=0, help="font size in pt (0 = fit to window)")
a = ap.parse_args()

YELLOW, WHITE, CYAN, GREEN, GREY = "#ffd400", "#ffffff", "#00e5ff", "#00ff66", "#9a9a9a"

def colour(line):
    s = line.strip()
    t = html.escape(line)
    if not s:
        return ""
    if s.startswith("-"):
        return f'<span foreground="{GREY}">{t}</span>'
    if s.startswith("TOTAL"):
        return f'<span foreground="{CYAN}" weight="bold">{t}</span>'
    if s.startswith("START") or "OCCUPANCY" in s:
        return f'<span foreground="{GREEN}" weight="bold">{t}</span>'
    if s.startswith("last change"):
        return f'<span foreground="{GREY}" size="smaller">{t}</span>'
    if s.split()[1:2] == ["IN"]:                      # room header:  R2   IN   OUT
        return f'<span foreground="{YELLOW}" weight="bold">{t}</span>'
    return f'<span foreground="{WHITE}">{t}</span>'

win = Gtk.Window(title=("People count - " + a.title) if a.title else "People count")
win.set_default_size(460, 360)
css = Gtk.CssProvider()
css.load_from_data(b"""
window { background-color: #000000; }
.table { border: 3px solid #ffd400; margin: 10px; padding: 14px; background-color: #000000; }
""")
Gtk.StyleContext.add_provider_for_screen(Gdk.Screen.get_default(), css, Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION)
box = Gtk.Box()
box.get_style_context().add_class("table")
label = Gtk.Label()
label.set_xalign(0.0)
label.set_yalign(0.5)
box.set_center_widget(label)
win.add(box)

def key(_w, ev):
    if ev.keyval in (Gdk.KEY_Escape, Gdk.KEY_q):
        Gtk.main_quit()
win.connect("key-press-event", key)
win.connect("destroy", Gtk.main_quit)

_last = {"mtime": None, "size": None}

def parent_alive():
    if not a.parent:
        return True
    try:
        os.kill(a.parent, 0)
        return True
    except OSError:
        return False

def refresh():
    if not parent_alive():
        Gtk.main_quit()
        return False
    try:
        mtime = os.path.getmtime(a.file)
    except OSError:
        mtime = None
    size = tuple(win.get_size())
    if mtime == _last["mtime"] and size == _last["size"]:
        return True                                   # nothing new -> leave the screen as it is
    _last["mtime"], _last["size"] = mtime, size
    try:
        lines = open(a.file).read().rstrip("\n").split("\n")
    except OSError:
        lines = ["waiting for the pipeline ..."]
    w, h = size
    widest = max(len(l) for l in lines) or 1
    fsize = a.font or max(10, min(int((h - 60) / (len(lines) + 1) / 1.5), int((w - 70) / widest / 0.62)))
    body = "\n".join(colour(l) for l in lines)
    label.set_markup(f'<span font_family="Monospace" size="{fsize * 1024}">{body}</span>')
    return True

refresh()
GLib.timeout_add(300, refresh)
win.show_all()
Gtk.main()
