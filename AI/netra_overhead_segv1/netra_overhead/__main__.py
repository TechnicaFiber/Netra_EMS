"""python3 -m netra_overhead --config ... --pgie-config ...   (see cli.py)"""
import sys

from .app import main

if __name__ == "__main__":
    sys.exit(main())
