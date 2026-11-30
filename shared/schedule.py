"""OR-Tools shift planner. Limits are demo assumptions unless a profile says otherwise."""

from __future__ import annotations

from dataclasses import dataclass

from ortools.sat.python import cp_model


@dataclass(frozen=True)
class ScheduleRequest:
    hourly_cents: list[list[list[int]]]
    blocked: set[tuple[int, int]]
    daily_slot_cap: int = 4
    weekly_slot_cap: int = 18
    max_consecutive: int = 2
    require_rest_day: bool = True
    slot_hours: int = 2


@dataclass(frozen=True)
class ScheduleResult:
    status: str
    chosen: list[dict]
    objective_cents: int
    constraints: list[str]
    improvement_cents: int
    baseline_cents: int


def optimize_week(request: ScheduleRequest, baseline_cents: int = 0) -> ScheduleResult:
    days = len(request.hourly_cents)
    slots = len(request.hourly_cents[0])
    platforms = len(request.hourly_cents[0][0])
    model = cp_model.CpModel()
    work = {}
    for day in range(days):
        for slot in range(slots):
            for platform in range(platforms):
                work[day, slot, platform] = model.NewBoolVar(f"w_{day}_{slot}_{platform}")
    constraints = [
        f"At most one platform in a {request.slot_hours}-hour slot.",
        f"At most {request.daily_slot_cap * request.slot_hours} hours in a day (demo profile cap).",
        f"At most {request.weekly_slot_cap * request.slot_hours} hours in the week (demo profile cap).",
        f"At most {request.max_consecutive} slots in a row, then a break.",
        "Blocked commitment slots stay off.",
        "The objective maximizes modeled expected net income for the chosen slots.",
    ]
    if request.require_rest_day:
        constraints.append("At least one full day without a shift.")
    for day in range(days):
        for slot in range(slots):
            model.Add(sum(work[day, slot, platform] for platform in range(platforms)) <= 1)
            if (day, slot) in request.blocked:
                for platform in range(platforms):
                    model.Add(work[day, slot, platform] == 0)
        model.Add(sum(work[day, slot, platform] for slot in range(slots) for platform in range(platforms)) <= request.daily_slot_cap)
    model.Add(
        sum(work[day, slot, platform] for day in range(days) for slot in range(slots) for platform in range(platforms))
        <= request.weekly_slot_cap
    )
    for day in range(days):
        for start in range(slots - request.max_consecutive):
            window = range(start, start + request.max_consecutive + 1)
            model.Add(
                sum(work[day, slot, platform] for slot in window for platform in range(platforms))
                <= request.max_consecutive
            )
    if request.require_rest_day:
        rest = [model.NewBoolVar(f"rest_{day}") for day in range(days)]
        for day in range(days):
            worked = sum(work[day, slot, platform] for slot in range(slots) for platform in range(platforms))
            model.Add(worked == 0).OnlyEnforceIf(rest[day])
            model.Add(worked >= 1).OnlyEnforceIf(rest[day].Not())
        model.Add(sum(rest) >= 1)
    objective = []
    for day in range(days):
        for slot in range(slots):
            for platform in range(platforms):
                objective.append(int(request.hourly_cents[day][slot][platform]) * request.slot_hours * work[day, slot, platform])
    model.Maximize(sum(objective))
    solver = cp_model.CpSolver()
    solver.parameters.max_time_in_seconds = 2.0
    status_code = solver.Solve(model)
    status = solver.StatusName(status_code)
    chosen = []
    if status_code in (cp_model.OPTIMAL, cp_model.FEASIBLE):
        for day in range(days):
            for slot in range(slots):
                for platform in range(platforms):
                    if solver.Value(work[day, slot, platform]) == 1:
                        chosen.append(
                            {
                                "day": day,
                                "slot": slot,
                                "platform": platform,
                                "expected_hourly_cents": int(request.hourly_cents[day][slot][platform]),
                            }
                        )
        objective_cents = int(solver.ObjectiveValue())
    else:
        objective_cents = 0
    return ScheduleResult(
        status=status,
        chosen=chosen,
        objective_cents=objective_cents,
        constraints=constraints,
        improvement_cents=objective_cents - int(baseline_cents),
        baseline_cents=int(baseline_cents),
    )
