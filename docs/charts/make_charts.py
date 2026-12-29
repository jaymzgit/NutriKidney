"""Draw the README charts from the saved results.

    pip install matplotlib
    python docs/charts/make_charts.py
"""
import json
import re
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

OUT = Path(__file__).resolve().parent
BACKEND = OUT.parents[1] / "backend"
GREEN, AMBER, RED, GREY, INK = "#0b6e4f", "#e0a526", "#b3261e", "#b9b4a8", "#1f1f1b"
plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 11, "text.color": INK, "axes.labelcolor": INK,
                     "xtick.color": INK, "ytick.color": INK, "axes.spines.top": False, "axes.spines.right": False,
                     "figure.facecolor": "#fffefb", "axes.facecolor": "#fffefb", "svg.hashsalt": "nutrikidney"})


def save(fig, name):
    fig.savefig(OUT / name, bbox_inches="tight", pad_inches=0.25, metadata={"Date": None})
    plt.close(fig)


def meal_verdicts():
    stages = json.loads((BACKEND / "eval/results/meal_verdicts.json").read_text())["stages"]
    order = ["1 and 2", "3a and 3b", "4", "5", "Haemodialysis", "Peritoneal dialysis", "Transplant"]
    fig, ax = plt.subplots(figsize=(9, 4))
    for i, s in enumerate(order):
        left = 0
        for key, colour, text in (("safe", GREEN, "white"), ("caution", AMBER, INK), ("danger", RED, "white")):
            n = stages[s][key]
            ax.barh(i, n, left=left, color=colour, height=0.68, label=key.title() if i == 0 else None)
            ax.text(left + n / 2, i, n, ha="center", va="center", color=text, fontweight="bold")
            left += n
    ax.set_yticks(range(len(order)), [f"Stage {s}" if s[0].isdigit() else s for s in order])
    ax.invert_yaxis()
    ax.set(xlim=(0, 37), xticks=[], xlabel="Number of dishes, out of 37")
    ax.spines[["bottom", "left"]].set_visible(False)
    ax.tick_params(length=0)
    ax.legend(ncol=3, loc="lower left", bbox_to_anchor=(0, 1), frameon=False)
    save(fig, "meal-verdicts.svg")


def portion_methods():
    data = json.loads((BACKEND / "eval/results/portion_methods.json").read_text())["all"]
    rows = [("coinbox", "Box + coin"), ("coinmask", "Outline + coin"), ("two", "Two photos + coin"),
            ("fixed", "Standard serving, photo ignored"), ("box", "Box, reference per food (current app)"),
            ("mask", "Outline, reference per food"), ("app", "Box, 12% reference (first version)"),
            ("recal", "Box, one median reference")]
    fig, ax = plt.subplots(figsize=(9, 4))
    for i, (key, _) in enumerate(rows):
        v = data[key]["mape"]
        ax.barh(i, v, color=GREEN if key == "box" else GREY, height=0.68)
        ax.text(v + 0.6, i, f"{v:.1f}%", va="center", fontweight="bold" if key == "box" else None)
    ax.set_yticks(range(len(rows)), [r[1] for r in rows])
    ax.invert_yaxis()
    ax.set(xlim=(0, 50), xticks=[], xlabel="Average weight error, lower is better")
    ax.spines[["bottom", "left"]].set_visible(False)
    ax.tick_params(length=0)
    save(fig, "portion-methods.svg")


def replicas():
    table = (BACKEND / "loadtest/README.md").read_text().split("## One client")[0]
    versions = ["before, 1 replica", "after, 1 replica", "after, 2 replicas", "after, 3 replicas"]
    fig, axes = plt.subplots(1, 2, figsize=(9, 3.4))
    for ax, row, title in ((axes[0], "scan a photo", "Photo scans"),
                           (axes[1], "chat, every question new", "New chat questions")):
        values = [float(re.search(rf"\| {re.escape(row)} \| {re.escape(v)} \| ([\d.]+)", table)[1]) for v in versions]
        bars = ax.bar(range(4), values, color=[GREY, GREEN, GREEN, GREEN], width=0.66)
        ax.bar_label(bars, fmt="%.1f", padding=3, fontweight="bold")
        ax.set_xticks(range(4), ["Before\n1 server", "After\n1 server", "After\n2 servers", "After\n3 servers"], fontsize=10)
        ax.set_yticks([])
        ax.set_title(f"{title} per second", loc="left", fontsize=12)
        ax.spines["left"].set_visible(False)
        ax.tick_params(length=0)
        ax.margins(y=0.15)
    fig.tight_layout(w_pad=3)
    save(fig, "load-test.svg")


meal_verdicts()
portion_methods()
replicas()
