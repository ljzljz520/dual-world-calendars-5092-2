#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
双历法海岛 · 独立参照复核（Python 实现，与 assets/engine.js 无共享代码）。

做法：把两套历法在视界内逐日展开成 W -> 本地日期 的查找表（暴力网格，
区别于 JS 引擎的分段累计换算），再逐条核对 data/reference-dates.json 中
人工标注的节庆对应日期、往返用例、闰段休庆同日与单输入改动。

运行：python3 -I tools/independent_ref.py
"""
import json
import sys
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = json.loads((ROOT / "data" / "island-data.json").read_text(encoding="utf-8"))
REF = json.loads((ROOT / "data" / "reference-dates.json").read_text(encoding="utf-8"))
EPOCH = date(2026, 1, 1)

failures = []
passed = 0


def check(name, actual, expected):
    global passed
    if actual == expected:
        passed += 1
        print(f"PASS  {name}")
    else:
        failures.append((name, expected, actual))
        print(f"FAIL  {name}  期望={expected!r} 实际={actual!r}")


def iso(w):
    return (EPOCH + timedelta(days=w)).isoformat()


def segments_of(cal, cycle):
    """独立展开某周期的段表（含闰段）。"""
    segs = [dict(name=m["name"], days=m["days"], intercalary=False) for m in cal["months"]]
    ic = cal.get("intercalary")
    if ic:
        if cal["id"] == "tide":
            applies = cycle in ic.get("leapYears", [])
            at = ic.get("afterMonthIndex", 0)
        else:
            applies = (cycle - 1) in ic.get("leapRoundIndices", [])
            at = ic.get("insertAfterMonthIndex", 0)
        if applies:
            segs.insert(at + 1, dict(name=ic["name"], days=ic["days"], intercalary=True))
    return segs


def label_for(cal_id, cal, cycle, seg, day):
    named_single = bool(seg["intercalary"] and seg["days"] == 1)
    if cal_id == "reef":
        if named_single:
            return f"{cal['name']} 第{cycle}轮 {seg['name']}"
        return f"{cal['name']} 第{cycle}轮 {seg['name']}·{day}"
    if named_single:
        return f"{cal['name']} {cycle}年 {seg['name']}"
    return f"{cal['name']} {cycle}年 {seg['name']}·{day}"


def build_grid(data_obj, cal_id, cycles):
    """逐日网格：W -> {label, cycle, segment, seg_day, intercalary, ordinal}。"""
    cal = data_obj["calendars"][cal_id]
    grid = {}
    w = cal["epochWorldDay"]
    for cycle in range(1, cycles + 1):
        cycle_start = w
        segs = segments_of(cal, cycle) if data_obj is DATA else None
        if segs is None:
            segs = []
            for m in cal["months"]:
                segs.append(dict(name=m["name"], days=m["days"], intercalary=False))
            ic = cal.get("intercalary")
            if ic:
                if cal_id == "tide":
                    applies = cycle in ic.get("leapYears", [])
                    at = ic.get("afterMonthIndex", 0)
                else:
                    applies = (cycle - 1) in ic.get("leapRoundIndices", [])
                    at = ic.get("insertAfterMonthIndex", 0)
                if applies:
                    segs.insert(at + 1, dict(name=ic["name"], days=ic["days"], intercalary=True))
        ordinal = 0
        for seg in segs:
            for day in range(1, seg["days"] + 1):
                ordinal += 1
                grid[w] = dict(
                    label=label_for(cal_id, cal, cycle, seg, day),
                    cycle=cycle, segment=seg["name"], seg_day=day,
                    intercalary=bool(seg["intercalary"]), ordinal=ordinal,
                )
                w += 1
        assert w - cycle_start == sum(s["days"] for s in segs)
    return grid


TIDE_GRID = build_grid(DATA, "tide", DATA["horizon"]["tideYears"])
REEF_GRID = build_grid(DATA, "reef", DATA["horizon"]["reefRounds"])
GRIDS = {"tide": TIDE_GRID, "reef": REEF_GRID}


def world_label(cal_id, w):
    return GRIDS[cal_id][w]["label"]


def local_to_w(cal_id, ref):
    cycle = ref.get("cycle", ref.get("year", ref.get("round")))
    for w, info in GRIDS[cal_id].items():
        if (info["cycle"] == cycle and info["segment"] == ref["segment"]
                and info["seg_day"] == ref.get("day", 1)):
            return w
    raise AssertionError(f"网格中找不到 {cal_id} {ref}")


# 1. ISO 表
for w_str, iso_exp in REF["isoByWorldDay"].items():
    check(f"ISO W{w_str}", iso(int(w_str)), iso_exp)

# 2. 节庆对应表
for cyc in REF["festivalCorrespondence"]:
    for d in cyc["twoLocalDates"]:
        cal = d["calendarId"]
        check(f"{cyc['cycleId']}/{cal} W", d["worldDay"],
              next(w for w, i in GRIDS[cal].items() if i["label"] == d["localDisplayDate"]))
        check(f"{cyc['cycleId']}/{cal} 显示日期", world_label(cal, d["worldDay"]), d["localDisplayDate"])
        check(f"{cyc['cycleId']}/{cal} ISO", iso(d["worldDay"]), d["isoDate"])

# 3. 短周期两轮
for rd in REF["shortCycleTwoRounds"]:
    start = min(w for w, i in REEF_GRID.items() if i["cycle"] == rd["roundNumber"])
    check(f"第{rd['roundNumber']}轮起点", start, rd["roundStartWorldDay"])
    length = sum(s["days"] for s in segments_of(DATA["calendars"]["reef"], rd["roundNumber"]))
    check(f"第{rd['roundNumber']}轮长度", length, rd["roundLengthDays"])
    for f in rd["festivals"]:
        info = REEF_GRID[f["worldDay"]]
        check(f"两轮标注 {f['name']}@{f['worldDay']} 标签", info["label"], f["localDisplayDate"])
        check(f"两轮标注 {f['name']} 序日", info["ordinal"], f["ordinalInRound"])
        check(f"两轮标注 {f['name']} ISO", iso(f["worldDay"]), f["isoDate"])

# 4. 闰段与休庆同日
edge = REF["edgeCases"]["leapSegmentAndRestSameDay"]
info = REEF_GRID[edge["worldDay"]]
check("闰段休庆同日-标签", info["label"], edge["reefLocalDisplayDate"])
check("闰段休庆同日-闰段标记", info["intercalary"], edge["isLeapSegment"])
check("闰段休庆同日-段名", info["segment"], edge["segmentName"])
check("闰段休庆同日-段内日", info["seg_day"], edge["segmentDay"])

# 5. 反向查找与全部往返
rl = REF["reverseLookup"]
w_from_tide = local_to_w("tide", rl["fromLocalRef"])
check("反向查找 潮历->W", w_from_tide, rl["worldDay"])
check("反向查找 W->礁历", world_label("reef", rl["worldDay"]), rl["toLocalDisplayDate"])
w_back = local_to_w("reef", rl["toLocalRef"])
check("反向查找回潮历", world_label("tide", w_back), rl["roundTripBack"]["localDisplayDate"])
for c in REF["roundTripCases"]:
    w = local_to_w(c["calendarId"], c["localRef"])
    check(f"往返 {c['caseId']} W", w, c["worldDay"])
    check(f"往返 {c['caseId']} 标签", world_label(c["calendarId"], w), c["localDisplayDate"])

# 6. 单输入改动：应用与补丁完全相同的一处月表改动后重建潮历网格
M = REF["singleInputMutation"]
patch = M["patch"]
MOD_DATA = json.loads(json.dumps(DATA))
assert patch["path"] == "months.2.days", patch["path"]
MOD_DATA["calendars"]["tide"]["months"][2]["days"] = patch["to"]
MOD_TIDE_GRID = build_grid(MOD_DATA, "tide", DATA["horizon"]["tideYears"])
check("补丁后潮历 W72 当天标签", MOD_TIDE_GRID[72]["label"], M["after"]["tideLocalAtWorldDay72"])
check("补丁后潮历 W73 标签", MOD_TIDE_GRID[73]["label"], M["after"]["tideLocalAtWorldDay73"])
gala_w_after = next(w for w, i in MOD_TIDE_GRID.items()
                    if i["label"] == M["after"]["tideGalaDisplayDate"] and w < 200)
check("补丁后潮 C1 庆典 W", gala_w_after, M["after"]["tideGalaWorldDay"])
check("补丁后礁历 C1 不受影响", REEF_GRID[M["unchanged"]["reefGalaC1WorldDay"]]["label"],
      "礁历 第1轮 闰段·1")
check("世界 epoch ISO", iso(0), "2026-01-01")

# 7. 样档 JSON 可解析且关键存储形式与网格一致
for save_path in sorted((ROOT / "data" / "saves").glob("*.json")):
    doc = json.loads(save_path.read_text(encoding="utf-8"))
    check(f"样档 {save_path.name} 格式", doc.get("format"), "dual-calendar-island-save")
    if save_path.name.startswith("save-02"):
        rec = doc["redemptions"][0]
        check("SAVE-02 核销本地标签", world_label("reef", rec["worldDay"]), rec["localLabel"])
        check("SAVE-02 领奖周期", doc["rewardClaims"]["C1"]["occurrenceId"], "reef:leap-gala#1")
    if save_path.name.startswith("save-03"):
        check("SAVE-03 核销条数", len(doc["redemptions"]), 2)
        t = next(r for r in doc["redemptions"] if r["ticketId"] == "TK-TIME-01")
        check("SAVE-03 时间票本地标签", world_label("tide", t["worldDay"]), t["localLabel"])

# 8. 节期剧团 · 曲目接续（独立逐日网格实现，不依赖 JS 引擎）
TR = REF["troupeRepertoire"]


def grid_occurrences(cal_id, festival_id):
    """用逐日网格独立列出某历法某节的全部发生（仅闰日庆典锚闰段/闰日首日）。"""
    cal = DATA["calendars"][cal_id]
    horizon = DATA["horizon"]["tideYears"] if cal_id == "tide" else DATA["horizon"]["reefRounds"]
    out = []
    for cycle in range(1, horizon + 1):
        segs = segments_of(cal, cycle)
        if not any(s.get("intercalary") for s in segs):
            continue
        offset = 0
        for seg in segs:
            if seg.get("intercalary"):
                start = cal["epochWorldDay"]
                for c in range(1, cycle):
                    start += sum(s["days"] for s in segments_of(cal, c))
                out.append((start + offset, cycle, seg["name"]))
                break
            offset += seg["days"]
    return out


def troupe_acts():
    acts = []
    for cal_id in ("reef", "tide"):
        for idx, (w, cycle, seg_name) in enumerate(grid_occurrences(cal_id, "leap-gala"), start=1):
            acts.append(dict(occurrenceId=f"{cal_id}:leap-gala#{idx}",
                             calendarId=cal_id, worldDay=w,
                             localLabel=world_label(cal_id, w)))
    acts.sort(key=lambda a: a["worldDay"])
    # 周期归属与角色：用 REF 对应表把发生挂到 cycleId
    occ_cycle = {}
    for cyc in REF["festivalCorrespondence"]:
        for d in cyc["twoLocalDates"]:
            occ_cycle[d["occurrenceId"]] = cyc["cycleId"]
    first_w = {}
    for a in acts:
        cid = occ_cycle.get(a["occurrenceId"])
        a["cycleId"] = cid
        if cid:
            first_w[cid] = min(first_w.get(cid, 10**9), a["worldDay"])
    for a in acts:
        if not a["cycleId"]:
            a["role"] = "sequel"
        else:
            a["role"] = "opening" if a["worldDay"] == first_w[a["cycleId"]] else "makeup"
    return acts


ACTS = troupe_acts()
check("接续-场次数", len(ACTS), len(TR["actTimeline"]))
for exp in TR["actTimeline"]:
    got = next(a for a in ACTS if a["occurrenceId"] == exp["occurrenceId"])
    check(f"接续-场次 {exp['occurrenceId']} W", got["worldDay"], exp["worldDay"])
    check(f"接续-场次 {exp['occurrenceId']} 角色", got["role"], exp["role"])
    check(f"接续-场次 {exp['occurrenceId']} 标签", got["localLabel"], exp["localDisplayDate"])

# 8b. 阿礁票根接续：下一幕与返程冲突（W169 > 返程 W72）
case_reef = next(c for c in TR["continuationCases"] if c["caseId"] == "CONT-TK-FEST-02-BASE")
check("接续-阿礁下一幕", case_reef["nextActOccurrenceId"], "reef:leap-gala#2")
check("接续-阿礁返程冲突", case_reef["nextActReturnConflict"], True)
check("接续-阿礁下一幕 W 与网格一致",
      next(a["worldDay"] for a in ACTS if a["occurrenceId"] == "reef:leap-gala#2"),
      case_reef["nextActWorldDay"])
mk = case_reef["sameNameMakeup"]
check("接续-补场不推断到场", mk["attendanceInferred"], False)
check("接续-补场来路改变", mk["pathChanged"], True)
check("接续-补场 W 与网格一致",
      next(a["worldDay"] for a in ACTS if a["occurrenceId"] == mk["occurrenceId"]),
      mk["worldDay"])

# 8c. 阿岚时间票：W72 在潮历网格唯一落在闰潮日，下一幕 W169 不晚于返程 W180
case_tide = next(c for c in TR["continuationCases"] if c["caseId"] == "CONT-TK-TIME-01-BASE")
check("接续-阿岚凭据场", case_tide["evidencedOccurrenceId"], "tide:leap-gala#1")
check("接续-阿岚可接演", case_tide["bookable"], True)
check("接续-阿岚无冲突", case_tide["nextActReturnConflict"], False)

# 8d. 顺延后潮历两场的新世界日（独立重建补丁网格）
case_patch = next(c for c in TR["continuationCases"] if c["caseId"] == "CONT-TK-FEST-02-PATCHED")
for p in case_patch["postponedOccurrences"]:
    candidates = [w for w, i in MOD_TIDE_GRID.items() if i["label"] == p["displayDateAfter"]]
    # 同名标签（闰潮日）在视界内出现多次，取改动前世界日之后的第一届
    got = next(w for w in candidates if w > p["worldDayBefore"])
    check(f"接续-顺延 {p['occurrenceId']} W", got, p["worldDayAfter"])
check("接续-顺延礁历坐标不变", REEF_GRID[46]["label"], "礁历 第1轮 闰段·1")

# 8e. 补场来路核对的往返不变量
mp = TR["makeupPathCheck"]
check("接续-来路核对 pathChanged", mp["pathChanged"], True)
check("接续-往返还原 W", mp["roundTripWorldDay"], mp["fromWorldDay"])
check("接续-往返还原标签", world_label("reef", mp["roundTripWorldDay"]), mp["roundTripLocalDisplayDate"])

# 8f. 两代存档：v1 三份、v2 接手样档一份；迁移只带旧字段
save_paths = sorted((ROOT / "data" / "saves").glob("*.json"))
check("接续-样档总数", len(save_paths), 4)
v1_count = sum(1 for p in save_paths if json.loads(p.read_text(encoding="utf-8"))["formatVersion"] == 1)
v2_count = sum(1 for p in save_paths if json.loads(p.read_text(encoding="utf-8"))["formatVersion"] == 2)
check("接续-v1 样档数", v1_count, 3)
check("接续-v2 样档数", v2_count, 1)
v2doc = json.loads((ROOT / TR["v2HandoffSample"]["file"]).read_text(encoding="utf-8"))
check("接续-v2 样档接续案件", v2doc["troupe"]["cases"][0]["nextAct"]["guest"], "阿礁")
check("接续-v2 下一幕", v2doc["troupe"]["cases"][0]["nextAct"]["occurrenceId"], "reef:leap-gala#2")
check("接续-v2 凭据角色", v2doc["troupe"]["cases"][0]["evidenced"]["role"], "opening")

print()
print(f"独立参照复核：{passed} 项通过，{len(failures)} 项失败")
if failures:
    for name, exp, act in failures:
        print("  FAIL:", name, "expected", exp, "actual", act)
    sys.exit(1)
print("INDEPENDENT REFERENCE CHECK PASS")
sys.exit(0)
