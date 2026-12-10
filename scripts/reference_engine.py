"""
CrewFit reference engine (Python). The source of truth for expected results.

The web app re-implements this logic in TypeScript. Its outputs must match
data/fixtures/crews/expected/*.json (see docs/build-plan.md, "checks").

Usage:
    python scripts/reference_engine.py                 # regenerate all expected fixtures
    python scripts/reference_engine.py <crew.json>     # print one result

Contract, in order (docs/spec.md §3-§6):
0. normalize_chart  cm -> in for body dims, kg -> lb for weight; height bands already in inches
   validate_chart   shape, order, plausibility, body vs garment, supported dims -> ok or reject
1. simulate_crew    weight NHANES adults to match the crew's age range and share of women
2. size_people      size every simulated person on the chart (vendor rules)
3. choose_order     pick up to max_skus SKUs (size x length). A person is covered by their
                    own SKU or one size up in the same length, but a one-size-up fit only
                    earns half credit, so exact fits win close calls (UP_CREDIT)
4. summarize        quantities, exact vs one-size-up split, who is left out (by reason and sex),
                    confidence notes, and the named facts the explanation may use
"""
import json, sys
from itertools import combinations
from math import comb
from pathlib import Path
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
IN = 2.54
LB_PER_KG = 2.20462
SUPPORTED_DIMS = ["chest", "waist", "hip", "thigh", "inseam", "stature", "weight"]
PREDICTED_DIMS = {"chest", "thigh", "inseam"}         # bridged from ANSUR; others are measured in NHANES
UP_CREDIT = 0.5                              # a one-size-up fit counts half as much as an exact fit
EXHAUSTIVE_LIMIT = 200_000
MIN_HEADCOUNT, MAX_HEADCOUNT = 5, 500
# plausible body ranges (inches): an upper bound outside these means a garment or misread chart
# upper ceilings 90: the data's 99th percentile is ~59-61 in and its max 74-78, so big-and-tall charts pass
PLAUSIBLE_IN = {"chest": (28, 90), "hip": (28, 90), "waist": (22, 90), "thigh": (14, 40), "inseam": (20, 40)}
SIMULATED_NOTE = "Crew is simulated from national data, not measured. Real crews vary."


def load_population():
    return pd.read_csv(DATA / "bridged_adults.csv")


# ---------------------------------------------------------------- 0. normalize + validate
def normalize_chart(chart):
    """Return a copy in inches / lb. `units` applies to length dims; weight has its own unit."""
    c = json.loads(json.dumps(chart))
    c.setdefault("unrecognized", [])
    c.setdefault("lengths_height_in", None)
    f = IN if c.get("units") == "cm" else 1.0
    for d, ranges in c.get("dims", {}).items():
        if d == "weight":
            g = LB_PER_KG if c.get("weight_units") == "kg" else 1.0
        else:
            g = 1 / f
        # round to 0.01 so a cm chart and its inch original produce identical boundaries
        c["dims"][d] = [[round(lo * g, 2), round(hi * g, 2)] for lo, hi in ranges]
    c["units"] = "in"
    if "weight" in c.get("dims", {}):
        c["weight_units"] = "lb"
    return c


def validate_chart(c):
    """Spec §4. Returns (problems, warnings). problems: list of {code, kind, message}.
    kind 'repairable' -> the pipeline may retry the parse once; 'reject' -> stop now."""
    probs, warns = [], []
    def bad(code, kind, msg): probs.append({"code": code, "kind": kind, "message": msg})

    # nothing measured at all (no dims, nothing unrecognized): no size table was found.
    # Checked first so text without a table reads as "couldn't read", not as a wrong-kind chart.
    if not c.get("dims") and not c.get("unrecognized"):
        bad("no_table", "repairable", "No size table found: the text has no body measurements.")
        return probs, warns
    if c.get("measure") == "garment":
        bad("garment_chart", "reject", "This looks like a garment chart (the item measured, e.g. laid flat), "
            "not a body-size chart. Paste the chart for the wearer's body measurements.")
        return probs, warns
    if c.get("measure") != "body":
        bad("unclear_chart", "reject", "Couldn't tell whether this chart describes the wearer's body or the garment. "
            "Paste the vendor's body-size chart.")
        return probs, warns

    # supported dims live in `dims`; anything else must have been put in `unrecognized`
    stray = [d for d in c.get("dims", {}) if d not in SUPPORTED_DIMS]
    if stray:
        bad("unsupported_in_dims", "repairable", f"Unsupported measurements were put in dims: {stray}")
    used = {d: r for d, r in c.get("dims", {}).items() if d in SUPPORTED_DIMS}
    if not used:
        names = c.get("unrecognized") or stray
        bad("no_supported_dims", "reject", f"This chart sizes by {', '.join(names)}. CrewFit can't estimate "
            "those measurements from the data it uses, so it won't guess.")
        return probs, warns

    k = len(c.get("sizes", []))
    if k == 0:
        bad("no_sizes", "repairable", "No sizes found")
        return probs, warns
    if len(set(c["sizes"])) != k:
        bad("duplicate_sizes", "repairable", "Size labels repeat")
    for d, r in used.items():
        if len(r) != k:
            bad("shape", "repairable", f"{d}: {len(r)} ranges for {k} sizes")
            continue
        if any(lo > hi for lo, hi in r):
            bad("range_order", "repairable", f"{d}: a range has low > high")
        if any(r[i + 1][0] < r[i][0] or r[i + 1][1] < r[i][1] for i in range(k - 1)):
            bad("not_increasing", "repairable", f"{d}: ranges decrease across sizes")
        if d in PLAUSIBLE_IN:
            lo_ok, hi_ok = PLAUSIBLE_IN[d]
            his = [hi for _, hi in r]
            if min(his) < lo_ok or max(his) > hi_ok:
                bad("implausible", "reject", f"The {d} values ({min(his):g}-{max(his):g} in) aren't plausible "
                    "body measurements. This may be a garment chart or a misread table; please check it.")

    L = c.get("lengths_height_in")
    if L:
        bands = list(L.values())
        if any(lo > hi for lo, hi in bands) or any(bands[i + 1][1] < bands[i][1] for i in range(len(bands) - 1)):
            bad("length_order", "repairable", "Length options must be listed shortest to tallest")
        if min(lo for lo, _ in bands) < 48 or max(hi for _, hi in bands) > 84:
            bad("implausible_height", "reject", "The height ranges for the length options aren't plausible.")

    for d in c.get("unrecognized", []):
        warns.append(f"not checked: {d}")
    return probs, warns


# ---------------------------------------------------------------- 1. crew simulation
def simulate_crew(pop, crew):
    """Return pop rows in the crew's age range with crew weights summing to 1.
    Women and men are reweighted separately so the women's share matches the crew;
    NHANES survey weights are kept within each sex."""
    p = pop[(pop.age >= crew["age_min"]) & (pop.age <= crew["age_max"])].copy()
    share_w = crew["pct_women"] / 100
    p["crew_w"] = 0.0
    for female, share in ((1, share_w), (0, 1 - share_w)):
        m = p.female == female
        if share > 0:
            p.loc[m, "crew_w"] = share * p.loc[m, "w"] / p.loc[m, "w"].sum()
    return p[p.crew_w > 0]


# ---------------------------------------------------------------- 2. sizing rules
def dim_index(x_in, ranges):
    """-1 = below the chart, len(ranges) = above the chart, else size index.
    Between two sizes -> the larger size (vendor rule: 'between sizes, buy the larger')."""
    uppers = np.array([hi for lo, hi in ranges])
    idx = np.searchsorted(uppers, x_in, side="left")
    return np.where(x_in < ranges[0][0], -1, idx)


def person_values(people, d):
    if d == "weight":
        return people.weight.values * LB_PER_KG
    return people[d].values / IN


def size_people(people, chart):
    """Per person: needed SKU (size, length) or the reason no SKU fits."""
    k = len(chart["sizes"])
    used = {d: r for d, r in chart["dims"].items() if d in SUPPORTED_DIMS}
    P = np.vstack([dim_index(person_values(people, d), r) for d, r in used.items()])
    Pc = np.clip(P, 0, k - 1)
    size_idx = Pc.max(0)                        # size to the largest part of the body
    spread = Pc.max(0) - Pc.min(0)
    below, above = (P == -1).any(0), (P == k).any(0)

    out = pd.DataFrame(index=people.index)
    out["size"] = np.array(chart["sizes"])[size_idx]
    out["length"] = "—"
    reason = np.full(len(people), "", dtype=object)
    reason[below] = "smaller than the smallest size"
    reason[above] = "larger than the largest size"

    lengths = chart.get("lengths_height_in")
    if lengths:
        h = people.stature.values / IN
        names = list(lengths)
        lo = min(v[0] for v in lengths.values()); hi = max(v[1] for v in lengths.values())
        # length: first option whose upper height bound >= height (shorter option wins ties)
        uppers = np.array([lengths[n][1] for n in names])
        li = np.clip(np.searchsorted(uppers, h, side="left"), 0, len(names) - 1)
        out["length"] = np.array(names)[li]
        reason[(reason == "") & (h < lo)] = "shorter than the shortest length"
        reason[(reason == "") & (h > hi)] = "taller than the tallest length"
    out["reason_outside_chart"] = reason
    out["fits_chart"] = reason == ""
    out["loose_somewhere"] = out.fits_chart & (spread >= 2)    # sized up to the largest part; 2+ sizes loose elsewhere
    sizes = chart["sizes"]
    suffix = np.where(out.length == "—", "", " · " + out.length)
    out["sku"] = np.where(out.fits_chart, out["size"] + suffix, "")
    up = np.minimum(size_idx + 1, k - 1)
    out["sku_up"] = np.where(out.fits_chart & (size_idx + 1 < k), np.array(sizes)[up] + suffix, "")
    return out


# ---------------------------------------------------------------- 3. order selection
def choose_order(people, sized, max_skus, exhaustive_limit=EXHAUSTIVE_LIMIT):
    """`sized` is one size_people() table, or a list of them (one per chart, SKUs already
    prefixed with the chart label). With several charts a person is exact if their own SKU on
    ANY chart is ordered, else one size up if their one-size-up SKU on any chart is ordered.
    Each person who fits the chart accepts their own SKU or one size up (same length).
    Objective: exact share + UP_CREDIT x one-size-up share, so exact fits win close calls and
    the order doesn't skip sizes. Ties: more exact share, then the first combination in sorted
    SKU order. Exhaustive when C(candidates, k) <= exhaustive_limit, else greedy with the
    same objective and tie rules."""
    tables = sized if isinstance(sized, list) else [sized]
    w = people.crew_w.values
    fits = [t.fits_chart.values for t in tables]
    owns = [t.sku.values for t in tables]
    ups = [t.sku_up.values for t in tables]
    cands = sorted(set().union(*(set(o[f]) | set(u[f & (u != "")]) for f, o, u in zip(fits, owns, ups))))

    def masks(S):
        exact = np.zeros(len(w), bool)
        for f, o in zip(fits, owns):
            exact |= f & np.isin(o, S)
        upok = np.zeros(len(w), bool)
        for f, u in zip(fits, ups):
            upok |= f & ~exact & np.isin(u, S)
        return exact, upok

    def parts(combo):
        exact, upok = masks(list(combo))
        return float(w[exact].sum()), float(w[upok].sum())

    def score(combo):
        e, u = parts(combo)
        return (round(e + UP_CREDIT * u, 12), round(e, 12))   # rounded so float noise can't break ties

    k = min(max_skus, len(cands))
    method = "exhaustive" if comb(len(cands), k) <= exhaustive_limit else "greedy"
    if method == "exhaustive":
        best = max(combinations(cands, k), key=score)   # max() keeps the first maximum: sorted order wins ties
    else:
        best = []
        for _ in range(k):
            rest = [c for c in cands if c not in best]
            nxt = max(rest, key=lambda c: score(best + [c]))
            best.append(nxt)
    chosen = sorted(best)
    exact, upok = masks(chosen)
    # assigned SKU: the first chart whose own SKU is ordered, else the first whose one-size-up is
    assigned = np.full(len(w), "", dtype=object)
    for f, o in reversed(list(zip(fits, owns))):
        assigned = np.where(upok, assigned, np.where(f & np.isin(o, chosen), o, assigned))
    for f, u in reversed(list(zip(fits, ups))):
        assigned = np.where(upok & f & np.isin(u, chosen), u, assigned)

    # each add-next suggestion is an individual alternative: what adding ONE more SKU would do
    base_e, base_u = parts(chosen)
    base_s = score(chosen)
    adds = []
    for c in cands:
        if c in chosen:
            continue
        s = score(chosen + [c])
        if s[0] > base_s[0]:
            e, u = parts(chosen + [c])
            adds.append((s, c, (e + u) - (base_e + base_u), e - base_e))
    adds.sort(key=lambda t: (-t[0][0], -t[0][1], t[1]))
    next_best = [(c, gain_cov, gain_exact) for _, c, gain_cov, gain_exact in adds[:3]]
    return chosen, next_best, assigned, exact, upok, method


def round_to_total(values, total):
    """Largest-remainder rounding so integer quantities add up to `total`.
    Ties on the remainder go to the earlier item (stable sort)."""
    v = np.asarray(values, dtype=float)
    base = np.floor(v).astype(int)
    short = int(round(total)) - int(base.sum())
    order = np.argsort(-(v - base), kind="stable")
    base[order[:max(short, 0)]] += 1
    return base.tolist()


# ---------------------------------------------------------------- 4. summary
def feet_inches(x):
    ft, inch = divmod(int(round(x)), 12)
    return f"{ft}'{inch}\""


def validate_crew(crew):
    errs = []
    for key in ("headcount", "pct_women", "age_min", "age_max", "max_skus"):
        if not isinstance(crew.get(key), int):
            errs.append(f"{key} must be a whole number")
    if errs:
        return errs
    if not MIN_HEADCOUNT <= crew["headcount"] <= MAX_HEADCOUNT:
        errs.append(f"headcount must be {MIN_HEADCOUNT}-{MAX_HEADCOUNT}")
    if not 0 <= crew["pct_women"] <= 100:
        errs.append("pct_women must be 0-100")
    if not 18 <= crew["age_min"] <= crew["age_max"] <= 65:
        errs.append("ages must be within 18-65 and min <= max")
    if not 1 <= crew["max_skus"] <= 10:
        errs.append("max_skus must be 1-10")
    return errs


def chart_label(chart, i):
    """Short label that prefixes a chart's SKUs in a mixed order: from the chart's name
    ("Women's", "Men's", "Unisex"), else "Chart 1" / "Chart 2"."""
    name = f' {chart.get("name", "").lower()} '.replace("'", "").replace("’", "")
    for words, label in (((" women", " womens", " ladies"), "Women's"), ((" men ", " mens "), "Men's"),
                         ((" unisex",), "Unisex")):
        if any(wd in name for wd in words):
            return label
    return f"Chart {i + 1}"


OUTSIDE_BOTH = "outside both charts"


def run(crew, chart, pop=None):
    """`chart` is one parsed chart, or a list of two (mixed order: e.g. a men's and a women's cut).
    With several charts every person is sized on each; SKUs are prefixed with the chart label
    and the order may mix them. A person fits if any chart fits them."""
    errs = validate_crew(crew)
    if errs:
        return {"status": "invalid_input", "errors": errs}
    raw = chart if isinstance(chart, list) else [chart]
    charts, warnings = [], []
    for i, c in enumerate(raw):
        c = normalize_chart(c)
        problems, warns = validate_chart(c)
        if problems:
            first = next((p for p in problems if p["kind"] == "reject"), problems[0])
            out = {"status": "rejected", "reason_code": first["code"], "reason": first["message"],
                   "problems": problems}
            if len(raw) > 1:
                out["chart_index"] = i
            return out
        charts.append(c)
        warnings += warns
    mixed = len(charts) > 1
    labels = [chart_label(c, i) for i, c in enumerate(charts)]
    if mixed and len(set(labels)) < len(labels):
        labels = [f"Chart {i + 1}" for i in range(len(charts))]

    pop = load_population() if pop is None else pop
    people = simulate_crew(pop, crew)
    tables = [size_people(people, c) for c in charts]
    # who may be offered each chart: a women's cut goes to women only; men's, unisex and
    # unlabeled charts go to everyone (women often wear men's cuts; men rarely wear women's)
    offered = [np.ones(len(people), bool) for _ in tables]
    if mixed:
        for k, (t, lab) in enumerate(zip(tables, labels)):
            for col in ("sku", "sku_up"):
                t[col] = np.where(t[col] != "", lab + " " + t[col], "")
            if lab == "Women's":
                offered[k] = (people.female == 1).values
                t.loc[~offered[k], "fits_chart"] = False
                t.loc[~offered[k], ["sku", "sku_up"]] = ""
    chosen, next_best, assigned, exact, upok, method = choose_order(
        people, tables if mixed else tables[0], crew["max_skus"])
    n = crew["headcount"]
    w = people.crew_w.values
    women = (people.female == 1).values
    covered = exact | upok
    covered_w = float(w[covered].sum())

    # quantities: expected people per chosen SKU, rounded to whole units; zero-unit lines are dropped
    demand = pd.Series(w[covered]).groupby(assigned[covered]).sum()
    # list the order the way a buyer reads it: chart, then chart size order, then length order
    def sku_key(s):
        ci = next((i for i, lab in enumerate(labels) if s.startswith(lab + " ")), 0) if mixed else 0
        c = charts[ci]
        body = s[len(labels[ci]) + 1:] if mixed else s
        size, _, length = body.partition(" · ")
        len_rank = {l: i for i, l in enumerate(c.get("lengths_height_in") or {})}
        return (ci, c["sizes"].index(size), len_rank.get(length, 0))
    order_skus = sorted((s for s in chosen if s in demand.index), key=sku_key)
    qty = round_to_total([demand[s] * n for s in order_skus], round(covered_w * n))
    order = [{"sku": s, "quantity": q} for s, q in zip(order_skus, qty) if q > 0]

    def share(mask, sub=None):
        sub = np.ones(len(people), bool) if sub is None else np.asarray(sub)
        return float(w[np.asarray(mask) & sub].sum() / w[sub].sum())
    def pct_by_sex(mask):
        return {"women": round(100 * share(mask, women), 1) if women.any() else None,
                "men": round(100 * share(mask, ~women), 1) if (~women).any() else None}
    def ppl(mask):
        return round(float(w[np.asarray(mask)].sum() * n), 1)

    fits = np.logical_or.reduce([t.fits_chart.values for t in tables])
    outside_chart = ~fits
    not_ordered = fits & ~covered
    # outside every chart offered to them: the shared reason, or "outside both charts"
    reasons_arr = np.full(len(people), None, dtype=object)
    for t, off in zip(tables, offered):
        r = t.reason_outside_chart.values
        reasons_arr = np.where(~off, reasons_arr, np.where(
            pd.isna(reasons_arr), r, np.where(reasons_arr == r, reasons_arr, OUTSIDE_BOTH)))
    # loose somewhere: on the chart the person's ordered SKU comes from
    loose = np.zeros(len(people), bool)
    for t in tables:
        loose |= t.loose_somewhere.values & (assigned != "") & ((t.sku.values == assigned) | (t.sku_up.values == assigned))
    reason_names = sorted(set(reasons_arr[outside_chart]),
                          key=lambda r: (-w[outside_chart & (reasons_arr == r)].sum(), r))
    by_reason = {r: ppl(outside_chart & (reasons_arr == r)) for r in reason_names}
    by_reason_sex = {r: {"women": ppl(outside_chart & (reasons_arr == r) & women),
                         "men": ppl(outside_chart & (reasons_arr == r) & ~women)} for r in reason_names}

    add_next = [{"sku": s, "adds_covered_expected": round(g * n, 1), "adds_exact_expected": round(ge * n, 1)}
                for s, g, ge in next_best]
    predicted = sorted(set().union(*(c["dims"] for c in charts)) & PREDICTED_DIMS)
    not_checked = list(dict.fromkeys(u for c in charts for u in c.get("unrecognized", [])))

    result = {
        "status": "ok",
        "crew": crew,
        "chart": " + ".join(c["name"] for c in charts),
        "order": order,
        "units_ordered": int(sum(o["quantity"] for o in order)),
        "covered_expected": ppl(covered),
        "covered_exact_expected": ppl(exact),
        "covered_one_size_up_expected": ppl(upok),
        "covered_but_loose_somewhere_expected": ppl(covered & loose),
        "covered_pct": {"all": round(100 * covered_w, 1), **pct_by_sex(covered)},
        "covered_exact_pct": {"all": round(100 * share(exact), 1), **pct_by_sex(exact)},
        "outside_order": {
            "fits_chart_but_size_not_ordered": ppl(not_ordered),
            "add_next": add_next,
            "outside_chart_expected": ppl(outside_chart),
            "outside_chart_by_reason": by_reason,
            "outside_chart_by_reason_and_sex": by_reason_sex,
            "outside_chart_pct": pct_by_sex(outside_chart),
        },
        "confidence": {
            "predicted_dims_used": predicted,
            "measured_dims_only": len(predicted) == 0,
            "pct_crew_outside_army_range": round(100 * share(people.extrapolated.values == 1), 1),
            "simulated_people": int(len(people)),
            "not_checked": not_checked,
            "order_method": method,
            "note": SIMULATED_NOTE,
        },
        "warnings": warnings,
    }
    if mixed:
        result["charts"] = [{"label": lab, "name": c["name"]} for lab, c in zip(labels, charts)]
    result["facts"] = build_facts(result, charts if mixed else charts[0], labels if mixed else None)
    return result


def build_facts(r, chart, labels=None):
    """Named, pre-formatted facts. The explanation LLM may only refer to these by name
    ({fact_name}); code fills in the values (spec §6). Every value is copied from the result
    or the validated chart, never computed by the LLM."""
    n = r["crew"]["headcount"]
    o = r["outside_order"]
    f = {
        "headcount": str(n),
        "order_skus": ", ".join(f'{x["quantity"]} × {x["sku"]}' for x in r["order"]) or "nothing",
        "units_ordered": str(r["units_ordered"]),
        "covered_people": str(round(r["covered_expected"])),
        "covered_pct": f'{round(r["covered_pct"]["all"])}%',
        "exact_people": str(round(r["covered_exact_expected"])),
        # one size up = covered minus exact after rounding, so the two parts always add up
        "one_size_up_people": str(round(r["covered_expected"]) - round(r["covered_exact_expected"])),
        "not_ordered_people": str(round(o["fits_chart_but_size_not_ordered"])),
        "outside_chart_people": str(round(o["outside_chart_expected"])),
    }
    # count + noun, so a sentence reads right for 1 ("1 person") and for more ("4 people")
    for k in ("covered", "exact", "one_size_up"):
        f[f"{k}_people_phrase"] = f'{f[k + "_people"]} {"person" if f[k + "_people"] == "1" else "people"}'
    for sex in ("women", "men"):
        if r["covered_pct"][sex] is not None:
            f[f"covered_pct_{sex}"] = f'{round(r["covered_pct"][sex])}%'
            f[f"outside_chart_pct_{sex}"] = f'{round(o["outside_chart_pct"][sex])}%'
    if o["outside_chart_by_reason"]:
        top, people = next(iter(o["outside_chart_by_reason"].items()))
        f["top_outside_reason"] = top
        f["top_outside_reason_people"] = str(round(people))
    if o["add_next"]:
        f["best_add_sku"] = o["add_next"][0]["sku"]
        f["best_add_covered_people"] = str(round(o["add_next"][0]["adds_covered_expected"]))
        f["best_add_exact_people"] = str(round(o["add_next"][0]["adds_exact_expected"]))
    if labels:   # mixed order: name each chart's end sizes; lengths from the charts that have them
        charts = chart
        f["smallest_size"] = " / ".join(f"{lab} {c['sizes'][0]}" for lab, c in zip(labels, charts))
        f["largest_size"] = " / ".join(f"{lab} {c['sizes'][-1]}" for lab, c in zip(labels, charts))
        Ls = [c.get("lengths_height_in") for c in charts if c.get("lengths_height_in")]
        if Ls:
            f["shortest_length_starts"] = feet_inches(min(lo for L in Ls for lo, _ in L.values()))
            f["tallest_length_ends"] = feet_inches(max(hi for L in Ls for _, hi in L.values()))
    else:
        L = chart.get("lengths_height_in")
        if L:
            f["shortest_length_name"] = next(iter(L))
            f["shortest_length_starts"] = feet_inches(min(lo for lo, _ in L.values()))
            f["tallest_length_name"] = list(L)[-1]
            f["tallest_length_ends"] = feet_inches(max(hi for _, hi in L.values()))
        f["smallest_size"] = chart["sizes"][0]
        f["largest_size"] = chart["sizes"][-1]
    if r["confidence"]["not_checked"]:
        f["not_checked"] = ", ".join(r["confidence"]["not_checked"])
    return f


def load_case_chart(case):
    """A crew case names one chart (`chart_file`) or several (`chart_files`, a mixed order)."""
    if "chart_files" in case:
        return [json.load(open(ROOT / f)) for f in case["chart_files"]]
    return json.load(open(ROOT / case["chart_file"]))


def main():
    pop = load_population()
    crews_dir = DATA / "fixtures" / "crews"
    if len(sys.argv) > 1:
        case = json.load(open(sys.argv[1]))
        chart = load_case_chart(case)
        print(json.dumps(run(case["crew"], chart, pop), indent=2, ensure_ascii=False)); return
    (crews_dir / "expected").mkdir(exist_ok=True)
    for f in sorted(crews_dir.glob("*.json")):
        case = json.load(open(f))
        chart = load_case_chart(case)
        res = run(case["crew"], chart, pop)
        with open(crews_dir / "expected" / f.name, "w") as fh:
            json.dump(res, fh, indent=2, ensure_ascii=False)
            fh.write("\n")
        print(f.name, "->", res["status"], res.get("covered_pct", res.get("reason_code", res.get("errors"))))


if __name__ == "__main__":
    main()
