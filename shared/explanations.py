"""Separate rule reasons from model associations. Associations are not causes."""

from __future__ import annotations

PHRASES: dict[str, dict[str, str]] = {
    "en": {
        "tx_count_1h": "several transfers occurred within a short period",
        "amount_vs_median": "the amount differs from this account's recent typical amount",
        "new_device": "the event used a device not seen on this account before",
        "beneficiary_changes_7d": "the beneficiary changed relative to recent transfers",
        "geo_bucket": "the location bucket differs from the recent pattern",
        "instant_ratio_7d": "instant payouts make up a large share of recent activity",
        "failed_count_24h": "several recent attempts failed",
        "remittance_count_30d": "remittance activity is elevated for this account",
        "seconds_since_prev": "very little time passed since the previous event",
    },
    "bn": {
        "tx_count_1h": "অল্প সময়ের মধ্যে একাধিক লেনদেন হয়েছে",
        "amount_vs_median": "এই অ্যাকাউন্টের সাম্প্রতিক সাধারণ অঙ্কের চেয়ে এই অঙ্ক আলাদা",
        "new_device": "এই অ্যাকাউন্টে আগে না দেখা একটি ডিভাইস ব্যবহার হয়েছে",
        "beneficiary_changes_7d": "সাম্প্রতিক স্থানান্তরের তুলনায় প্রাপক বদলেছে",
        "geo_bucket": "অবস্থানের ধরন সাম্প্রতিক ধরন থেকে আলাদা",
        "instant_ratio_7d": "সাম্প্রতিক কার্যকলাপের বড় অংশ তাৎক্ষণিক পেআউট",
        "failed_count_24h": "সাম্প্রতিক কয়েকটি চেষ্টা ব্যর্থ হয়েছে",
        "remittance_count_30d": "এই অ্যাকাউন্টে রেমিট্যান্স কার্যকলাপ বেড়েছে",
        "seconds_since_prev": "আগের ঘটনার পর খুব কম সময় পেরিয়েছে",
    },
    "es": {
        "tx_count_1h": "hubo varias transferencias en un periodo corto",
        "amount_vs_median": "el monto difiere del monto habitual reciente de esta cuenta",
        "new_device": "el evento uso un dispositivo no visto antes en esta cuenta",
        "beneficiary_changes_7d": "el beneficiario cambio respecto de transferencias recientes",
        "geo_bucket": "la zona de ubicacion difiere del patron reciente",
        "instant_ratio_7d": "los pagos instantaneos son una parte grande de la actividad reciente",
        "failed_count_24h": "varios intentos recientes fallaron",
        "remittance_count_30d": "la actividad de remesas esta elevada en esta cuenta",
        "seconds_since_prev": "paso muy poco tiempo desde el evento anterior",
    },
}

DISCLAIMER = {
    "en": "A higher score means the event should be reviewed. It is not proof of fraud, money laundering, or wrongdoing. Model contributions are associations, not causes.",
    "bn": "উচ্চতর স্কোর মানে এই ঘটনাটি পর্যালোচনা করা উচিত। এটি প্রতারণা, অর্থ পাচার বা অপরাধের প্রমাণ নয়। মডেলের অবদান সম্পর্ক দেখায়, কারণ নয়।",
    "es": "Una puntuacion mas alta significa que el evento debe revisarse. No es prueba de fraude, lavado de dinero ni una falta. Las contribuciones del modelo son asociaciones, no causas.",
}


def explain(
    *,
    top_features: list[dict],
    rule_names: list[str],
    risk_score: float,
    action: str,
) -> dict[str, dict[str, str]]:
    result: dict[str, dict[str, str]] = {}
    for language, phrases in PHRASES.items():
        bits = []
        for item in top_features:
            if len(bits) == 2:
                break
            phrase = phrases.get(item["feature"])
            if phrase and item.get("direction") == "increases_risk":
                bits.append(phrase)
        if bits:
            model_text = "This event stands out because " + " and ".join(bits) + "."
        else:
            model_text = "No single model input dominated this score."
        if rule_names:
            rule_text = "Rules that matched: " + ", ".join(rule_names) + "."
        else:
            rule_text = "No configured rule matched."
        if language == "bn":
            model_text = "এই ঘটনাটি নজরে পড়েছে কারণ " + " এবং ".join(bits) + "।" if bits else "কোনো একটি মডেল ইনপুট এই স্কোরকে আলাদাভাবে নিয়ন্ত্রণ করেনি।"
            rule_text = "যে নিয়ম মিলেছে: " + ", ".join(rule_names) + "।" if rule_names else "কোনো কনফিগার করা নিয়ম মেলেনি।"
        if language == "es":
            model_text = "Este evento destaca porque " + " y ".join(bits) + "." if bits else "Ninguna entrada del modelo domino esta puntuacion."
            rule_text = "Reglas que coincidieron: " + ", ".join(rule_names) + "." if rule_names else "Ninguna regla configurada coincidio."
        result[language] = {
            "model": model_text,
            "rules": rule_text,
            "action": f"Suggested review action: {action}. Score: {risk_score:.1f}.",
            "disclaimer": DISCLAIMER[language],
        }
    return result
