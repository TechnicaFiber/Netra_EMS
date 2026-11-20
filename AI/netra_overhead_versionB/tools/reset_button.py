#!/usr/bin/env python3
"""
reset_button.py -- a small "RESET COUNTS" window on the Jetson screen (ai-video-layer-2).

Click once -> the button asks "CLICK AGAIN TO CONFIRM" for 3 s; click again -> it writes a reset
request into logs/reset_request.txt. The running pipeline sees it within half a second and sets
every camera's IN / OUT to 0 (same as typing "reset" in the pipeline terminal).
Nothing is stopped: the pipeline, the cameras, NETRA and the screen recorder keep running.

Started automatically by the pipeline (PATCH_RESET_BUTTON) and closed with it.
By hand:   python3 tools/reset_button.py [--file logs/reset_request.txt] [--parent PID]
"""
import argparse, os, sys, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ap = argparse.ArgumentParser()
ap.add_argument("--file", default=os.path.join(ROOT, "logs", "reset_request.txt"))
ap.add_argument("--parent", type=int, default=0, help="close when this process (the pipeline) ends")
ap.add_argument("--x", type=int, default=-1, help="window position (default: top right)")
ap.add_argument("--y", type=int, default=40)
a = ap.parse_args()
os.makedirs(os.path.dirname(os.path.abspath(a.file)), exist_ok=True)


def request_reset():
    tmp = a.file + ".tmp"
    with open(tmp, "w") as f:
        f.write(f"{time.time():.3f}\n")
    os.replace(tmp, a.file)


def parent_alive():
    if a.parent <= 0:
        return True
    try:
        os.kill(a.parent, 0)
        return True
    except OSError:
        return False


IDLE, ARMED, DONE = "RESET COUNTS", "CLICK AGAIN TO CONFIRM", "COUNTS RESET"
state = {"armed_until": 0.0, "done_until": 0.0, "armed_at": 0.0}


MIN_CONFIRM_S = 0.4      # a quick double-click only ARMS the button; the confirm click must come later
LOCK_AFTER_RESET_S = 3.0  # clicks right after a reset are ignored (no accidental second reset)


def click():
    now = time.time()
    if now < state["done_until"]:
        return                                           # just reset: ignore extra clicks
    if state["armed_at"] and MIN_CONFIRM_S <= now - state["armed_at"] <= 3.0:
        request_reset()
        state["armed_at"] = 0.0
        state["armed_until"] = 0.0
        state["done_until"] = now + LOCK_AFTER_RESET_S
        print(f"[RESET-BUTTON] reset requested {time.strftime('%H:%M:%S')}", flush=True)
    elif state["armed_at"] and now - state["armed_at"] < MIN_CONFIRM_S:
        return                                           # 2nd half of a double-click: still waiting for confirm
    else:
        state["armed_at"] = now
        state["armed_until"] = now + 3.0


def label():
    now = time.time()
    if now < state["done_until"]:
        return DONE, "#2e7d32"
    if now < state["armed_until"]:
        return ARMED, "#e65100"
    state["armed_at"] = 0.0
    return IDLE, "#b71c1c"


def run_gtk():
    import gi
    gi.require_version("Gtk", "3.0")
    from gi.repository import Gtk, GLib, Gdk
    win = Gtk.Window(title="Reset counts")
    win.set_keep_above(True)
    win.set_decorated(True)
    win.set_resizable(False)
    btn = Gtk.Button()
    lab = Gtk.Label()
    btn.add(lab)
    btn.set_size_request(230, 48)
    win.add(btn)
    css = Gtk.CssProvider()
    css.load_from_data(b"button { padding: 6px 10px; }")
    Gtk.StyleContext.add_provider_for_screen(Gdk.Screen.get_default(), css,
                                             Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION)

    def refresh():
        text, col = label()
        lab.set_markup(f'<span foreground="{col}" weight="bold" size="large">{text}</span>')
        if not parent_alive():
            Gtk.main_quit()
            return False
        return True

    btn.connect("clicked", lambda *_: (click(), refresh()))
    win.connect("destroy", Gtk.main_quit)
    refresh()
    win.show_all()
    sw = Gdk.Screen.get_default().get_width()
    win.move(a.x if a.x >= 0 else sw - 260, a.y)
    GLib.timeout_add(200, refresh)
    Gtk.main()


def run_tk():
    import tkinter as tk
    root = tk.Tk()
    root.title("Reset counts")
    root.attributes("-topmost", True)
    root.resizable(False, False)
    b = tk.Button(root, width=22, height=2, font=("Helvetica", 12, "bold"))
    b.pack()

    def refresh():
        text, col = label()
        b.config(text=text, fg=col)
        if not parent_alive():
            root.destroy()
            return
        root.after(200, refresh)

    b.config(command=lambda: (click(), None))
    root.update_idletasks()
    x = a.x if a.x >= 0 else root.winfo_screenwidth() - 260
    root.geometry(f"+{x}+{a.y}")
    refresh()
    root.mainloop()


if __name__ == "__main__":
    try:
        run_gtk()
    except Exception as e:  # noqa: BLE001
        print(f"[RESET-BUTTON] GTK window not available ({e}) - trying tkinter", flush=True)
        try:
            run_tk()
        except Exception as e2:  # noqa: BLE001
            sys.exit(f"[RESET-BUTTON] no window possible ({e2}). Reset still works: type  reset  "
                     f"in the pipeline terminal, or run:  date +%s > {a.file}")
