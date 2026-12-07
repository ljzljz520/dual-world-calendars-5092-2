/*! 生成文件：由 tools/build-data.js 从 data/ 下 JSON 构建，请勿手改。 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ISLAND_DATA = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  return {
  "projectId": "dual-calendar-island",
  "title": "双历法海岛",
  "subtitle": "两种地方历法 · 同一个世界钟 · 同名闰日庆典",
  "worldClock": {
    "epochWorldDay": 0,
    "epochISO": "2026-01-01T00:00:00Z",
    "dayLengthMs": 86400000,
    "note": "世界钟只计整数世界日 W；两套地方历法都是 W 的不同换算，地方性调历只移动地方日期与节庆对应日，绝不改写系统钟。"
  },
  "horizon": {
    "tideYears": 4,
    "reefRounds": 6
  },
  "regions": [
    {
      "id": "tide-harbor",
      "name": "潮港",
      "tagline": "东堤商港 · 潮历",
      "calendarId": "tide",
      "venueId": "venue-tide",
      "color": "#0e7490",
      "ink": "#155e75",
      "description": "六张固定月表各二十四日，每逢奇年在潮三月后插入一日「闰潮日」。潮港的同名闰日庆典就在这一天开幕。"
    },
    {
      "id": "star-reef",
      "name": "星礁",
      "tagline": "碎星礁 · 短周期礁历",
      "calendarId": "reef",
      "venueId": "venue-reef",
      "color": "#b45309",
      "ink": "#92400e",
      "description": "以「轮」为短周期，每轮三张二十日月表；每隔一轮在礁二与礁三之间插入三日「闰段」。星礁的闰日庆典在闰段首日。"
    }
  ],
  "venues": [
    {
      "id": "venue-tide",
      "name": "潮港 · 闰庆主会场",
      "regionId": "tide-harbor",
      "entrance": "东堤三号闸"
    },
    {
      "id": "venue-reef",
      "name": "星礁 · 闰段广场",
      "regionId": "star-reef",
      "entrance": "礁环北口"
    }
  ],
  "calendars": {
    "tide": {
      "id": "tide",
      "name": "潮历",
      "cycleUnit": "年",
      "epochWorldDay": 0,
      "months": [
        {
          "name": "潮一月",
          "days": 24
        },
        {
          "name": "潮二月",
          "days": 24
        },
        {
          "name": "潮三月",
          "days": 24
        },
        {
          "name": "潮四月",
          "days": 24
        },
        {
          "name": "潮五月",
          "days": 24
        },
        {
          "name": "潮六月",
          "days": 24
        }
      ],
      "intercalary": {
        "type": "insertAfterMonth",
        "name": "闰潮日",
        "days": 1,
        "afterMonthIndex": 2,
        "leapYears": [
          1,
          3
        ],
        "note": "奇年在潮三月之后插入一个仅一日的闰段；闰潮日即潮历闰日庆典之日。"
      }
    },
    "reef": {
      "id": "reef",
      "name": "礁历",
      "cycleUnit": "轮",
      "epochWorldDay": 6,
      "months": [
        {
          "name": "礁一",
          "days": 20
        },
        {
          "name": "礁二",
          "days": 20
        },
        {
          "name": "礁三",
          "days": 20
        }
      ],
      "intercalary": {
        "type": "roundSegment",
        "name": "闰段",
        "days": 3,
        "insertAfterMonthIndex": 1,
        "leapRoundIndices": [
          0,
          2,
          4
        ],
        "note": "第 1、3、5 轮（0 基序号 0、2、4）在礁二之后插入三日闰段；闰段首日为星礁闰日庆典。"
      }
    }
  },
  "festivals": [
    {
      "id": "leap-gala",
      "name": "闰日庆典",
      "alias": "双历闰庆",
      "sharedName": true,
      "description": "两种地方历法各自在本历闰日上举办的同名庆典。同一届海岛周期 C1 在两地有两个显示日期、两个世界日落点，但周期身份只有一个。",
      "anchor": {
        "tide": {
          "kind": "intercalaryFirstDay"
        },
        "reef": {
          "kind": "intercalaryFirstDay"
        }
      },
      "islandCycles": [
        {
          "cycleId": "C1",
          "order": 1,
          "edition": "第一届 · 双历闰庆",
          "realizations": {
            "reef": "reef:leap-gala#1",
            "tide": "tide:leap-gala#1"
          }
        },
        {
          "cycleId": "C2",
          "order": 2,
          "edition": "第二届 · 双历闰庆",
          "realizations": {
            "reef": "reef:leap-gala#2",
            "tide": "tide:leap-gala#2"
          }
        }
      ]
    },
    {
      "id": "rest-jubilee",
      "name": "休庆",
      "sharedName": false,
      "description": "星礁每轮第 42 序日的轮休庆典。平轮中它落在礁三初二；闰轮中第 42 序日落入闰段初二，形成「闰段与休庆同日」。",
      "anchor": {
        "reef": {
          "kind": "roundOrdinal",
          "roundOrdinalDay": 42
        }
      }
    }
  ],
  "quest": {
    "id": "q-gala-reward",
    "name": "双历闰庆 · 周期奖励",
    "reward": "双历徽章（按海岛周期发放，不按地区显示日期重复发放）",
    "rule": "奖励以 islandCycleId 为唯一键；在任一地区核销同一周期后，切换到另一地区不能再次领取。"
  },
  "tickets": [
    {
      "id": "TK-TIME-01",
      "guest": "阿岚",
      "guestRole": "潮港来宾",
      "regionId": "tide-harbor",
      "venueId": "venue-tide",
      "title": "潮港闰庆席位 · 固定世界时刻预约",
      "anchor": {
        "kind": "world-time",
        "worldDay": 72,
        "note": "预约单写死世界钟 W-072（2026-03-14），属于「保持时间」型凭证；地方调历后仍按该世界时刻入场。"
      }
    },
    {
      "id": "TK-FEST-02",
      "guest": "阿礁",
      "guestRole": "星礁来宾",
      "regionId": "star-reef",
      "venueId": "venue-reef",
      "title": "星礁下一次闰日庆典 · 节俗身份预约",
      "anchor": {
        "kind": "festival",
        "calendarId": "reef",
        "festivalId": "leap-gala",
        "occurrenceId": "reef:leap-gala#1",
        "cycleId": "C1",
        "selectedAs": "该地区下一个节日",
        "note": "下单时只约定「星礁下一个闰日庆典」，出票时把约会索引固化到发生 reef:leap-gala#1（周期 C1）；调历移动世界日也不改身份。"
      }
    }
  ],
  "story": {
    "opening": "双历法海岛有潮港与星礁两个地区，各用一套固定月表。岛上的「闰日庆典」在两套历法里同名，却各自落在自己的闰日。两位来宾带着两种预约到来：一张写着固定世界时刻，一张约定本地区下一个节日。跨区、调历之后，你要决定自己的约会保持时间，还是保持节俗身份。",
    "dilemma": "历正准备把潮历潮三月从 24 日校准为 25 日——全岛只改这一处输入。潮历 C1 闰庆的本地显示日期仍是「闰潮日」，但对应世界日会从 W-072 移到 W-073。你的约会要锚在哪个层面？",
    "keepTime": "保持时间：约会锚定出票时的世界日 W-072。调历后同一世界时刻在潮历上显示为「潮三月·25」，世界钟一分不动。",
    "keepIdentity": "保持节俗身份：约会锚定发生 tide:leap-gala#1（周期 C1）。本地节名与周期身份不变，对应世界日随调历移到 W-073。",
    "acceptance": [
      "两位现场来宾分别在潮港、星礁入口成功入场。",
      "跨月推进并读档后，票据核销结果与奖励领取标志保持不变。",
      "闰日造成同一节名两个地方日期时，周期身份与显示日期分离；跨区不能重复领奖。",
      "两套历法分别从同一节日跳到下一次，约会索引与任务已领取标志指向同一次发生。",
      "世界时钟切区查看节庆，能观察到节庆对应日期；地区往返还原同一世界日。",
      "「闰段与休庆同日」被显式断言。",
      "仅改动潮历潮三月天数这一处输入，并排核对节庆对应日期。"
    ]
  },
  "reference": {
    "referenceId": "DCI-REF-001",
    "title": "双历法海岛 · 节庆对应日期独立参照",
    "annotation": "人工依据 data/island-data.json 的明确固定月表逐条推算标注；tools/independent_ref.py 用独立实现复核，tests/reference.test.js 用引擎对照。",
    "annotatedOn": "2026-12-07",
    "worldEpochISO": "2026-01-01T00:00:00Z",
    "worldEpochDay": 0,
    "calendarInputs": {
      "tide": {
        "epochWorldDay": 0,
        "monthLengths": [
          24,
          24,
          24,
          24,
          24,
          24
        ],
        "intercalaryName": "闰潮日",
        "intercalaryDays": 1,
        "intercalaryAfterMonthIndex": 2,
        "leapYears": [
          1,
          3
        ]
      },
      "reef": {
        "epochWorldDay": 6,
        "baseMonthLengths": [
          20,
          20,
          20
        ],
        "leapSegmentName": "闰段",
        "leapSegmentDays": 3,
        "leapSegmentInsertAfterMonthIndex": 1,
        "leapRoundIndices0Based": [
          0,
          2,
          4
        ],
        "restJubileeRoundOrdinalDay": 42
      }
    },
    "isoByWorldDay": {
      "0": "2026-01-01",
      "46": "2026-02-16",
      "47": "2026-02-17",
      "58": "2026-02-28",
      "59": "2026-03-01",
      "71": "2026-03-13",
      "72": "2026-03-14",
      "73": "2026-03-15",
      "110": "2026-04-21",
      "169": "2026-06-19",
      "361": "2026-12-28"
    },
    "festivalCorrespondence": [
      {
        "cycleId": "C1",
        "festivalId": "leap-gala",
        "festivalName": "闰日庆典",
        "edition": "第一届 · 双历闰庆",
        "twoLocalDates": [
          {
            "calendarId": "reef",
            "occurrenceId": "reef:leap-gala#1",
            "localDisplayDate": "礁历 第1轮 闰段·1",
            "worldDay": 46,
            "isoDate": "2026-02-16"
          },
          {
            "calendarId": "tide",
            "occurrenceId": "tide:leap-gala#1",
            "localDisplayDate": "潮历 1年 闰潮日",
            "worldDay": 72,
            "isoDate": "2026-03-14"
          }
        ]
      },
      {
        "cycleId": "C2",
        "festivalId": "leap-gala",
        "festivalName": "闰日庆典",
        "edition": "第二届 · 双历闰庆",
        "twoLocalDates": [
          {
            "calendarId": "reef",
            "occurrenceId": "reef:leap-gala#2",
            "localDisplayDate": "礁历 第3轮 闰段·1",
            "worldDay": 169,
            "isoDate": "2026-06-19"
          },
          {
            "calendarId": "tide",
            "occurrenceId": "tide:leap-gala#2",
            "localDisplayDate": "潮历 3年 闰潮日",
            "worldDay": 361,
            "isoDate": "2026-12-28"
          }
        ]
      }
    ],
    "shortCycleTwoRounds": [
      {
        "roundNumber": 1,
        "roundKind": "leap",
        "roundStartWorldDay": 6,
        "roundLengthDays": 63,
        "segments": [
          "礁一(20)",
          "礁二(20)",
          "闰段(3)",
          "礁三(20)"
        ],
        "festivals": [
          {
            "festivalId": "leap-gala",
            "name": "闰日庆典",
            "localDisplayDate": "礁历 第1轮 闰段·1",
            "ordinalInRound": 41,
            "worldDay": 46,
            "isoDate": "2026-02-16"
          },
          {
            "festivalId": "rest-jubilee",
            "name": "休庆",
            "localDisplayDate": "礁历 第1轮 闰段·2",
            "ordinalInRound": 42,
            "worldDay": 47,
            "isoDate": "2026-02-17",
            "annotation": "第42序日在闰轮中落入闰段第2日"
          }
        ]
      },
      {
        "roundNumber": 2,
        "roundKind": "normal",
        "roundStartWorldDay": 69,
        "roundLengthDays": 60,
        "segments": [
          "礁一(20)",
          "礁二(20)",
          "礁三(20)"
        ],
        "festivals": [
          {
            "festivalId": "rest-jubilee",
            "name": "休庆",
            "localDisplayDate": "礁历 第2轮 礁三·2",
            "ordinalInRound": 42,
            "worldDay": 110,
            "isoDate": "2026-04-21",
            "annotation": "平轮第42序日落在礁三第2日"
          }
        ]
      }
    ],
    "edgeCases": {
      "leapSegmentAndRestSameDay": {
        "testId": "EDGE-LEAP-REST-01",
        "worldDay": 47,
        "isoDate": "2026-02-17",
        "reefLocalDisplayDate": "礁历 第1轮 闰段·2",
        "isLeapSegment": true,
        "segmentName": "闰段",
        "segmentDay": 2,
        "festivalIdsOnDay": [
          "rest-jubilee"
        ],
        "statement": "闰段（三日段）的第2日与休庆同日；两个事件身份不同，只共享同一世界日与本地日期。"
      },
      "sameNameTwoLocalDates": {
        "testId": "EDGE-NAME-2DATES-01",
        "festivalName": "闰日庆典",
        "cycleId": "C1",
        "rule": "同名节在两套历法的闰日各有一个显示日期；周期身份 C1 唯一，显示日期随地区而变。"
      }
    },
    "reverseLookup": {
      "caseId": "RL-01",
      "description": "手列短周期地区两轮节庆后，用潮港地区的一个时刻反向查回星礁原日期。",
      "fromCalendar": "tide",
      "fromLocalDisplayDate": "潮历 1年 潮二月·23",
      "fromLocalRef": {
        "cycle": 1,
        "segment": "潮二月",
        "day": 23
      },
      "worldDay": 46,
      "isoDate": "2026-02-16",
      "toCalendar": "reef",
      "toLocalDisplayDate": "礁历 第1轮 闰段·1",
      "toLocalRef": {
        "cycle": 1,
        "segment": "闰段",
        "day": 1
      },
      "roundTripBack": {
        "calendarId": "tide",
        "localDisplayDate": "潮历 1年 潮二月·23",
        "worldDay": 46
      }
    },
    "roundTripCases": [
      {
        "caseId": "RT-01",
        "calendarId": "tide",
        "localRef": {
          "cycle": 1,
          "segment": "潮二月",
          "day": 23
        },
        "localDisplayDate": "潮历 1年 潮二月·23",
        "worldDay": 46
      },
      {
        "caseId": "RT-02",
        "calendarId": "reef",
        "localRef": {
          "cycle": 1,
          "segment": "闰段",
          "day": 2
        },
        "localDisplayDate": "礁历 第1轮 闰段·2",
        "worldDay": 47
      },
      {
        "caseId": "RT-03",
        "calendarId": "tide",
        "localRef": {
          "cycle": 1,
          "segment": "闰潮日",
          "day": 1
        },
        "localDisplayDate": "潮历 1年 闰潮日",
        "worldDay": 72
      },
      {
        "caseId": "RT-04",
        "calendarId": "reef",
        "localRef": {
          "cycle": 2,
          "segment": "礁三",
          "day": 2
        },
        "localDisplayDate": "礁历 第2轮 礁三·2",
        "worldDay": 110
      },
      {
        "caseId": "RT-05",
        "calendarId": "reef",
        "localRef": {
          "cycle": 3,
          "segment": "闰段",
          "day": 1
        },
        "localDisplayDate": "礁历 第3轮 闰段·1",
        "worldDay": 169
      },
      {
        "caseId": "RT-06",
        "calendarId": "tide",
        "localRef": {
          "cycle": 3,
          "segment": "闰潮日",
          "day": 1
        },
        "localDisplayDate": "潮历 3年 闰潮日",
        "worldDay": 361
      }
    ],
    "singleInputMutation": {
      "experimentId": "MUT-ONE-INPUT-01",
      "rule": "只改双历法海岛的一处输入：潮历固定月表中潮三月天数 24 -> 25；除此之外任何数据不动。",
      "patch": {
        "calendarId": "tide",
        "path": "months.2.days",
        "from": 24,
        "to": 25
      },
      "before": {
        "tideGalaC1OccurrenceId": "tide:leap-gala#1",
        "tideGalaDisplayDate": "潮历 1年 闰潮日",
        "tideGalaWorldDay": 72,
        "tideGalaISODate": "2026-03-14",
        "tideLocalAtWorldDay72": "潮历 1年 闰潮日",
        "tideLocalAtWorldDay71": "潮历 1年 潮三月·24"
      },
      "after": {
        "tideGalaC1OccurrenceId": "tide:leap-gala#1",
        "tideGalaDisplayDate": "潮历 1年 闰潮日",
        "tideGalaWorldDay": 73,
        "tideGalaISODate": "2026-03-15",
        "tideLocalAtWorldDay72": "潮历 1年 潮三月·25",
        "tideLocalAtWorldDay73": "潮历 1年 闰潮日"
      },
      "unchanged": {
        "worldEpochDay": 0,
        "reefGalaC1WorldDay": 46,
        "reefRestRound1WorldDay": 47,
        "systemClockStatement": "世界钟仍按 W 单调递增；地方例外只移动节庆对应的世界日，不改系统钟。"
      },
      "policyResolution": {
        "keepTime": {
          "appointmentKind": "world-time",
          "anchorWorldDay": 72,
          "resolvedWorldDayAfterPatch": 72,
          "localDisplayAtAnchorAfterPatch": "潮历 1年 潮三月·25",
          "meaning": "保持时间：预约仍在 W-072，地方显示日期随调历改变。"
        },
        "keepIdentity": {
          "appointmentKind": "festival",
          "occurrenceId": "tide:leap-gala#1",
          "cycleId": "C1",
          "resolvedWorldDayBeforePatch": 72,
          "resolvedWorldDayAfterPatch": 73,
          "displayDateUnchanged": "潮历 1年 闰潮日",
          "meaning": "保持节俗身份：约会仍指向同一发生，对应世界日随地方历法移动。"
        }
      }
    },
    "ticketExpectations": {
      "TK-TIME-01": {
        "guest": "阿岚",
        "venueId": "venue-tide",
        "anchorKind": "world-time",
        "worldDay": 72,
        "isoDate": "2026-03-14",
        "localLabelAtRedeem": "潮历 1年 闰潮日",
        "expected": "admitted"
      },
      "TK-FEST-02": {
        "guest": "阿礁",
        "venueId": "venue-reef",
        "anchorKind": "festival",
        "occurrenceId": "reef:leap-gala#1",
        "cycleId": "C1",
        "worldDay": 46,
        "isoDate": "2026-02-16",
        "localLabelAtRedeem": "礁历 第1轮 闰段·1",
        "expected": "admitted"
      },
      "crossMonthBoundary": {
        "fromWorldDay": 58,
        "fromISODate": "2026-02-28",
        "toWorldDay": 59,
        "toISODate": "2026-03-01"
      }
    },
    "expectedInvariant": "地区往返可还原同一世界日：任一地区本地日期 -> W -> 另一地区本地日期 -> W，W 不变。"
  },
  "sampleSaves": [
    {
      "file": "data/saves/save-01-arrival-w000.json",
      "sampleId": "SAVE-01-ARRIVAL",
      "title": "初抵双历法海岛 · 潮港码头 · 世界日 W-000（2026-01-01）",
      "state": {
        "format": "dual-calendar-island-save",
        "formatVersion": 1,
        "sampleId": "SAVE-01-ARRIVAL",
        "storyMoment": "初抵双历法海岛 · 潮港码头 · 世界日 W-000（2026-01-01）",
        "annotatedStoryDates": [
          {
            "record": "worldClock.epoch",
            "storage": {
              "worldDay": 0,
              "iso": "2026-01-01T00:00:00Z"
            }
          },
          {
            "record": "tide.localAtEpoch",
            "storage": "潮历 1年 潮一月·1"
          }
        ],
        "worldDay": 0,
        "regionId": "tide-harbor",
        "indexes": {
          "tide": {
            "leap-gala": {
              "occurrenceId": "tide:leap-gala#1",
              "ordinal": 1,
              "cycleId": "C1"
            }
          },
          "reef": {
            "leap-gala": {
              "occurrenceId": "reef:leap-gala#1",
              "ordinal": 1,
              "cycleId": "C1"
            },
            "rest-jubilee": {
              "occurrenceId": "reef:rest-jubilee#1",
              "ordinal": 1
            }
          }
        },
        "appointment": null,
        "quest": {
          "id": "q-gala-reward",
          "claimed": null
        },
        "rewardClaims": {},
        "tickets": {
          "TK-TIME-01": {
            "status": "valid",
            "redeemedAt": null
          },
          "TK-FEST-02": {
            "status": "valid",
            "redeemedAt": null
          }
        },
        "redemptions": [],
        "events": [
          {
            "seq": 1,
            "type": "game.start",
            "worldDay": 0,
            "message": "抵达双历法海岛"
          },
          {
            "seq": 2,
            "type": "story",
            "worldDay": 0,
            "message": "潮港码头告示：闰日庆典将在潮历1年闰潮日（W-072）与星礁第1轮闰段初一（W-046）分别举行"
          }
        ],
        "adjustment": null,
        "decision": null,
        "visitedRegions": [
          "tide-harbor"
        ],
        "checklist": {
          "observeReef": false,
          "jumpReef": false,
          "observeTide": false,
          "redeemedBoth": false,
          "crossMonthReloaded": false,
          "adjusted": false,
          "decided": false,
          "rewarded": false
        }
      }
    },
    {
      "file": "data/saves/save-02-reef-gala-w046.json",
      "sampleId": "SAVE-02-REEF-GALA-W046",
      "title": "星礁 · 闰段广场 · 阿礁凭节俗身份预约入场并领取 C1 周期奖励 · W-046（2026-02-16）",
      "state": {
        "format": "dual-calendar-island-save",
        "formatVersion": 1,
        "sampleId": "SAVE-02-REEF-GALA-W046",
        "storyMoment": "星礁 · 闰段广场 · 阿礁凭节俗身份预约入场并领取 C1 周期奖励 · W-046（2026-02-16）",
        "annotatedStoryDates": [
          {
            "record": "ticket.TK-FEST-02.anchor（节俗身份预约的存储形式）",
            "storage": {
              "kind": "festival",
              "calendarId": "reef",
              "festivalId": "leap-gala",
              "occurrenceId": "reef:leap-gala#1",
              "cycleId": "C1",
              "resolvedWorldDay": 46,
              "iso": "2026-02-16T00:00:00Z",
              "localDisplayDate": "礁历 第1轮 闰段·1"
            }
          },
          {
            "record": "edge.leapSegmentAndRestSameDay",
            "storage": {
              "worldDay": 47,
              "iso": "2026-02-17",
              "localDisplayDate": "礁历 第1轮 闰段·2",
              "festival": "休庆"
            }
          }
        ],
        "worldDay": 46,
        "regionId": "star-reef",
        "indexes": {
          "tide": {
            "leap-gala": {
              "occurrenceId": "tide:leap-gala#1",
              "ordinal": 1,
              "cycleId": "C1"
            }
          },
          "reef": {
            "leap-gala": {
              "occurrenceId": "reef:leap-gala#1",
              "ordinal": 1,
              "cycleId": "C1"
            },
            "rest-jubilee": {
              "occurrenceId": "reef:rest-jubilee#1",
              "ordinal": 1
            }
          }
        },
        "appointment": {
          "id": "AP-PLAYER",
          "anchor": "festival",
          "calendarId": "reef",
          "festivalId": "leap-gala",
          "occurrenceId": "reef:leap-gala#1",
          "ordinal": 1,
          "cycleId": "C1",
          "createdAtWorldDay": 46,
          "snapshotWorldDay": 46,
          "resolvedWorldDay": 46
        },
        "quest": {
          "id": "q-gala-reward",
          "claimed": {
            "cycleId": "C1",
            "occurrenceId": "reef:leap-gala#1",
            "worldDay": 46,
            "localLabel": "礁历 第1轮 闰段·1",
            "claimedAtWorldDay": 46
          }
        },
        "rewardClaims": {
          "C1": {
            "cycleId": "C1",
            "occurrenceId": "reef:leap-gala#1",
            "calendarId": "reef",
            "worldDay": 46,
            "isoDate": "2026-02-16",
            "localLabel": "礁历 第1轮 闰段·1",
            "regionId": "star-reef",
            "claimedAtWorldDay": 46
          }
        },
        "tickets": {
          "TK-TIME-01": {
            "status": "valid",
            "redeemedAt": null
          },
          "TK-FEST-02": {
            "status": "redeemed",
            "redeemedAt": {
              "seq": 1,
              "worldDay": 46,
              "isoDate": "2026-02-16",
              "localLabel": "礁历 第1轮 闰段·1"
            }
          }
        },
        "redemptions": [
          {
            "seq": 1,
            "ticketId": "TK-FEST-02",
            "guest": "阿礁",
            "ticketTitle": "星礁下一次闰日庆典 · 节俗身份预约",
            "anchorKind": "festival",
            "venueId": "venue-reef",
            "regionId": "star-reef",
            "gateVenueId": "venue-reef",
            "worldDay": 46,
            "isoDate": "2026-02-16",
            "localLabel": "礁历 第1轮 闰段·1",
            "occurrenceId": "reef:leap-gala#1",
            "cycleId": "C1",
            "result": "admitted",
            "redeemedAtISO": "2026-02-16T00:00:00Z"
          }
        ],
        "events": [
          {
            "seq": 1,
            "type": "game.start",
            "worldDay": 0,
            "message": "抵达双历法海岛"
          },
          {
            "seq": 2,
            "type": "travel",
            "worldDay": 31,
            "message": "跨区前往「星礁」，世界日保持 W-31",
            "fromRegionId": "tide-harbor",
            "toRegionId": "star-reef",
            "localLabel": "礁历 第1轮 礁二·6"
          },
          {
            "seq": 3,
            "type": "clock",
            "worldDay": 46,
            "message": "世界钟 W-31 → W-46（2026-01-31 → 2026-02-16）"
          },
          {
            "seq": 4,
            "type": "appointment",
            "worldDay": 46,
            "message": "建立约会索引 → reef:leap-gala#1（礁历 第1轮 闰段·1 / W-46）"
          },
          {
            "seq": 5,
            "type": "redeem",
            "worldDay": 46,
            "message": "票据 TK-FEST-02（阿礁）在 星礁 · 闰段广场 核销入场 @ 礁历 第1轮 闰段·1"
          },
          {
            "seq": 6,
            "type": "reward",
            "worldDay": 46,
            "message": "领取周期奖励 C1（经 reef:leap-gala#1）"
          }
        ],
        "adjustment": null,
        "decision": null,
        "visitedRegions": [
          "tide-harbor",
          "star-reef"
        ],
        "checklist": {
          "observeReef": true,
          "jumpReef": true,
          "observeTide": false,
          "redeemedBoth": false,
          "crossMonthReloaded": false,
          "adjusted": false,
          "decided": false,
          "rewarded": true
        }
      }
    },
    {
      "file": "data/saves/save-03-cross-month-w072.json",
      "sampleId": "SAVE-03-CROSS-MONTH-W072",
      "title": "跨月读档后 · 潮港闰潮日 · 阿岚凭固定世界时刻预约入场，两张票均已核销 · W-072（2026-03-14）",
      "state": {
        "format": "dual-calendar-island-save",
        "formatVersion": 1,
        "sampleId": "SAVE-03-CROSS-MONTH-W072",
        "storyMoment": "跨月读档后 · 潮港闰潮日 · 阿岚凭固定世界时刻预约入场，两张票均已核销 · W-072（2026-03-14）",
        "annotatedStoryDates": [
          {
            "record": "ticket.TK-TIME-01.anchor（固定世界时刻预约的存储形式）",
            "storage": {
              "kind": "world-time",
              "worldDay": 72,
              "iso": "2026-03-14T00:00:00Z",
              "tideLocalDisplayDate": "潮历 1年 闰潮日"
            }
          },
          {
            "record": "crossMonthBoundary（跨月读档跨越的世界月界）",
            "storage": {
              "fromWorldDay": 58,
              "fromISO": "2026-02-28",
              "toWorldDay": 59,
              "toISO": "2026-03-01"
            }
          },
          {
            "record": "roundTrip.reverseLookup",
            "storage": {
              "tideLocal": "潮历 1年 潮二月·23",
              "worldDay": 46,
              "reefLocal": "礁历 第1轮 闰段·1"
            }
          }
        ],
        "worldDay": 72,
        "regionId": "tide-harbor",
        "indexes": {
          "tide": {
            "leap-gala": {
              "occurrenceId": "tide:leap-gala#1",
              "ordinal": 1,
              "cycleId": "C1"
            }
          },
          "reef": {
            "leap-gala": {
              "occurrenceId": "reef:leap-gala#1",
              "ordinal": 1,
              "cycleId": "C1"
            },
            "rest-jubilee": {
              "occurrenceId": "reef:rest-jubilee#1",
              "ordinal": 1
            }
          }
        },
        "appointment": {
          "id": "AP-PLAYER",
          "anchor": "festival",
          "calendarId": "tide",
          "festivalId": "leap-gala",
          "occurrenceId": "tide:leap-gala#1",
          "ordinal": 1,
          "cycleId": "C1",
          "createdAtWorldDay": 72,
          "snapshotWorldDay": 72,
          "resolvedWorldDay": 72
        },
        "quest": {
          "id": "q-gala-reward",
          "claimed": {
            "cycleId": "C1",
            "occurrenceId": "reef:leap-gala#1",
            "worldDay": 46,
            "localLabel": "礁历 第1轮 闰段·1",
            "claimedAtWorldDay": 46
          }
        },
        "rewardClaims": {
          "C1": {
            "cycleId": "C1",
            "occurrenceId": "reef:leap-gala#1",
            "calendarId": "reef",
            "worldDay": 46,
            "isoDate": "2026-02-16",
            "localLabel": "礁历 第1轮 闰段·1",
            "regionId": "star-reef",
            "claimedAtWorldDay": 46
          }
        },
        "tickets": {
          "TK-TIME-01": {
            "status": "redeemed",
            "redeemedAt": {
              "seq": 2,
              "worldDay": 72,
              "isoDate": "2026-03-14",
              "localLabel": "潮历 1年 闰潮日"
            }
          },
          "TK-FEST-02": {
            "status": "redeemed",
            "redeemedAt": {
              "seq": 1,
              "worldDay": 46,
              "isoDate": "2026-02-16",
              "localLabel": "礁历 第1轮 闰段·1"
            }
          }
        },
        "redemptions": [
          {
            "seq": 1,
            "ticketId": "TK-FEST-02",
            "guest": "阿礁",
            "ticketTitle": "星礁下一次闰日庆典 · 节俗身份预约",
            "anchorKind": "festival",
            "venueId": "venue-reef",
            "regionId": "star-reef",
            "gateVenueId": "venue-reef",
            "worldDay": 46,
            "isoDate": "2026-02-16",
            "localLabel": "礁历 第1轮 闰段·1",
            "occurrenceId": "reef:leap-gala#1",
            "cycleId": "C1",
            "result": "admitted",
            "redeemedAtISO": "2026-02-16T00:00:00Z"
          },
          {
            "seq": 2,
            "ticketId": "TK-TIME-01",
            "guest": "阿岚",
            "ticketTitle": "潮港闰庆席位 · 固定世界时刻预约",
            "anchorKind": "world-time",
            "venueId": "venue-tide",
            "regionId": "tide-harbor",
            "gateVenueId": "venue-tide",
            "worldDay": 72,
            "isoDate": "2026-03-14",
            "localLabel": "潮历 1年 闰潮日",
            "occurrenceId": null,
            "cycleId": null,
            "result": "admitted",
            "redeemedAtISO": "2026-03-14T00:00:00Z"
          }
        ],
        "events": [
          {
            "seq": 1,
            "type": "game.start",
            "worldDay": 0,
            "message": "抵达双历法海岛"
          },
          {
            "seq": 2,
            "type": "redeem",
            "worldDay": 46,
            "message": "票据 TK-FEST-02（阿礁）在星礁 · 闰段广场核销入场 @ 礁历 第1轮 闰段·1"
          },
          {
            "seq": 3,
            "type": "reward",
            "worldDay": 46,
            "message": "领取周期奖励 C1（经 reef:leap-gala#1）"
          },
          {
            "seq": 4,
            "type": "clock",
            "worldDay": 59,
            "message": "世界钟 W-58 → W-59（越过世界月界 2026-02-28 → 2026-03-01），完成跨月"
          },
          {
            "seq": 5,
            "type": "save.reload",
            "worldDay": 59,
            "message": "跨月后读档：两张票据状态与 C1 领奖标志完整恢复"
          },
          {
            "seq": 6,
            "type": "travel",
            "worldDay": 72,
            "message": "跨区返回「潮港」，世界日保持 W-72",
            "fromRegionId": "star-reef",
            "toRegionId": "tide-harbor",
            "localLabel": "潮历 1年 闰潮日"
          },
          {
            "seq": 7,
            "type": "redeem",
            "worldDay": 72,
            "message": "票据 TK-TIME-01（阿岚）在潮港 · 闰庆主会场核销入场 @ 潮历 1年 闰潮日"
          },
          {
            "seq": 8,
            "type": "appointment",
            "worldDay": 72,
            "message": "建立玩家约会索引 → tide:leap-gala#1（潮历 1年 闰潮日 / W-72），等待调历抉择"
          }
        ],
        "adjustment": null,
        "decision": null,
        "visitedRegions": [
          "tide-harbor",
          "star-reef"
        ],
        "checklist": {
          "observeReef": true,
          "jumpReef": true,
          "observeTide": true,
          "redeemedBoth": true,
          "crossMonthReloaded": true,
          "adjusted": false,
          "decided": false,
          "rewarded": true
        }
      }
    }
  ]
};
});
