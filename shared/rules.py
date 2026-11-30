"""Validated rule conditions. User text is never executed as code."""

from __future__ import annotations

from typing import Any

from shared.features import BANNED_FEATURES, RULE_FEATURES

ALLOWED_OPS = {"gt", "gte", "lt", "lte", "eq", "neq"}
MAX_DEPTH = 4
MAX_CLAUSES = 12


class RuleSchemaError(ValueError):
    pass


def validate_condition(condition: Any, depth: int = 0) -> None:
    if depth > MAX_DEPTH:
        raise RuleSchemaError("condition nesting is too deep")
    if not isinstance(condition, dict):
        raise RuleSchemaError("condition must be an object")
    keys = set(condition)
    if keys <= {"all"} or keys == {"all"}:
        clauses = condition.get("all")
        _validate_group(clauses, depth)
        return
    if keys == {"any"}:
        _validate_group(condition.get("any"), depth)
        return
    if keys <= {"feature", "op", "value"} and "feature" in keys and "op" in keys and "value" in keys:
        feature = condition["feature"]
        if not isinstance(feature, str) or feature in BANNED_FEATURES or feature not in RULE_FEATURES:
            raise RuleSchemaError(f"feature is not allowed: {feature}")
        if condition["op"] not in ALLOWED_OPS:
            raise RuleSchemaError(f"operator is not allowed: {condition['op']}")
        if isinstance(condition["value"], bool) or not isinstance(condition["value"], (int, float)):
            raise RuleSchemaError("comparison value must be numeric")
        return
    raise RuleSchemaError("condition must be a comparison or an all/any group")


def _validate_group(clauses: Any, depth: int) -> None:
    if not isinstance(clauses, list) or not clauses:
        raise RuleSchemaError("group must be a non-empty list")
    if len(clauses) > MAX_CLAUSES:
        raise RuleSchemaError("too many clauses")
    for clause in clauses:
        validate_condition(clause, depth + 1)


def _compare(left: float, op: str, right: float) -> bool:
    if op == "gt":
        return left > right
    if op == "gte":
        return left >= right
    if op == "lt":
        return left < right
    if op == "lte":
        return left <= right
    if op == "eq":
        return left == right
    if op == "neq":
        return left != right
    raise RuleSchemaError(f"operator is not allowed: {op}")


def evaluate_condition(condition: dict[str, Any], features: dict[str, float]) -> bool:
    validate_condition(condition)
    if "all" in condition:
        return all(evaluate_condition(item, features) for item in condition["all"])
    if "any" in condition:
        return any(evaluate_condition(item, features) for item in condition["any"])
    feature = condition["feature"]
    if feature not in features:
        raise RuleSchemaError(f"feature value missing: {feature}")
    return _compare(float(features[feature]), condition["op"], float(condition["value"]))


def rule_score(fired_weights: list[float]) -> float:
    total = sum(max(0.0, float(weight)) for weight in fired_weights)
    return float(min(1.0, total))
